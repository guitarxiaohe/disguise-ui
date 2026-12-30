import { useAccessStore } from '@/runtime/access';

import type { SearchFormValues } from '../search-form/index.type';
import type { CrudPageRecord, ExportConfig } from './index.type';

/**
 * token 是凭证，只随请求头走，不进请求体也不写日志；未注入 getAccessToken 时不带。
 */
export function buildAuthHeaders(): Record<string, string> {
  const token = useAccessStore().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * 勾选行转导出用的 ids：逗号串便于 RuoYi 端用 BaseEntity.params 绑定，
 * 不需要为每个接口加字段；一个主键都取不到时返回空串，交给后端按查询条件导出全部。
 */
export function resolveSelectedIds(
  rows: CrudPageRecord[],
  key: string,
): string {
  return rows
    .map((row) => row?.[key])
    .filter((id) => id !== undefined && id !== null && id !== '')
    .join(',');
}

export interface ExportPayloadInput {
  config?: ExportConfig;
  /** 表格当前生效的查询条件 */
  query: SearchFormValues;
  rows: CrudPageRecord[];
  rowKey: string;
}

/**
 * 导出请求体：onExport 只负责拼参数，地址与鉴权由组件补齐。
 * onExport 的返回值不保证是可写对象——页面可能只借它做副作用、返回数组或空值——
 * 所以先归一化再决定能否注入 ids，否则开 includeSelectedIds 的页面会直接抛错。
 */
export function buildExportPayload({
  config,
  query,
  rows,
  rowKey,
}: ExportPayloadInput): Record<string, any> | CrudPageRecord[] {
  const returned = config?.onExport
    ? config.onExport({
        queryParmas: query,
        queryParams: query,
        rows,
      })
    : undefined;
  // 数组载荷完全由页面定义，塞不进 ids，原样交给请求层
  if (Array.isArray(returned)) return returned;
  const payload: Record<string, any> =
    returned && typeof returned === 'object' ? { ...returned } : { ...query };
  // 默认不改既有导出范围：只有显式开启才把勾选行主键带进请求体
  if (!config?.includeSelectedIds) return payload;
  if (payload.ids === undefined) {
    const ids = resolveSelectedIds(rows, config.idKey ?? rowKey);
    if (ids) payload.ids = ids;
  }
  return payload;
}
