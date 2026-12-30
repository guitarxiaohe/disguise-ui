import type { DialogListColumn } from '@/components/dialog-list/index.type';

/** ****************************** 类型 ********************************/

export type EntityFetchParams = {
  keyword?: string;
  page: number;
  per_page: number;
  params?: Record<string, any>;
  /** AsyncSelect 回显已选项时传入，接口应按 valueKey 对应字段过滤。 */
  selectedValues?: Array<number | string>;
};

export type EntityFetchResult = {
  items: Record<string, any>[];
  total: number;
};

/**
 * 实体定义：把一个业务键（如 'dept'）映射到取数函数与展示字段，
 * 供 schema-form 的 async-select 字段按 entityKey 查表使用。
 */
export type EntityDefinition = {
  /** 弹窗列表的列配置，可附带 `search` 搜索元数据（生成弹窗内的搜索表单） */
  columns?: DialogListColumn[];
  dialogTitle?: string;
  fetch: (params: EntityFetchParams) => Promise<EntityFetchResult>;
  key: string;
  labelKey: string;
  subtitleKey?: string;
  valueKey: string;
};

/** ****************************** 注册表 ********************************/

const entities = new Map<string, EntityDefinition>();

export function registerEntity(definition: EntityDefinition) {
  entities.set(definition.key, definition);
}

export function getEntity(key: string): EntityDefinition | undefined {
  return entities.get(key);
}

/**
 * 注销一个实体，返回是否真的删掉了。
 * 注册表是模块级 Map，热更新或测试用例不复位会让上一次的 fetch 闭包继续生效。
 */
export function unregisterEntity(key: string) {
  return entities.delete(key);
}

/** 清空整张注册表，仅供测试收尾与热更新重建使用。 */
export function clearEntities() {
  entities.clear();
}

/** ****************************** 工具 ********************************/

/** 数组展开、逗号分隔串拆分，统一成去空格小写的候选值；空值不产生候选。 */
function toCandidates(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(toCandidates);
  if (value === null || value === undefined) return [];
  return String(value)
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0);
}

/**
 * 单字段收窄：行值命中任一目标值即可（多选筛选的常见语义），
 * 行值是数组或逗号分隔串时按包含比较，否则退化为忽略大小写的相等比较。
 */
function matchField(actual: unknown, expected: unknown): boolean {
  const wanted = toCandidates(expected);
  if (!wanted.length) return true;
  const candidates = toCandidates(actual);
  return wanted.some((value) => candidates.includes(value));
}

/** @deprecated 远程实体应由接口按 page/per_page 分页；仅保留给纯本地数据。 */
export function paginateLocally(
  rows: Record<string, any>[],
  { keyword, page, per_page, params }: EntityFetchParams,
  searchKeys: string[],
): EntityFetchResult {
  const kw = keyword?.trim().toLowerCase();
  const searched = kw
    ? rows.filter((row) =>
        searchKeys.some((key) =>
          String(row[key] ?? '')
            .toLowerCase()
            .includes(kw),
        ),
      )
    : rows;
  const items = params
    ? searched.filter((row) =>
        Object.entries(params).every(([key, expected]) =>
          matchField(row[key], expected),
        ),
      )
    : searched;
  return {
    items: items.slice((page - 1) * per_page, page * per_page),
    total: items.length,
  };
}
