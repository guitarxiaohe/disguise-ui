import { createRenderer, getCurrentInstance } from 'vue';

/**
 * 记录 props / 文本的渲染器：内置空实现会让「渲染输出」类断言恒为真，
 * 这里保留类名、属性与文本，断言可以真正失败。
 */
export function createNode(type) {
  return {
    type,
    props: {},
    children: [],
    parent: null,
    text: undefined,
    // EP 内部指令（如 ElInputNumber 的 v-repeat-click）会直接挂事件，
    // 记录渲染器只关心 props 与文本，给这些宿主调用留空实现就够。
    style: {},
    addEventListener() {},
    removeEventListener() {},
  };
}

export function createTestRenderer(options = {}) {
  const renderer = createRenderer({
    // Teleport 需要目标节点，否则挂载时直接抛错
    querySelector: options.querySelector ?? (() => null),
    patchProp(el, key, _previous, value) {
      el.props[key] = value;
    },
    insert(el, parent, anchor) {
      if (el.parent) {
        el.parent.children.splice(el.parent.children.indexOf(el), 1);
      }
      el.parent = parent;
      const index = anchor ? parent.children.indexOf(anchor) : -1;
      parent.children.splice(index < 0 ? parent.children.length : index, 0, el);
    },
    remove(el) {
      if (el.parent) {
        el.parent.children.splice(el.parent.children.indexOf(el), 1);
        el.parent = null;
      }
    },
    createElement: createNode,
    createText: (text) => Object.assign(createNode('#text'), { text }),
    createComment: () => createNode('#comment'),
    setText: (el, text) => (el.text = text),
    setElementText: (el, text) => (el.text = text),
    parentNode: (el) => el.parent,
    nextSibling: (el) =>
      el.parent?.children[el.parent.children.indexOf(el) + 1] || null,
  });
  return { renderer, createNode };
}

/** 深度优先遍历渲染出来的节点树，模板结构调整不会让查找失效。 */
export function findAll(root, predicate) {
  return [
    ...(predicate(root) ? [root] : []),
    ...(root.children ?? []).flatMap((child) => findAll(child, predicate)),
  ];
}

export function byClass(root, name) {
  return findAll(root, (el) =>
    String(el.props.class ?? '')
      .split(/\s+/)
      .includes(name),
  );
}

/** 收集节点及其后代里的文本，用于断言渲染结果而不只是响应式数据。 */
export function collectText(root) {
  return [root.text ?? '', ...(root.children ?? []).map(collectText)].join('');
}

/**
 * 用 getCurrentInstance 拿到根实例，再遍历组件树找子组件的 props，
 * 避免依赖 `app._instance.subTree.component.subTree` 这类固定私有路径。
 * 这里不挂载，调用方可以先 provide / 注册组件再 `app.mount(root)`。
 */
export function createAppWithInstance(renderer, render, onSetup) {
  let instance = null;
  const root = createNode('root');
  const app = renderer.createApp({
    setup() {
      instance = getCurrentInstance();
      onSetup?.();
      return () => render();
    },
  });
  return { app, root, getRootInstance: () => instance };
}

/** 按组件名（`__name` / `name`）收集组件树里的匹配项，遍历顺序即渲染顺序。 */
export function findAllComponents(instance, name) {
  const matches = [];
  const walk = (vnode) => {
    if (!vnode || typeof vnode !== 'object') return;
    if (Array.isArray(vnode)) return vnode.forEach(walk);
    if ((vnode.type?.name ?? vnode.type?.__name) === name && vnode.component) {
      matches.push(vnode.component);
    }
    if (Array.isArray(vnode.children)) vnode.children.forEach(walk);
    walk(vnode.component?.subTree);
  };
  walk(instance?.subTree);
  return matches;
}

/** 按组件名（`__name` / `name`）在组件树里查找子组件实例。 */
export function findComponent(instance, name) {
  return findAllComponents(instance, name)[0] ?? null;
}
