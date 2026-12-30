// 构建期由 Vite 注入，用于把开发期提示挡在生产包之外。
interface ImportMeta {
  readonly env?: { DEV?: boolean; MODE?: string; PROD?: boolean };
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent;
  export default component;
}

declare module '*.svg' {
  const source: string;
  export default source;
}

declare module '*.json' {
  const value: Record<string, unknown>;
  export default value;
}
