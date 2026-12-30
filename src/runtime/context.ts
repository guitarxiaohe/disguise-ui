import type { CSSProperties, Component, MaybeRefOrGetter, Ref } from 'vue';

import { computed, ref, shallowRef, toValue } from 'vue';

import type { DictValueItem } from './dict';
import type { DisguiseRequestClient } from './request';
import type { DisguiseUserData, UserLookupFields } from './user';
import type { TranslateLanguage } from '../components/schema-form/schema-form.type';

/******************************** 宿主配置 ********************************/

export interface UploadFileOptions {
  /** OSS 保存目录，相对 attachment/v3 */
  baseFolder?: string;
  /** 是否给图片加中心水印 */
  addWatermark?: boolean;
  /** 上传进度 0-100 */
  onProgress?: (percent: number) => void;
}

export interface UploadFileResult {
  url: string;
  cache_url?: string;
}
export interface PaginationConfig {
  layout?: string;
  background?: boolean;
  pageSizes?: number[];
  /** 异步取数和 change 事件中页码对应的参数名 */
  pageNumField?: string;
  /** 异步取数和 change 事件中每页条数对应的参数名 */
  pageSizeField?: string;
  /** 分页条数下拉菜单的样式；默认层级高于 DialogList 弹窗 */
  popperStyle?: CSSProperties;
}

/**
 * UserAvatarInfo 抽屉详情卡片字段配置
 * - 内置字段（name/gender/age/workYears/jobLevel/phone/email/department）
 *   未提供 value 时自动取对应 props 的展示值
 * - 自定义字段需提供 value，label / icon 可覆盖默认文案与图标
 */
export interface UserAvatarDrawerField {
  /** 字段 key，同时用于匹配内置取值、默认 label 与默认 icon */
  key: string;
  /** 字段名；不传时内置字段取默认国际化文案，未知 key 回退为 key 本身 */
  label?: string;
  /** 字段图标；不传时取内置 icon 映射，未知 key 回退为默认图标 */
  icon?: Component;
  /** 自定义展示值，优先于内置 key 的默认取值（空值统一显示「暂无」） */
  value?: string | number;
}
export interface DisguiseOptions {
  /** 组件内置文案语言，默认 zh-CN */
  locale?: string;
  /** 覆盖内置文案，key 路径与组件里的 t() 一致 */
  messages?: Record<string, Record<string, unknown>>;
  /** 多语言表单的全局默认语言列表，字段 translateConfig.language 优先 */
  translateLanguages?: TranslateLanguage[];
  /** 导入、导出使用的请求客户端。传 null 可清除已注入的客户端。 */
  request?: DisguiseRequestClient | null;
  /** 按字典编码返回字典项。不传时字典标签显示原始值；传 null 可清除。 */
  fetchAllDictData?: (() => Promise<Record<string, DictValueItem[]>>) | null;
  /** 返回允许当前账号查看的用户展示数据；头像列需要时才调用。null 可关闭查询。 */
  fetchAllUserData?: (() => Promise<DisguiseUserData[]>) | null;
  /** 头像列字段与用户匹配字段的映射；未配置的列仍读取行内用户信息。 */
  userLookupFields?: UserLookupFields;
  /** 在线用户 ID 列表，支持 ref 或 getter，宿主通过 WebSocket 更新后所有头像同步展示。 */
  userOnline?: MaybeRefOrGetter<readonly (string | number)[]>;
  /** 图片和附件上传。传 null 可清除已注入的上传实现。 */
  uploadFile?:
    | ((file: File, options?: UploadFileOptions) => Promise<UploadFileResult>)
    | null;
  /** 相对图片路径要拼接的域名 */
  imageBaseUrl?: string;
  /** 返回 false 时隐藏对应权限按钮。不传时全部显示；传 null 恢复为全部显示 */
  hasAccess?: ((codes: string[]) => boolean) | null;
  /** 导出请求附带的 token。传 null 恢复为无 token */
  getAccessToken?: (() => string) | null;
  /** BaseCard 阴影 */
  cardShadow?: 'always' | 'hover' | 'never';

  /** TableEntity 分页器的全局配置 */
  paginationConfig?: PaginationConfig;

  /** 表格本地配置的全局存储前缀；支持 ref/getter，空字符串关闭全局持久化 */
  storageKey?: MaybeRefOrGetter<string>;

  /** UserAvatarInfo 抽屉详情字段的全局配置，组件 drawerFields prop 优先于它 */
  userAvatarDrawerFields?: UserAvatarDrawerField[];
}

const locale = ref('zh-CN');
const messages = ref<Record<string, Record<string, unknown>>>({});
const translateLanguages = ref<TranslateLanguage[]>([]);
const accessChecker = ref<(codes: string[]) => boolean>(() => true);
const accessTokenReader = ref<() => string>(() => '');
const cardShadow = ref<'always' | 'hover' | 'never'>('hover');
const paginationConfig = ref<PaginationConfig>({
  layout: 'total, sizes, prev, pager, next, jumper',
  background: true,
  pageSizes: [10, 20, 50, 100],
  pageNumField: 'pageNum',
  pageSizeField: 'pageSize',
  popperStyle: { zIndex: 4000 },
});
const userAvatarDrawerFields = ref<UserAvatarDrawerField[] | null>(null);
const storageKeySource = shallowRef<{
  source: NonNullable<DisguiseOptions['storageKey']>;
}>({ source: '' });
const storageKey = computed(() => toValue(storageKeySource.value.source));
const userDataLoader = shallowRef<DisguiseOptions['fetchAllUserData']>(null);
const userDataSourceVersion = ref(0);
const userLookupFields = ref<UserLookupFields>({});
const userOnlineSource = shallowRef<{
  source: NonNullable<DisguiseOptions['userOnline']>;
}>({ source: [] });
// 全部头像共享一次 ID 归一化，避免每个单元格重复扫描在线用户列表。
const onlineUserIds = computed<ReadonlySet<string>>(
  () => new Set(toValue(userOnlineSource.value.source).map(String)),
);

/**
 * 注入项用 ref 存放：宿主常在组件挂载之后才 setupDisguise，
 * 非响应式的 let 会让 computed 里的读取永远停在首次求值时的空值。
 */
const requestClient = shallowRef<DisguiseRequestClient | null>(null);
const dictLoader =
  shallowRef<NonNullable<DisguiseOptions['fetchAllDictData']>>();
const dictDataSourceVersion = ref(0);
const fileUploader = shallowRef<NonNullable<DisguiseOptions['uploadFile']>>();
const imageBaseUrl = ref('');
const accessCheckerInjected = ref(false);
/**
 * 写入组件运行时需要的请求、上传、字典和文案。
 */
export function configureDisguise(options: DisguiseOptions) {
  if (options.locale) locale.value = options.locale;
  if (options.messages) messages.value = options.messages;
  if (options.translateLanguages !== undefined) {
    translateLanguages.value = options.translateLanguages;
  }
  if (options.request !== undefined) requestClient.value = options.request;
  if (options.fetchAllDictData !== undefined) {
    dictLoader.value = options.fetchAllDictData ?? undefined;
    // 重新注入意味着数据源换了，全量字典缓存必须失效。
    dictDataSourceVersion.value += 1;
  }
  if (
    options.fetchAllUserData !== undefined &&
    options.fetchAllUserData !== userDataLoader.value
  ) {
    userDataLoader.value = options.fetchAllUserData;
    userDataSourceVersion.value += 1;
  }
  if (options.userLookupFields !== undefined) {
    userLookupFields.value = options.userLookupFields;
  }
  if (options.userOnline !== undefined) {
    userOnlineSource.value = { source: options.userOnline };
  }
  if (options.uploadFile !== undefined) {
    fileUploader.value = options.uploadFile ?? undefined;
  }
  if (options.imageBaseUrl !== undefined)
    imageBaseUrl.value = options.imageBaseUrl;
  if (options.hasAccess !== undefined) {
    accessChecker.value = options.hasAccess ?? (() => true);
    accessCheckerInjected.value = Boolean(options.hasAccess);
  }
  if (options.getAccessToken !== undefined) {
    accessTokenReader.value = options.getAccessToken ?? (() => '');
  }
  if (options.cardShadow) cardShadow.value = options.cardShadow;
  if (options.paginationConfig) {
    paginationConfig.value = {
      ...paginationConfig.value,
      ...options.paginationConfig,
    };
  }
  if (options.storageKey !== undefined) {
    storageKeySource.value = { source: options.storageKey };
  }
  if (options.userAvatarDrawerFields !== undefined) {
    userAvatarDrawerFields.value = options.userAvatarDrawerFields;
  }
}

export function getLocale() {
  return locale;
}

export function getExtraMessages() {
  return messages;
}

export function getTranslateLanguages(): Ref<TranslateLanguage[]> {
  return translateLanguages;
}

export function getRequestClient() {
  return requestClient.value ?? undefined;
}

export function loadDictData(): Promise<Record<string, DictValueItem[]>> {
  return dictLoader.value?.() ?? Promise.resolve({});
}

/** 全量字典的数据源版本；宿主重新注入 loader 后自增，用于隔离查询缓存。 */
export function getDictDataSourceVersion() {
  return dictDataSourceVersion;
}

export function getFileUploader() {
  return fileUploader.value;
}

export function getImageBaseUrl() {
  return imageBaseUrl.value;
}

export function getAccessChecker() {
  return accessChecker;
}

/** 宿主是否注入过权限判定；未注入时按钮权限默认放行。 */
export function hasInjectedAccessChecker() {
  return accessCheckerInjected.value;
}

export function getAccessToken() {
  return accessTokenReader.value();
}

export function getCardShadow() {
  return cardShadow;
}
export function getPaginationConfig(): Ref<PaginationConfig> {
  return paginationConfig;
}
export function getStorageKey() {
  return storageKey;
}
export function getUserAvatarDrawerFields(): Ref<
  UserAvatarDrawerField[] | null
> {
  return userAvatarDrawerFields;
}

export function getUserDataLoader() {
  return userDataLoader;
}

export function getUserDataSourceVersion() {
  return userDataSourceVersion;
}

export function getUserLookupFields(): Ref<UserLookupFields> {
  return userLookupFields;
}

export function getOnlineUserIds() {
  return onlineUserIds;
}
