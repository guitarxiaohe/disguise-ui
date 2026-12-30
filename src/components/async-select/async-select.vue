<script setup lang="ts">
import type { DialogListColumn } from '@/components/dialog-list/index.type';

import type {
  AsyncSelectDataFetcher,
  AsyncSelectDetailFetcher,
  AsyncSelectFetchParams,
  SelectVal,
} from './async-select.type';

import {
  computed,
  nextTick,
  ref,
  useAttrs,
  useId,
  watch,
  watchEffect,
} from 'vue';

import moreDotIcon from '@/assets/svgs/more-dot.svg';
import DialogList from '@/components/dialog-list/index.vue';
import { useDictData } from '@/composables/use-dict-data';
import { Loading } from '@element-plus/icons-vue';
import { ElButton, ElIcon, ElSelectV2 } from 'element-plus';

import { warnOnce } from '@/runtime/dev';
import { $t as t } from '@/runtime/i18n';

import {
  loadMissingSelectedOptions,
  resolveSelectedLabel,
} from './async-select.utils';

// 宿主透传的 id/aria-* 只能有一个落点，见下方 rootAttrs / selectAttrs 的拆分
defineOptions({ inheritAttrs: false });

/** ****************************** 类型 ********************************/

type OptLabel = {
  flag: string;
  label: string;
  subtitle: string;
  raw: Record<string, any>;
};

type Opt = { value: number | string; label: OptLabel };
type OptionItem = Record<string, any>;

/** ****************************** Props & Emits ********************************/

const props = withDefaults(
  defineProps<{
    modelValue: SelectVal;
    multiple?: boolean;
    /** 数据获取函数，支持分页 + 搜索 */
    fetcher?: AsyncSelectDataFetcher;
    /** 固定选项。传入后使用本地选项，不启用异步加载。 */
    options?: OptionItem[];
    /** 字典编码；未配置 fetcher 时自动使用缓存字典选项 */
    dictCode?: string;
    /** 对话框列表的列配置 */
    columns?: DialogListColumn[];
    /** 是否显示「从弹窗中选择」入口；不传时沿用「配了 columns 就开启」 */
    dialogSelect?: boolean;
    /** 固定的附加查询条件，随每次取数一起给 fetcher */
    params?: Record<string, any>;
    /** 已选值的批量详情查询；不传时复用 fetcher 的 selectedValues 协议 */
    detailFetcher?: AsyncSelectDetailFetcher;
    /** 选项值字段名，默认 'id' */
    valueKey?: string;
    /** 选项标签字段名，根据 columns 第一列自动推断 */
    labelKey?: string;
    /** 副标题字段名 */
    subtitleKey?: string;
    placeholder?: string;
    disabled?: boolean;
    dialogTitle?: string;
    /** 每页条数，默认 20 */
    perPage?: number;
  }>(),
  {
    dictCode: undefined,
    detailFetcher: undefined,
    dialogSelect: undefined,
    params: undefined,
    multiple: false,
    fetcher: undefined,
    options: () => [],
    columns: () => [],
    valueKey: 'id',
    labelKey: '',
    placeholder: '',
    disabled: false,
    dialogTitle: '',
    subtitleKey: '',
    perPage: 20,
  },
);

const emit = defineEmits<{
  'update:modelValue': [v: SelectVal];
  change: [v: SelectVal, rows: Record<string, any>[]];
  /** 取数失败，宿主可弹自己的提示；组件内已给出可重试的空态 */
  error: [cause: unknown];
}>();

const { options: dictOptions } = useDictData(() => props.dictCode);
const resolvedOptions = computed<OptionItem[]>(() =>
  props.dictCode ? dictOptions.value : props.options,
);

/** ****************************** 列推断 ********************************/

/** 从 columns 自动推断 labelKey：取第一列的 dataKey */
const resolvedLabelKey = computed(() => {
  if (props.labelKey) return props.labelKey;
  const firstCol = props.columns?.[0];
  if (firstCol?.dataKey) return firstCol.dataKey as string;
  return 'label';
});

/** ****************************** 内部状态 ********************************/

const allItems = ref<Record<string, any>[]>([]);
const selectedOpts = ref<Opt[]>([]);
const currentPage = ref(0);
/** 第一页加载中：此时列表本来就是空的，可以交给 ElSelectV2 显示整表加载态。 */
const loadingFirst = ref(false);
/** 追加页加载中：绝不能透传给 ElSelectV2 的 loading，否则下拉列表会被整块卸载。 */
const loadingMore = ref(false);
const hasMore = ref(true);
const searchKeyword = ref('');
const dropdownOpen = ref(false);
const loadError = ref(false);
/** 失败页码：首屏失败重开首屏，翻页失败只补那一页 */
const failedPage = ref(0);
const pendingBackfill = ref(false);
const isAsync = computed(() => typeof props.fetcher === 'function');
const firstPageRequests = new Map<string, Promise<boolean>>();
let loadedFirstPageKey: null | string = null;
/** 每次重载首屏 +1，在途翻页与回显补全据此判断自己是否已经过期 */
let requestGeneration = 0;
let backfillGeneration = 0;

/**
 * 数据源优先级 fetcher > dictCode > options（与既有实现一致），
 * 这里显式化并在 dev 期提示重复配置，而不是让宿主猜命中的是哪个分支。
 */
const dataSource = computed<'dict' | 'local' | 'none' | 'remote'>(() => {
  if (props.fetcher) return 'remote';
  if (props.dictCode) return 'dict';
  if (props.options?.length) return 'local';
  return 'none';
});
watchEffect(() => {
  const configured = [
    props.fetcher && 'fetcher',
    props.dictCode && 'dictCode',
    props.options?.length && 'options',
  ].filter((name): name is string => !!name);
  if (configured.length > 1) {
    warnOnce(
      'async-select:data-source',
      `数据源重复配置（${configured.join(' / ')}），实际按 ${dataSource.value} 取数`,
    );
  }
});

/** 下拉浮层被传送到 body，用实例级类名定位本实例的虚拟列表滚动容器。 */
const popperScope = `async-select-${useId()}`;
const attrs = useAttrs();
const popperClass = computed(() => {
  const incoming = attrs['popper-class'] ?? attrs.popperClass;
  return typeof incoming === 'string' && incoming
    ? `${popperScope} ${incoming}`
    : popperScope;
});
/** class/style 留在外层容器，其余属性给真正的输入控件，避免 DOM id 与样式落双份 */
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const selectAttrs = computed(() => {
  const {
    class: _class,
    style: _style,
    ...rest
  } = attrs as Record<string, any>;
  return rest;
});

/** 选项里带回的记录，宿主据此回填关联字段（明细行的 fill 依赖它） */
function recordsFor(value: SelectVal): Record<string, any>[] {
  const wanted = Array.isArray(value) ? value : [value];
  const rows: Record<string, any>[] = [];
  for (const option of selectOptions.value) {
    const raw = option.label?.raw;
    if (raw && wanted.some((item) => sameValue(item, option.value))) {
      rows.push(raw);
    }
  }
  return rows;
}

const innerValue = computed<SelectVal>({
  get: () => props.modelValue,
  set: (v) => {
    emit('update:modelValue', v);
    emit('change', v, recordsFor(v));
  },
});

const activeValues = computed<Array<number | string>>(() => {
  if (Array.isArray(props.modelValue)) {
    return props.modelValue.filter(
      (item): item is number | string => item != null,
    );
  }
  return props.modelValue == null ? [] : [props.modelValue];
});

/** ****************************** 选项转换 ********************************/

function resolveValue(item: Record<string, any>): number | string {
  return (item[props.valueKey] ?? item.id ?? item.value ?? '') as
    number | string;
}

function resolveLabel(item: Record<string, any>): string {
  const key = resolvedLabelKey.value;
  return String(item[key] ?? item.label ?? '');
}

function resolveSubtitle(item: Record<string, any>): string {
  if (!props.subtitleKey) return '';
  return String(item[props.subtitleKey] ?? '');
}

function toOpt(item: Record<string, any>): Opt {
  const label = item.label;
  const flag = typeof item.flag === 'string' ? item.flag : '';
  return {
    value: resolveValue(item),
    label: {
      label:
        typeof label === 'string' || typeof label === 'number'
          ? String(label)
          : resolveLabel(item),
      subtitle: resolveSubtitle(item),
      flag,
      raw: item,
    },
  };
}

/** ****************************** 选项合并 ********************************/

function sameValue(left: unknown, right: unknown) {
  return String(left) === String(right);
}

function alignWithActive(value: number | string) {
  const matched = activeValues.value.find((item) => sameValue(item, value));
  return matched ?? value;
}

function appendSelectedOptions(options: Opt[]) {
  for (const option of options) {
    const aligned = { ...option, value: alignWithActive(option.value) };
    if (
      !selectedOpts.value.find((item) => sameValue(item.value, aligned.value))
    ) {
      selectedOpts.value.push(aligned);
    }
  }
}

const selectOptions = computed<Opt[]>(() => {
  const fromQuery = allItems.value.map((item) => {
    const option = toOpt(item);
    return { ...option, value: alignWithActive(option.value) };
  });
  const extra = selectedOpts.value
    .map((option) => ({ ...option, value: alignWithActive(option.value) }))
    .filter(
      (option) =>
        activeValues.value.some((value) => sameValue(value, option.value)) &&
        !fromQuery.find((item) => sameValue(item.value, option.value)),
    );
  return [...fromQuery, ...extra];
});

watch(
  resolvedOptions,
  (options) => {
    if (!isAsync.value) {
      allItems.value = options ?? [];
      hasMore.value = false;
    }
  },
  { immediate: true },
);

/** ****************************** 懒加载分页 ********************************/

function dropdownScrollEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `.${popperScope} .el-select-dropdown__list`,
  );
}

/**
 * ElSelectV2 在 options 变化时会把下拉虚拟列表的 scrollTop 归零（useSelect 内
 * watch(filteredOptions) → resetScrollTop），所以翻页追加后总被弹回顶部。这里记下
 * 追加前的偏移，等那次归零在本次微任务队列里落地后再写回，位置就保持不变。
 */
function appendItems(items: Record<string, any>[]) {
  const scrollEl = dropdownScrollEl();
  const offset = scrollEl?.scrollTop ?? 0;
  allItems.value.push(...items);
  if (!scrollEl) return;
  void nextTick(() => {
    void nextTick(() => {
      if (dropdownScrollEl() === scrollEl) scrollEl.scrollTop = offset;
    });
  });
}

async function loadFirstPage(force = false) {
  const keyword = searchKeyword.value || undefined;
  const requestKey = keyword ?? '';
  if (!force && loadedFirstPageKey === requestKey) return;

  const pendingRequest = firstPageRequests.get(requestKey);
  if (pendingRequest) {
    await pendingRequest;
    return;
  }

  const generation = ++requestGeneration;
  currentPage.value = 1;
  hasMore.value = true;
  loadError.value = false;
  failedPage.value = 0;
  const request = loadPage(1, keyword, generation);
  firstPageRequests.set(requestKey, request);
  try {
    const applied = await request;
    // 失败时不记「已加载」，否则重新展开下拉再也不会重试
    if (applied && (searchKeyword.value || undefined) === keyword) {
      loadedFirstPageKey = requestKey;
    }
  } finally {
    if (firstPageRequests.get(requestKey) === request) {
      firstPageRequests.delete(requestKey);
    }
  }
}

async function loadNextPage(direction: 'bottom' | 'left' | 'right' | 'top') {
  // 顶部触边同样会 emit end-reached，只有滚到底才是翻页。
  if (direction !== 'bottom') return;
  if (loadingFirst.value || loadingMore.value || !hasMore.value) return;
  await loadPage(
    currentPage.value + 1,
    searchKeyword.value || undefined,
    requestGeneration,
  );
}

async function loadPage(
  page: number,
  keyword: undefined | string,
  generation: number,
): Promise<boolean> {
  if (!props.fetcher) return false;
  const isFirstPage = page === 1;
  if (isFirstPage) loadingFirst.value = true;
  else loadingMore.value = true;
  try {
    const result = await props.fetcher({
      page,
      per_page: props.perPage,
      keyword,
      ...(props.params ? { params: props.params } : {}),
    });
    // 更晚一次首屏加载已经重来，旧回包既不能覆盖列表也不能改写加载态
    if (generation !== requestGeneration) return false;
    // An older search must not replace the results for a newer keyword.
    if ((searchKeyword.value || undefined) !== keyword) return false;
    const items = result.items ?? [];
    if (isFirstPage) {
      allItems.value = items;
    } else {
      appendItems(items);
    }
    currentPage.value = page;
    failedPage.value = 0;
    // 接口在非首页常省略 total，用「这一页是否满页」兜底，否则会提前停止翻页。
    const total = Number(result.total);
    hasMore.value = Number.isFinite(total)
      ? page * props.perPage < total
      : items.length >= props.perPage;
    return true;
  } catch (error) {
    if (generation !== requestGeneration) return false;
    loadError.value = true;
    failedPage.value = page;
    // 失败后暂停自动翻页，否则每次触底都会重打同一个坏请求
    hasMore.value = false;
    emit('error', error);
    return false;
  } finally {
    if (generation === requestGeneration) {
      if (isFirstPage) loadingFirst.value = false;
      else loadingMore.value = false;
    }
  }
}

function retryLoad() {
  const page = failedPage.value || 1;
  failedPage.value = 0;
  loadError.value = false;
  if (page === 1) {
    void loadFirstPage(true);
    return;
  }
  void loadPage(page, searchKeyword.value || undefined, requestGeneration);
}

/** ****************************** 下拉开关 ********************************/

async function onDropdownVisible(visible: boolean) {
  dropdownOpen.value = visible;
  if (visible && isAsync.value) {
    if (allItems.value.length === 0) {
      await loadFirstPage();
    }
  }
}

/** ****************************** 回显补全 ********************************/

watch(
  [activeValues, resolvedOptions],
  async ([values, localOptions]) => {
    const generation = ++backfillGeneration;
    if (values.length === 0) {
      selectedOpts.value = [];
      return;
    }
    appendSelectedOptions(
      localOptions
        .filter((item) =>
          values.some((value) => sameValue(value, resolveValue(item))),
        )
        .map(toOpt),
    );
    const fetcher = props.fetcher;
    if (!isAsync.value || !fetcher) return;
    pendingBackfill.value = true;
    try {
      const options = await loadMissingSelectedOptions({
        activeValues: values,
        selectedValues: selectedOpts.value.map((item) => item.value),
        loadRows: async (selectedValues) => {
          if (props.detailFetcher) return props.detailFetcher(selectedValues);
          const result = await fetcher({
            page: 1,
            per_page: Math.max(selectedValues.length, 1),
            selectedValues,
            ...(props.params ? { params: props.params } : {}),
          });
          return result.items ?? [];
        },
        resolveValue,
        toOption: toOpt,
      });
      // 期间清空或换过选择，迟到的补全结果不该把旧选项塞回去
      if (generation !== backfillGeneration) return;
      appendSelectedOptions(options);
    } catch (error) {
      if (generation !== backfillGeneration) return;
      loadError.value = true;
      emit('error', error);
    } finally {
      if (generation === backfillGeneration) pendingBackfill.value = false;
    }
  },
  { immediate: true },
);

/** ****************************** 对话框选 ********************************/

const dialogVisible = ref(false);

function openDialog() {
  if (props.disabled) return;
  dialogVisible.value = true;
}

function onDialogConfirm(rows: Record<string, any>[]) {
  appendSelectedOptions(rows.map(toOpt));
  const newVal: SelectVal = props.multiple
    ? rows.map((r) => resolveValue(r))
    : rows[0]
      ? resolveValue(rows[0])
      : null;
  emit('update:modelValue', newVal);
  emit('change', newVal, rows);
}

async function loadDialogPage(params: AsyncSelectFetchParams) {
  if (props.fetcher) {
    const result = await props.fetcher({
      ...params,
      params: { ...(props.params ?? {}), ...(params.params ?? {}) },
    });
    return { items: result.items ?? [], total: result.total };
  }
  const keyword = params.keyword?.trim().toLowerCase();
  const filtered = resolvedOptions.value.filter((item) => {
    if (!keyword) return true;
    return resolveLabel(item).toLowerCase().includes(keyword);
  });
  const start = (params.page - 1) * params.per_page;
  return {
    items: filtered.slice(start, start + params.per_page),
    total: filtered.length,
  };
}

/** ****************************** 计算属性 ********************************/

const computedPlaceholder = computed(
  () => props.placeholder || t('components.asyncSelect.placeholder'),
);
const computedDialogTitle = computed(
  () => props.dialogTitle || t('components.asyncSelect.dialogSelect'),
);
const showDialogSelect = computed(
  () => props.dialogSelect ?? props.columns.length > 0,
);
/** key 未补齐时退回裸值，不把 key 路径渲染到界面上 */
const unknownOptionLabel = computed(() => {
  const key = 'components.asyncSelect.unknownOption';
  const text = t(key);
  return text === key ? '' : text;
});
/** 候选项命中时 label 是内部对象，回退成裸值说明这条值还没被解析出来 */
function displayLabel(label: unknown) {
  if (label && typeof label === 'object') return resolveSelectedLabel(label);
  if (pendingBackfill.value) return t('components.asyncSelect.loading');
  return unknownOptionLabel.value || resolveSelectedLabel(label);
}

defineExpose({
  reload: () => loadFirstPage(true),
  retry: retryLoad,
  allItems,
});
</script>

<template>
  <div class="async-select" v-bind="rootAttrs">
    <ElSelectV2
      v-model="innerValue"
      class="async-select__select"
      :options="selectOptions"
      :loading="loadingFirst"
      :multiple="multiple"
      filterable
      clearable
      :remote="isAsync"
      remote-show-suffix
      :remote-method="
        isAsync
          ? (kw: string) => {
              if (searchKeyword !== kw) {
                searchKeyword = kw;
                loadedFirstPageKey = null;
              }
              loadFirstPage();
            }
          : undefined
      "
      :placeholder="computedPlaceholder"
      :disabled="disabled"
      v-bind="selectAttrs"
      :popper-class="popperClass"
      @visible-change="onDropdownVisible"
      @end-reached="loadNextPage"
    >
      <template #label="slotProps">
        <span class="async-select__value">
          <img
            v-if="slotProps?.label?.flag"
            class="async-select__flag"
            :src="slotProps.label.flag"
            alt=""
          />
          <span
            class="async-select__value-text"
            :class="{
              'is-unknown':
                !slotProps?.label || typeof slotProps.label !== 'object',
            }"
          >
            {{ displayLabel(slotProps?.label) }}
          </span>
        </span>
      </template>
      <template #default="slotProps">
        <div v-if="slotProps?.item" class="async-select__option">
          <p class="async-select__option-label">
            <img
              v-if="slotProps.item.label.flag"
              class="async-select__flag"
              :src="slotProps.item.label.flag"
              alt=""
            />
            <span class="async-select__option-text">
              {{ slotProps.item.label.label }}
            </span>
          </p>
          <p
            v-if="slotProps.item.label.subtitle"
            class="async-select__option-desc"
          >
            {{ slotProps.item.label.subtitle }}
          </p>
        </div>
      </template>
      <template v-if="loadingMore || loadError" #footer>
        <span v-if="loadingMore" class="async-select__loading-more">
          <ElIcon class="is-loading" :size="13">
            <Loading />
          </ElIcon>
          {{ t('components.asyncSelect.loading') }}
        </span>
        <span v-else class="async-select__load-failed">
          {{ t('components.asyncSelect.loadFailed') }}
          <ElButton link type="primary" @mousedown.prevent @click="retryLoad">
            {{ t('components.asyncSelect.retry') }}
          </ElButton>
        </span>
      </template>
    </ElSelectV2>

    <!-- 弹窗选择按钮 -->
    <button
      v-if="showDialogSelect"
      type="button"
      class="async-select__inner-trigger"
      :class="{ 'is-disabled': disabled }"
      :title="t('components.asyncSelect.dialogSelect')"
      @mousedown.prevent
      @click.stop="openDialog"
    >
      <ElIcon>
        <img :src="moreDotIcon" :alt="t('components.asyncSelect.more')" />
      </ElIcon>
    </button>

    <!-- 弹窗列表 -->
    <DialogList
      v-if="showDialogSelect"
      :visible="dialogVisible"
      :columns="columns"
      :model-value="modelValue"
      :multiple="multiple"
      :fetcher="(p: AsyncSelectFetchParams) => loadDialogPage(p)"
      :row-key="valueKey"
      :dialog-title="computedDialogTitle"
      :per-page="perPage"
      @update:visible="dialogVisible = $event"
      @confirm="onDialogConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.el-select) {
  // width: 260px !important;
}

.async-select {
  position: relative;
  display: block;
  // width: 260px;
  width: 100%;
}

.async-select__select {
  // width: 260px;
}

.async-select :deep(.el-select__caret) {
  color: #666;
}

.async-select :deep(.el-select__wrapper.is-focused .el-select__caret) {
  color: var(--el-color-primary);
}

:deep(.el-select__caret) {
  right: 10px;
}

.async-select__inner-trigger {
  position: absolute;
  top: 50%;
  right: 2px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  font-size: 14px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 4px;
  transform: translateY(-50%);
}

.async-select__inner-trigger:hover:not(.is-disabled) {
  color: var(--el-text-color-primary);
  background: var(--el-fill-color-light);
}

.async-select__inner-trigger.is-disabled {
  color: var(--el-text-color-placeholder);
  cursor: not-allowed;
}

.async-select__option {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  height: 100%;
  line-height: 1.3;
}

.async-select__option-label,
.async-select__option-desc {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.async-select__option-label {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-primary);
}

.async-select__option-text,
.async-select__value-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.async-select__value {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  max-width: 100%;
  overflow: hidden;
  vertical-align: middle;
}

.async-select__flag {
  flex-shrink: 0;
  width: 18px;
  height: 12px;
  object-fit: cover;
}

.async-select__option-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.async-select__loading-more,
.async-select__load-failed {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--color-text-secondary);
}

.async-select__value-text.is-unknown {
  color: var(--el-text-color-placeholder);
}

.async-select
  :deep(.el-select-dropdown__item.is-selected .async-select__option-label),
.async-select
  :deep(.el-select-dropdown__item.is-selected .async-select__option-desc),
.async-select
  :deep(.el-select-dropdown__item.selected .async-select__option-label),
.async-select
  :deep(.el-select-dropdown__item.selected .async-select__option-desc) {
  color: var(--el-color-primary);
}
</style>
