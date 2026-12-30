import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const componentPath = new URL(
  '../src/components/user-avatar-info/index.vue',
  import.meta.url,
);

/** 把编译后的 CSS 拆成规则对象，断言针对声明而不是整串文本子串。 */
function parseRules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const closeOf = (open) => {
    let depth = 0;
    for (let i = open; i < text.length; i += 1) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') {
        depth -= 1;
        if (depth === 0) return i;
      }
    }
    return text.length;
  };
  const collect = (from, to, nested) => {
    const rules = [];
    let cursor = from;
    while (cursor < to) {
      const open = text.indexOf('{', cursor);
      if (open < 0 || open > to) break;
      const close = closeOf(open);
      const head = text.slice(cursor, open).trim();
      const body = text.slice(open + 1, close);
      if (head.startsWith('@')) {
        // 媒体查询里的声明同样算作该选择器的样式
        if (/^@(media|supports|layer|container)/.test(head)) {
          rules.push(...collect(open + 1, close, true));
        }
      } else if (head) {
        rules.push({
          selector: head,
          nested,
          declarations: body
            .split(';')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => ({
              property: line.slice(0, line.indexOf(':')).trim(),
              value: line.slice(line.indexOf(':') + 1).trim(),
            })),
        });
      }
      cursor = close + 1;
    }
    return rules;
  };
  return collect(0, text.length, false);
}

/** 选择器里是否出现了这个类名（排除 user-avatar-info-x 这类前缀误命中）。 */
function rulesWithClass(rules, name) {
  const pattern = new RegExp(`\\.${name}(?![\\w-])`);
  return rules.filter((rule) => pattern.test(rule.selector));
}

const declaration = (rules, name, property) =>
  rulesWithClass(rules, name)
    .flatMap((rule) => rule.declarations)
    .filter((entry) => entry.property === property)
    .map((entry) => entry.value);

const result = await build({
  root,
  configFile: `${root}vite.config.ts`,
  logLevel: 'silent',
  // 与其他用例分开的依赖缓存，且绝不写 dist（dist 由构建流水线独占）
  cacheDir: join(tmpdir(), 'disguise-ui-tests', 'user-avatar-info-styles'),
  build: { write: false },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap(
  (bundle) => bundle.output,
);
const asset = outputs.find((output) => output.fileName === 'style.css');
assert.ok(asset?.type === 'asset', 'the package must ship a stylesheet');
const css = String(asset.source);
const rules = parseRules(css);
assert.ok(rules.length > 50, 'the stylesheet must contain parseable rules');

test('every avatar class the component can emit has a published rule', async () => {
  const component = await readFile(componentPath, 'utf8');
  const template = component.slice(
    component.indexOf('<template>') + 10,
    component.lastIndexOf('</template>'),
  );
  const classes = [...template.matchAll(/\sclass="([^"]+)"/g)].flatMap(
    (match) => match[1].split(/\s+/).filter(Boolean),
  );
  assert.ok(classes.length > 30, 'check the complete component template');
  for (const name of new Set(classes)) {
    assert.ok(
      name.startsWith('user-avatar-info'),
      `avatar layout must not rely on host utility class ${name}`,
    );
  }
  // :class 的字面量、popper-class 与 script 里的修饰类同样会出现在真实 DOM 上
  const emitted = new Set(
    [...component.matchAll(/user-avatar-info[\w-]*/g)].map((match) => match[0]),
  );
  assert.ok(emitted.size > 30, 'collect the full class surface');
  for (const name of emitted) {
    const matched = rulesWithClass(rules, name);
    assert.ok(
      matched.length > 0,
      `missing published style: .${name} is used but never styled`,
    );
    assert.ok(
      matched.some((rule) => rule.declarations.length > 0),
      `empty published style: .${name} has no declaration`,
    );
  }
});

test('the trigger stays an inline box so table rows keep their density', () => {
  const display = [
    ...declaration(rules, 'user-avatar-info', 'display'),
    ...declaration(rules, 'user-avatar-info__trigger', 'display'),
  ];
  assert.ok(display.length > 0, 'the avatar root must set a display');
  for (const value of display) {
    assert.ok(
      value.startsWith('inline'),
      `avatar root must not be a block box, got display: ${value}`,
    );
  }
  assert.ok(
    declaration(rules, 'user-avatar-info__trigger', 'align-items').some(
      (value) => value.includes('center'),
    ),
    'avatar and text must be vertically centred',
  );
});

test('name and subtitle truncate instead of overflowing the cell', () => {
  for (const name of ['user-avatar-info__name', 'user-avatar-info__subtitle']) {
    const overflow = declaration(rules, name, 'overflow');
    const ellipsis = declaration(rules, name, 'text-overflow');
    const wrap = declaration(rules, name, 'white-space');
    assert.ok(
      overflow.some((value) => value.includes('hidden')),
      `${name} must clip its text`,
    );
    assert.ok(
      ellipsis.some((value) => value === 'ellipsis'),
      `${name} must render an ellipsis`,
    );
    assert.ok(
      wrap.some((value) => value === 'nowrap'),
      `${name} must not wrap inside the row`,
    );
  }
});

test('the online badge has its own colour distinct from the idle badge', () => {
  const idle = declaration(
    rules,
    'user-avatar-info__presence-badge',
    'background',
  );
  const online = declaration(
    rules,
    'user-avatar-info__presence-badge--online',
    'background',
  );
  assert.ok(idle.length > 0, 'the presence badge needs a resting colour');
  assert.ok(online.length > 0, 'the online state needs a published colour');
  assert.notEqual(
    online[online.length - 1],
    idle[0],
    'online must not reuse the idle background',
  );
});

test('teleported drawer and tooltip styles survive being moved out of the trigger', () => {
  // 抽屉与 tooltip 会被传送到 body 下，任何挂在 .user-avatar-info 后代选择器里的规则都会失效
  const teleported = ['user-avatar-info-drawer', 'user-avatar-info-tooltip'];
  for (const name of teleported) {
    const matched = rulesWithClass(rules, name);
    assert.ok(
      matched.length > 0,
      `. ${name} must ship styles for the teleported layer`,
    );
    for (const rule of matched) {
      const scoped = rule.selector
        .split(',')
        .every((part) =>
          new RegExp(`\\.user-avatar-info(?![\\w-])[^\\s]*\\s+\\.${name}`).test(
            part,
          ),
        );
      assert.ok(
        !scoped,
        `${name} is teleported to body; scoped selector must be a top-level rule: ${rule.selector}`,
      );
    }
  }
  const hero = rulesWithClass(rules, 'user-avatar-info-drawer__hero');
  assert.ok(
    hero
      .flatMap((rule) => rule.declarations)
      .some((entry) => entry.value.includes('linear-gradient(')),
    'the drawer hero needs a published gradient',
  );
});

test('no published avatar rule is dead code', async () => {
  const component = await readFile(componentPath, 'utf8');
  const emitted = new Set(
    [...component.matchAll(/user-avatar-info[\w-]*/g)].map((match) => match[0]),
  );
  const styled = new Set();
  for (const rule of rules) {
    for (const match of rule.selector.matchAll(/\.user-avatar-info[\w-]*/g)) {
      styled.add(match[0].slice(1));
    }
  }
  const dead = [...styled].filter((name) => !emitted.has(name));
  assert.deepEqual(
    dead,
    [],
    'styles for classes the component no longer emits',
  );
});

test('the package stylesheet is compiled, not a Tailwind entry point', () => {
  assert.ok(!css.includes('@tailwind'), 'publish compiled CSS');
  assert.ok(!/@apply/.test(css), 'no unapplied Tailwind directives');
});
