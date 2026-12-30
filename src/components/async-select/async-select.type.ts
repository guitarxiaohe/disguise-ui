/** ****************************** 分页参数 ********************************/

export type AsyncSelectFetchParams = {
  keyword?: string;
  page: number;
  per_page: number;
  params?: Record<string, any>;
  /** 回显已选项时需要查询的值；远程接口应按值过滤，而不是返回全量数据。 */
  selectedValues?: Array<number | string>;
};

/** ****************************** 分页结果 ********************************/

export type AsyncSelectFetchResult = {
  items: Record<string, any>[];
  total: number;
};

/** AsyncSelect 远程分页取数函数。 */
export type AsyncSelectDataFetcher = (
  params: AsyncSelectFetchParams,
) => Promise<AsyncSelectFetchResult>;

/**
 * 已选值的批量详情查询。不传时组件复用 fetcher 的 selectedValues 协议，
 * 宿主没有实现该协议时回显只能拿到裸 ID。
 */
export type AsyncSelectDetailFetcher = (
  selectedValues: Array<number | string>,
) => Promise<Record<string, any>[]>;

/** ****************************** 选中值 ********************************/

export type SelectVal = (number | string)[] | null | number | string;
