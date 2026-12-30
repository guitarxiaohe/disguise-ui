import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { build } from 'vite';

/**
 * 组件库只发布编译后的 style.css，宿主不会替 disguise-ui 跑 Tailwind。
 * 模板里写工具类 = 本地文档站看着正常、装完包全是裸样式。
 */
const UTILITIES = [
  'block',
  'inline',
  'inline-block',
  'inline-flex',
  'flex',
  'grid',
  'hidden',
  'contents',
  'relative',
  'absolute',
  'fixed',
  'sticky',
  'static',
  'truncate',
  'group',
  'cursor-(?:pointer|not-allowed|grab|grabbing|wait|move|text)',
  'shadow(?:-(?:xs|sm|md|lg|xl|2xl|inner|none))?',
  'rounded(?:-(?:none|xs|sm|md|lg|xl|2xl|3xl|full))?(?:-(?:t|r|b|l|s|e|tl|tr|br|bl)(?:-(?:sm|md|lg|xl|2xl|3xl|full))?)?',
  'border(?:-(?:0|2|4|none|solid|dashed|dotted))?',
  'overflow(?:-(?:auto|hidden|scroll|visible|clip))?(?:-[xy])?',
  'items-(?:start|end|center|baseline|stretch)',
  'justify-(?:start|end|center|between|around|evenly)',
  'content-(?:start|end|center|between|around|baseline)',
  'self-(?:start|end|center|stretch|baseline)',
  'gap(?:-[xy])?-(?:\\d+|\\[[^\\]]+\\])',
  'grid-(?:cols|rows)-(?:\\d+|none|subgrid|\\[[^\\]]+\\])',
  '(?:col|row)-span-(?:\\d+|full)',
  'flex-(?:col|row|wrap|nowrap|initial|1|auto|none)(?:-reverse)?',
  '(?:shrink|grow)(?:-(?:0|full))?',
  'order-(?:first|none|last|\\d+)',
  'z-(?:auto|-?\\d+)',
  'transition(?:-(?:all|colors|opacity|shadow|transform|none))?',
  'duration-(?:\\d+|\\[[^\\]]+\\])',
  'ease-(?:in|out|linear)',
  '-?(?:translate|scale|rotate|skew)-(?:x|y)?-(?:\\d+|px|full|none|\\[[^\\]]+\\])',
  'origin-(?:center|top|bottom|left|right)',
  'pointer-events-(?:none|auto)',
  'resize(?:-[xy])?',
  'select-(?:none|text|all|auto)',
  'whitespace-(?:nowrap|pre|pre-line|pre-wrap|normal|break-spaces)',
  'space-[xy]-(?:\\d+|reverse)',
  'leading-(?:none|tight|snug|normal|relaxed|loose|\\d+)',
  'font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black|mono|sans|serif)',
  'text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|left|center|right|justify|start|end|uppercase|lowercase|capitalize|break-all|wrap|nowrap)',
  'text-\\[[^\\]]+\\]',
  'text-(?:gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|primary|success|warning|danger)(?:-(?:50|\\d{2,3}))?(?:/\\d{1,3})?',
  'bg-(?:gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|primary|success|warning|danger|white|black|transparent|current|inherit)(?:-(?:50|\\d{2,3}))?(?:/\\d{1,3})?',
  'bg-(?:gradient|linear|radial|repeat|no-repeat|cover|contain|center|top|bottom)',
  'bg-\\[[^\\]]+\\]',
  '(?:m|p)(?:[trblxy])?-(?:\\d+|px|auto|full|screen|\\[[^\\]]+\\])',
  '[wh]-(?:full|screen|min|max|fit|auto|\\d+|\\[[^\\]]+\\])',
  '(?:min|max)-[wh]-(?:\\d+|full|screen|min|max|fit|\\[[^\\]]+\\])',
  '(?:top|right|bottom|left|inset)(?:-[xy])?-(?:\\d+|full|auto|\\[[^\\]]+\\])',
  'line-through|overline|underline',
  'opacity-(?:\\d+|\\[[^\\]]+\\])',
  'animate-(?:spin|ping|pulse|bounce|slow|fast|none|\\[[^\\]]+\\])',
  'backdrop-blur(?:-(?:none|sm|md|lg|xl))?',
  'ring(?:-(?:0|1|2|sm|md|lg|inset))?',
];

const UTILITY_CLASS = new RegExp(`^(?:[a-z-]+:)*(?:${UTILITIES.join('|')})$`);

function vueFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...vueFiles(full));
    else if (entry.name.endsWith('.vue')) found.push(full);
  }
  return found;
}

/** 静态 class / :class 字面量，以及 script 里拼出来的完整类名。 */
function classTokens(source) {
  const tokens = [];
  for (const match of source.matchAll(/\s(?::?class)="([^"]*)"/g)) {
    const value = match[1];
    if (value.includes('`') || value.includes('$')) continue;
    tokens.push(...value.split(/\s+/));
  }
  return tokens.filter(Boolean);
}

function parseRules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let cursor = 0;
  while (cursor < text.length) {
    const open = text.indexOf('{', cursor);
    if (open < 0) break;
    let depth = 0;
    let close = text.length;
    for (let i = open; i < text.length; i += 1) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          close = i;
          break;
        }
      }
    }
    const head = text.slice(cursor, open).trim();
    const body = text.slice(open + 1, close);
    if (head && !head.startsWith('@')) {
      rules.push({
        selector: head,
        declarations: body
          .split(';')
          .map((line) => line.trim())
          .filter(Boolean),
      });
    }
    cursor = close + 1;
  }
  return rules;
}

const root = fileURLToPath(new URL('../', import.meta.url));
const result = await build({
  root,
  configFile: join(root, 'vite.config.ts'),
  logLevel: 'silent',
  // 与其他用例分开的依赖缓存，且绝不写 dist（dist 由构建流水线独占）
  cacheDir: join(tmpdir(), 'disguise-ui-tests', 'style-hygiene'),
  build: { write: false },
});
const outputs = (Array.isArray(result) ? result : [result]).flatMap(
  (bundle) => bundle.output,
);
const asset = outputs.find((output) => output.fileName === 'style.css');
assert.ok(asset?.type === 'asset', 'the package must ship a stylesheet');
const css = String(asset.source);
const rules = parseRules(css);

test('the utility-class scanner is not vacuous', () => {
  for (const sample of [
    'flex',
    'items-center',
    'text-[red]',
    'w-[720px]',
    'hover:-translate-y-px',
    'bg-black/60',
    'rounded-md',
    'grid-cols-2',
    'justify-between',
  ]) {
    assert.match(sample, UTILITY_CLASS, `${sample} 应当被识别为工具类`);
  }
  for (const sample of [
    'table-entity__pagination',
    'is-loading',
    'el-select-v2__menu',
    'picture-cell',
    'translate-field',
    'translate-toolbar__label',
    'border-box',
    'flex-wrap-outer',
    'grid-list',
    'image-viewer',
  ]) {
    assert.doesNotMatch(sample, UTILITY_CLASS, `${sample} 不是工具类`);
  }
});

test('component templates do not rely on Tailwind utilities', () => {
  const offenders = [];
  for (const file of vueFiles(join('src', 'components'))) {
    for (const token of classTokens(readFileSync(file, 'utf8'))) {
      if (UTILITY_CLASS.test(token)) offenders.push(`${file}: ${token}`);
    }
  }
  assert.deepEqual(offenders, [], '这些类只在文档站的 Tailwind 下生效');
});

test('the classes rewritten from Tailwind utilities ship real rules', () => {
  // 这些位置原来是 flex/gap/text-[…] 一类工具类，宿主没有 Tailwind 时会退化成裸样式。
  const required = [
    'images-view__stack',
    'images-view__item',
    'images-view__image',
    'images-view__state',
    'images-view__preview',
    'images-view__count',
    'price-cell__current',
    'price-cell__old',
    'file-cell__list',
    'file-cell__item',
    'file-cell__extra',
    'file-icon-wrapper',
    'picture-cell__list',
    'table-entity__pagination',
    'table-entity__toolbar',
  ];
  const missing = required.filter(
    (name) =>
      !rules.some(
        (rule) =>
          new RegExp(`\\.${name}(?![\\w-])`).test(rule.selector) &&
          rule.declarations.length > 0,
      ),
  );
  assert.deepEqual(missing, [], '产物样式里找不到这些布局类');
});

test('the library build stays free of Tailwind', () => {
  const config = readFileSync(join('vite.config.ts'), 'utf8');
  assert.doesNotMatch(config, /tailwind/i, '库构建不挂 Tailwind 插件');

  const pkg = JSON.parse(readFileSync(join('package.json'), 'utf8'));
  for (const field of ['dependencies', 'peerDependencies']) {
    assert.equal(
      pkg[field]?.tailwindcss,
      undefined,
      `${field} 不应要求宿主安装 Tailwind`,
    );
  }
  assert.ok(!/@apply|@tailwind|@import\s+['"]tailwindcss/.test(css));
});
