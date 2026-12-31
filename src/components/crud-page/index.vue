<script setup lang="ts">
import type { RequestResponse } from '@/runtime/request';

import type {
  SchemaFormItem,
  SchemaFormMode,
} from '../schema-form/schema-form.type';
import type {
  SearchFormItem,
  SearchFormValues,
} from '../search-form/index.type';
import type {
  TableEntityActionName,
  TableEntityActionPayload,
  TableEntityExpose,
  TableEntityRowSortPayload,
} from '../table-entity/index.type';
import type {
  CrudPageProps,
  CrudPageRecord,
  CrudPageSearchSlotProps,
  CrudPageToolbarAction,
} from './index.type';

import { computed, defineComponent, h, nextTick, ref, useSlots } from 'vue';

import { useAccess } from '@/runtime/access';
import { downloadFileFromBlob } from '@/runtime/utils';

import { withGlobalLoading } from '@/composables/use-global-loading';

import { ElButton, ElMessage, ElMessageBox } from 'element-plus';

import { requestClient } from '@/runtime/request';
import { $t as t } from '@/runtime/i18n';

import {
  resolveFormField,
  resolveSearchField,
  resolveViewField,
} from './field-schema';
import { buildAuthHeaders, buildExportPayload } from './export.utils';

import BaseCard from '../card/index.vue';
import { useDrawerFormPage } from '../drawer-form-page';
import SearchForm from '../search-form/index.vue';
import { normalizeSearchQuery } from '../search-form/normalize';
import TableEntity from '../table-entity/index.vue';

const props = withDefaults(defineProps<CrudPageProps>(), {
  fields: () => [],
  data: () => [],
  rowKey: 'id',
  actions: undefined,
  pushToolbarActions: () => [],
  createTitle: undefined,
  editTitle: undefined,
  viewTitle: undefined,
  addButtonText: undefined,
  showImport: true,
  showExport: true,
  importUrl: undefined,
  exportUrl: undefined,
  defaultValues: () => ({}),
  confirmDelete: true,
  deleteConfirmText: undefined,
  tableProps: () => ({}),
  searchFormProps: () => ({}),
  drawerProps: () => ({}),
  onCreate: undefined,
  onUpdate: undefined,
  onDelete: undefined,
  onBatchDelete: undefined,
  // onExport: undefined,
  exportConfig: undefined,
  resolveFormValues: undefined,
});

const emit = defineEmits<{
  action: [payload: TableEntityActionPayload];
  rowSort: [payload: TableEntityRowSortPayload];
  toolbarAction: [action: string];
}>();

defineSlots<{
  search: (props: CrudPageSearchSlotProps) => any;
  buttons: (props: { selectedRows: CrudPageRecord[] }) => any;
  [name: string]: any;
}>();
const slots = useSlots();
const tableRef = ref<TableEntityExpose>();
const currentMode = ref<SchemaFormMode>('create');
const currentRow = ref<CrudPageRecord>({});
const formOpenToken = ref(0);
const selectedRows = ref<CrudPageRecord[]>([]);
const searchValues = ref<SearchFormValues>({});
const tableQuery = ref<SearchFormValues>({});
const exporting = ref(false);

const formFields = computed(() =>
  props.fields
    .map(resolveFormField)
    .filter((field): field is SchemaFormItem => !!field),
);

/** 查看态看整行，比编辑表单多出列表里的只读列 */
const viewFields = computed(() =>
  props.fields
    .map(resolveViewField)
    .filter((field): field is SchemaFormItem => !!field),
);

const searchFields = computed<SearchFormItem[]>(() => {
  const configuredSchema = props.searchFormProps?.schema;
  if (configuredSchema?.length) return configuredSchema;
  return props.fields
    .filter((field) => field.search)
    .map((field) => resolveSearchField(field))
    .filter((field): field is SearchFormItem => !!field);
});

const showSearchForm = computed(() => searchFields.value.length > 0);

const tableColumns = computed(() =>
  props.fields
    .filter((field) => field.table !== false)
    .filter((field) => field.type !== 'group')
    // 明细行是行数组，默认不占列表列；显式写了 table 配置才渲染
    .filter((field) => field.type !== 'array' || field.table !== undefined)
    .map((field) => {
      const tableConfig = typeof field.table === 'object' ? field.table : {};
      const cellType =
        tableConfig.type ??
        (field.type === 'picture' || field.type === 'file'
          ? field.type
          : undefined);
      const valueType =
        tableConfig.valueType ??
        (field.type === 'date' || field.type === 'datetime'
          ? field.type
          : undefined);
      return {
        ...tableConfig,
        ...(cellType ? { type: cellType } : {}),
        ...(valueType ? { valueType } : {}),
        dataIndex: tableConfig.dataIndex ?? field.prop,
        key: tableConfig.key ?? field.prop,
        title: tableConfig.title ?? field.label,
      };
    }),
);

const tableSlotNames = computed(() =>
  Object.keys(slots).filter(
    (name) => name.endsWith('Col') || name === 'actionsCol',
  ),
);

const formSlotNames = computed(() =>
  Object.keys(slots).filter(
    (name) =>
      !name.endsWith('Col') &&
      ![
        'actionsCol',
        'buttons',
        'default',
        'footer',
        'header',
        'prepend',
        'search',
      ].includes(name),
  ),
);

const resolvedActions = computed<TableEntityActionName[]>(() => {
  if (props.actions) return props.actions;
  const actions: TableEntityActionName[] = [];
  if (props.onUpdate) actions.push('edit');
  if (props.onDelete) actions.push('delete');
  return actions;
});
const showActions = computed(
  () => props.tableProps?.showActions ?? resolvedActions.value.length > 0,
);
const resolvedPermissionCode = computed(
  () => props.permissionCode ?? props.tableProps?.permissionCode ?? '',
);
const resolvedTableProps = computed(() => {
  const tableProps = props.tableProps ?? {};
  const importDialog = tableProps.importDialog;

  if (!props.importUrl && !importDialog) {
    return tableProps;
  }

  return {
    ...tableProps,
    importDialog: {
      ...importDialog,
      ...(typeof props.importUrl === 'string'
        ? { api: props.importUrl }
        : (props.importUrl ?? {})),
    },
  };
});

const resolvedSearchFormProps = computed(() => {
  const { schema, ...searchFormProps } = props.searchFormProps ?? {};
  return searchFormProps;
});

const { hasAccessByCodes } = useAccess();

/**
 * 按钮权限在库内算，不依赖宿主注册 `v-access` 指令。未配置 permissionCode
 * 时保持放行，与 table-entity 行内按钮的规则一致。
 */
function hasButtonAccess(suffix: string) {
  const code = resolvedPermissionCode.value;
  return !code || hasAccessByCodes([`${code}:${suffix}`]);
}

const canAdd = computed(() => hasButtonAccess('add'));
const canRemove = computed(() => hasButtonAccess('remove'));
const canImport = computed(() => hasButtonAccess('import'));
const canExport = computed(() => hasButtonAccess('export'));

async function reloadWithSearchValues(values: SearchFormValues) {
  tableQuery.value = normalizeSearchQuery(values);
  await nextTick();
  // 查询条件变了就回第 1 页，否则停在第 N 页刷新常常是一片空白
  await reload(1);
}

function handleSearch(values: SearchFormValues) {
  void reloadWithSearchValues(values);
}

/** SearchForm 抛回的是复位后的默认条件，丢掉它会让界面有值、请求无值 */
function handleSearchReset(values: SearchFormValues) {
  void reloadWithSearchValues(values);
}

function handleCustomSearch(values = searchValues.value) {
  searchValues.value = { ...values };
  handleSearch(searchValues.value);
}

function handleCustomSearchReset(values: SearchFormValues = {}) {
  searchValues.value = { ...values };
  void reloadWithSearchValues(searchValues.value);
}

const [Drawer, drawerApi] = useDrawerFormPage({
  ...props.drawerProps,
  schema: formFields.value,
  schemaFormProps: {
    groupGap: 12,
    ...props.drawerProps?.schemaFormProps,
  },
  onSubmit: async (values) => {
    const isCreate = currentMode.value === 'create';
    const handler = isCreate ? props.onCreate : props.onUpdate;
    if (!handler) {
      ElMessage.warning(t('components.crudPage.submitHandlerMissing'));
      return false;
    }

    drawerApi.setState({ submitting: true });
    try {
      const updateValues = isCreate
        ? values
        : getUpdateValues(values, currentRow.value);
      const result = isCreate
        ? await props.onCreate?.(values)
        : await props.onUpdate?.(updateValues, currentRow.value);
      if (result === false) return false;

      ElMessage.success(
        currentMode.value === 'create'
          ? t('components.crudPage.createSuccess')
          : t('components.crudPage.updateSuccess'),
      );
      await reload();
      return true;
    } catch {
      ElMessage.error(
        currentMode.value === 'create'
          ? t('components.crudPage.createFailed')
          : t('components.crudPage.updateFailed'),
      );
      return false;
    } finally {
      drawerApi.setState({ submitting: false });
    }
  },
});

function getTitle(mode: SchemaFormMode) {
  if (mode === 'create') {
    return props.createTitle ?? t('components.crudPage.createTitle');
  }
  if (mode === 'edit') {
    return props.editTitle ?? t('components.crudPage.editTitle');
  }
  return props.viewTitle ?? t('components.crudPage.viewTitle');
}

/** 表单侧真正认识的字段，分组要摊到子项 */
const formFieldProps = computed(
  () =>
    new Set(
      formFields.value.flatMap((field) =>
        field.type === 'group'
          ? field.children.map((child) => child.prop)
          : [field.prop],
      ),
    ),
);

function getRowValues(mode: SchemaFormMode, row?: CrudPageRecord) {
  if (mode !== 'create') return { ...(row ?? {}) };

  // 复制入口带进来的行只保留表单字段，行元数据不该被新增接口收走
  const values: CrudPageRecord = { ...props.defaultValues };
  for (const [key, value] of Object.entries(row ?? {})) {
    if (formFieldProps.value.has(key)) values[key] = value;
  }
  delete values[props.rowKey];
  return values;
}

function getUpdateValues(values: CrudPageRecord, row: CrudPageRecord) {
  return {
    ...row,
    ...values,
  };
}

async function openForm(mode: SchemaFormMode, row?: CrudPageRecord) {
  currentMode.value = mode;
  currentRow.value = { ...(row ?? {}) };
  const token = ++formOpenToken.value;
  const shouldResolve = mode !== 'create' && !!props.resolveFormValues;

  drawerApi.open({
    ...props.drawerProps,
    loading: shouldResolve,
    mode,
    schema: mode === 'view' ? viewFields.value : formFields.value,
    schemaFormProps: {
      groupGap: 12,
      ...props.drawerProps?.schemaFormProps,
    },
    title: getTitle(mode),
    values: getRowValues(mode, row),
  });

  if (!shouldResolve) return;

  try {
    const values = await props.resolveFormValues?.(mode, row);
    if (token === formOpenToken.value && values) {
      // 宿主通常只回传表单字段，行上已有的只读列（单号、时间）要留着才填得满详情
      const merged = getUpdateValues(values, currentRow.value);
      currentRow.value = merged;
      drawerApi.setValues(merged);
    }
  } catch {
    if (token === formOpenToken.value) {
      ElMessage.error(t('components.crudPage.loadDetailFailed'));
      drawerApi.close();
    }
  } finally {
    if (token === formOpenToken.value) {
      drawerApi.setState({ loading: false });
    }
  }
}

async function openCreate() {
  await openForm('create');
}

function resolveDeleteConfirmText(row: CrudPageRecord) {
  const text = props.deleteConfirmText;
  if (typeof text === 'function') return text(row);
  return text ?? t('components.crudPage.deleteConfirmText');
}

async function remove(row: CrudPageRecord) {
  if (!props.onDelete) {
    ElMessage.warning(t('components.crudPage.deleteHandlerMissing'));
    return;
  }

  if (props.confirmDelete) {
    try {
      await ElMessageBox.confirm(resolveDeleteConfirmText(row), {
        type: 'warning',
      });
    } catch {
      return;
    }
  }

  try {
    const result = await props.onDelete(row);
    if (result === false) return;
    ElMessage.success(t('components.crudPage.deleteSuccess'));
    await reload();
  } catch {
    ElMessage.error(t('components.crudPage.deleteFailed'));
  }
}

async function removeSelected() {
  const rows = [...selectedRows.value];
  if (rows.length === 0) return;

  if (!props.onDelete && !props.onBatchDelete) {
    ElMessage.warning(t('components.crudPage.batchDeleteHandlerMissing'));
    return;
  }

  try {
    await ElMessageBox.confirm(
      t('components.crudPage.batchDeleteConfirm', { count: rows.length }),
      { type: 'warning' },
    );
  } catch {
    return;
  }

  try {
    if (props.onBatchDelete) {
      const result = await props.onBatchDelete(rows);
      if (result === false) return;
    } else {
      for (const row of rows) {
        const result = await props.onDelete?.(row);
        if (result === false) return;
      }
    }
    ElMessage.success(t('components.crudPage.deleteSuccess'));
    tableRef.value?.clearSelection();
    await reload();
  } catch {
    ElMessage.error(t('components.crudPage.deleteFailed'));
  }
}

function openImport() {
  if (!tableRef.value?.openImport()) {
    ElMessage.warning(t('components.crudPage.importNotConfigured'));
  }
}

async function handleExport() {
  const config = props.exportConfig;
  // onExport 只负责拼参数，地址仍可来自 README 承诺的 exportUrl
  const url = config?.url ?? props.exportUrl;
  if (!url || exporting.value) return;

  exporting.value = true;
  try {
    await withGlobalLoading(
      async () => {
        const payload = buildExportPayload({
          config,
          query: { ...tableQuery.value },
          rows: selectedRows.value,
          rowKey: props.rowKey,
        });
        const response = await requestClient.download<RequestResponse<Blob>>(
          normalizeRequestUrl(url),
          {
            data: payload,
            headers: buildAuthHeaders(),
            ...(config?.method ? { method: config.method } : {}),
            responseReturn: 'raw',
          },
        );
        const contentDisposition = getResponseHeader(
          response.headers,
          'content-disposition',
        );

        downloadFileFromBlob({
          fileName: resolveDownloadFileName(
            contentDisposition,
            config?.name || 'export.xlsx',
          ),
          source: response.data,
        });
      },
      { text: t('components.crudPage.exporting') },
    );
  } catch {
    ElMessage.error(t('components.crudPage.exportFailed'));
  } finally {
    exporting.value = false;
  }
}

// requestClient 已配置了 /api 前缀时，兼容调用方传入 /api/xxx。
function normalizeRequestUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;

  const baseURL = requestClient.getBaseUrl() || '';
  const basePath = /^https?:\/\//i.test(baseURL)
    ? new URL(baseURL).pathname
    : (baseURL.split(/[?#]/, 1)[0] ?? '');
  const normalizedBasePath = basePath.replace(/\/+$/, '');

  if (
    normalizedBasePath &&
    normalizedBasePath !== '/' &&
    (url === normalizedBasePath || url.startsWith(`${normalizedBasePath}/`))
  ) {
    return url.slice(normalizedBasePath.length) || '/';
  }

  return url;
}

function getResponseHeader(
  headers: RequestResponse<Blob>['headers'],
  name: string,
): string | undefined {
  if (typeof headers.get === 'function') {
    const headerValue = headers.get(name);
    return typeof headerValue === 'string' ? headerValue : undefined;
  }

  const headerValue = headers[name];
  return typeof headerValue === 'string' ? headerValue : undefined;
}

function resolveDownloadFileName(
  contentDisposition: string | undefined,
  fallback: string,
): string {
  const encodedFileName = contentDisposition?.match(
    /filename\*=UTF-8''([^;]+)/i,
  )?.[1];
  if (encodedFileName) {
    return decodeURIComponent(encodedFileName.replace(/^["']|["']$/g, ''));
  }

  return contentDisposition?.match(/filename="?([^";]+)"?/i)?.[1] || fallback;
}

function renderToolbarAction(action: CrudPageToolbarAction) {
  if (action.component) {
    if (typeof action.component === 'function') {
      return (action.component as () => ReturnType<typeof h>)();
    }
    return h(action.component);
  }

  if (!action.name || !action.label) return null;

  return h(
    ElButton,
    {
      type: action.type ?? 'primary',
      onClick: () => emit('toolbarAction', action.name!),
    },
    () => action.label,
  );
}

const toolbarActionNodes = computed(() =>
  (props.pushToolbarActions ?? [])
    .map(renderToolbarAction)
    .filter((node): node is NonNullable<typeof node> => node !== null),
);

const ToolbarActions = defineComponent({
  name: 'CrudPageToolbarActions',
  setup() {
    return () => toolbarActionNodes.value;
  },
});

function handleAction({ action, row }: TableEntityActionPayload) {
  emit('action', { action, row });
  if (action === 'create') {
    openCreate();
    return;
  }
  if (action === 'view') {
    void openForm('view', row);
    return;
  }
  if (action === 'edit') {
    void openForm('edit', row);
    return;
  }
  if (action === 'copy') {
    void openForm('create', row);
    return;
  }
  if (action === 'delete') {
    remove(row);
  }
}

async function reload(page?: number) {
  await tableRef.value?.reload(page);
}

defineExpose({
  clearSelection: () => tableRef.value?.clearSelection(),
  close: drawerApi.close,
  getSelectedRows: () => tableRef.value?.getSelectedRows() ?? [],
  getSearchValues: () => ({ ...tableQuery.value }),
  /**
   * @deprecated 直接 open() 会绕过 currentMode、currentRow 的同步，提交时仍带着
   * 上一行的上下文。请改用 openCreate、openEdit、openView、openCopy。
   */
  drawerApi,
  openCreate,
  openCopy: (row: CrudPageRecord) => openForm('create', row),
  openEdit: (row: CrudPageRecord) => openForm('edit', row),
  openView: (row: CrudPageRecord) => openForm('view', row),
  reload,
});
</script>

<template>
  <BaseCard>
    <slot name="prepend"></slot>
    <slot
      v-if="$slots.search"
      name="search"
      :values="searchValues"
      :search="handleCustomSearch"
      :reset="handleCustomSearchReset"
    ></slot>
    <SearchForm
      v-else-if="showSearchForm"
      v-model="searchValues"
      class="crud-page__search"
      v-bind="resolvedSearchFormProps"
      :schema="searchFields"
      @search="handleSearch"
      @reset="handleSearchReset"
    >
      <template
        v-for="slotName in formSlotNames"
        :key="slotName"
        #[slotName]="slotProps"
      >
        <slot :name="slotName" v-bind="slotProps"></slot>
      </template>
    </SearchForm>
    <TableEntity
      ref="tableRef"
      v-bind="resolvedTableProps"
      :row-key="props.rowKey"
      :columns="tableColumns"
      :data="props.data"
      :query="tableQuery"
      :actions="resolvedActions"
      :show-actions="showActions"
      :permission-code="resolvedPermissionCode"
      @selection-change="selectedRows = $event"
      @handle-action="handleAction"
      @row-sort="emit('rowSort', $event)"
    >
      <template #buttons>
        <slot name="buttons" :selected-rows="selectedRows">
          <ElButton
            v-if="props.onCreate && canAdd"
            type="primary"
            @click="openCreate"
          >
            {{ props.addButtonText ?? t('components.crudPage.addButtonText') }}
          </ElButton>

          <ElButton
            v-if="(props.onDelete || props.onBatchDelete) && canRemove"
            type="danger"
            :disabled="selectedRows.length === 0"
            @click="removeSelected"
          >
            {{ t('components.tableEntity.batchDelete') }}
          </ElButton>
          <ElButton v-if="props.showImport && canImport" @click="openImport">
            {{ t('components.tableEntity.import') }}
          </ElButton>
          <ElButton
            v-if="
              props.showExport &&
              (props.exportConfig || props.exportUrl) &&
              canExport
            "
            :loading="exporting"
            @click="handleExport"
          >
            {{ t('components.tableEntity.export') }}
          </ElButton>
          <ToolbarActions />
        </slot>
      </template>

      <template
        v-for="slotName in tableSlotNames"
        :key="slotName"
        #[slotName]="slotProps"
      >
        <slot :name="slotName" v-bind="slotProps"></slot>
      </template>
    </TableEntity>
  </BaseCard>

  <Drawer>
    <template
      v-for="slotName in formSlotNames"
      :key="slotName"
      #[slotName]="slotProps"
    >
      <slot :name="slotName" v-bind="slotProps"></slot>
    </template>
    <template v-if="$slots.default">
      <slot name="default"></slot>
    </template>
    <template v-if="$slots.header" #header="slotProps">
      <slot name="header" v-bind="slotProps"></slot>
    </template>
    <template v-if="$slots.footer" #footer="slotProps">
      <slot name="footer" v-bind="slotProps"></slot>
    </template>
  </Drawer>
</template>

<style scoped>
.crud-page__search {
  margin-bottom: 16px;
}
</style>
