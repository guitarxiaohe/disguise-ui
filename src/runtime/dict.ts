import { computed } from 'vue';

import { getDictDataSourceVersion, getLocale, loadDictData } from './context';

/******************************** 字典 ********************************/

export const DICT_DATA_ALL_QUERY_KEY = ['disguise-ui', 'dict', 'all'];

/**
 * 字典项文案随语言变化，数据源随宿主重新注入变化，
 * 缓存键必须带上这两个维度，否则切语言后仍显示旧标签。
 */
export function dictDataQueryKey() {
  return computed(() => [
    ...DICT_DATA_ALL_QUERY_KEY,
    getLocale().value,
    getDictDataSourceVersion().value,
  ]);
}

export interface DictValueItem {
  id?: number | string;
  code?: string;
  name?: string;
  color?: string;
  description?: string;
  status?: boolean | number;
  dictCode?: string;
  cssClass?: string;
  dictLabel?: string;
  dictType?: string;
  dictValue?: string;
  dict?: {
    code: string;
  };
}

/**
 * 读取宿主注入的全量字典。未注入时返回空对象。
 */
export function fetchAllDictData() {
  return loadDictData();
}
