import type { CrudPageItem } from 'disguise-ui';

import { Document } from '@element-plus/icons-vue';

import {
  scenarioCategories,
  scenarioRegions,
  scenarioUsers,
  scenarioWarehouses,
} from '../../.vitepress/scenario/data';
import { ScenarioWordCountTool } from './scenario-widgets';

/** cascader 的选项由分类树换算而来：只保留 label / value / children。 */
function toCascaderOptions(
  nodes: Record<string, any>[],
): Record<string, any>[] {
  return nodes.map((node) => ({
    label: node.name,
    value: node.name,
    children: node.children ? toCascaderOptions(node.children) : undefined,
  }));
}

const categoryOptions = toCascaderOptions(scenarioCategories);
const regionOptions = scenarioRegions.map((region) => ({
  label: region.label,
  value: region.value,
  children: region.children?.map((country) => ({
    label: country.label,
    value: country.value,
    children: country.children,
  })),
}));

const featureOptions = [
  { label: '支持定制', value: 'custom' },
  { label: '含安装工具', value: 'tool' },
  { label: '可拆分销售', value: 'split' },
  { label: '危险品', value: 'danger' },
];

/**
 * 商品管理的字段元数据。
 *
 * 一份声明同时驱动三处：`table` 生成表格列、`form` 生成抽屉表单、`search` 生成搜索项。
 * 值为 `false` 表示该侧不出现；写成对象则是「在该侧出现并覆盖配置」。
 */
export const scenarioFields: CrudPageItem[] = [
  {
    prop: 'id',
    label: 'ID',
    type: 'number',
    form: false,
    search: false,
    table: { width: 70 },
  },
  {
    prop: 'code',
    label: '商品编码',
    type: 'text',
    required: true,
    // 校验规则直接沿用 ElFormItem 的 rules；validator 的第四个参数是整张表单的值。
    rules: [
      {
        pattern: /^[A-Z]{2}\d{2}-\d{4}$/,
        message: '格式为 SP17-0001',
        trigger: 'blur',
      },
      {
        validator: (_rule, value, callback, allValues) => {
          if (
            value &&
            allValues.type === 'kit' &&
            !allValues.features?.length
          ) {
            callback(new Error('套装商品需要至少勾选一个销售属性'));
            return;
          }
          callback();
        },
        trigger: 'blur',
      },
    ],
    search: true,
    table: { width: 140 },
  },
  {
    prop: 'name',
    label: '商品名称',
    type: 'text',
    required: true,
    // 多语言：值变为 { en: '', zh_cn: '' }，语言列表默认取 setupDisguise.translateLanguages。
    translateConfig: { layout: 'tabs' },
    search: true,
    table: { width: 260 },
  },
  {
    prop: 'brand',
    label: '品牌',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_brand',
    required: true,
    search: true,
    // 表格用字典单元格，标签颜色取字典项的 color / cssClass。
    table: { type: 'dict', width: 110 },
  },
  {
    prop: 'type',
    label: '品类',
    type: 'radio',
    optionSource: 'dict',
    dictCode: 'goods_type',
    required: true,
    search: { type: 'select' },
    table: { type: 'dict', width: 110 },
  },
  {
    prop: 'status',
    label: '上架状态',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_status',
    required: true,
    defaultValue: 'draft',
    search: true,
    table: { type: 'dict', width: 100 },
  },
  {
    prop: 'categoryName',
    label: '所属分类',
    type: 'text',
    form: false,
    search: false,
    table: { width: 190 },
  },
  {
    prop: 'categoryPath',
    label: '商品分类',
    type: 'cascader',
    options: categoryOptions,
    required: true,
    form: {
      props: {
        // 只允许选到末级，且开启搜索。
        checkStrictly: false,
        filterable: true,
        props: { emitPath: true },
      },
    },
    search: {
      props: { collapseTags: true, clearable: true },
    },
    table: false,
    tip: '表单里选择分类；表格展示的是后端返回的分类路径文本。',
  },
  {
    prop: 'price',
    label: '销售单价',
    type: 'number',
    required: true,
    rules: [
      { type: 'number', min: 0.01, message: '单价需大于 0', trigger: 'blur' },
    ],
    search: false,
    // 价格单元格：cellProps.oldPrice 指定划线价字段，unit 为币种符号。
    table: {
      type: 'price',
      width: 140,
      cellProps: { oldPrice: 'oldPrice', unit: '¥', toFixed: 2 },
    },
  },
  {
    prop: 'oldPrice',
    label: '划线价',
    type: 'number',
    search: false,
    table: false,
    // 函数形态的条件：读取当前模式与实时表单值。
    hidden: ({ values }) => !values.price,
    props: ({ values, updateValue }) => ({
      min: 0,
      placeholder: values.price ? `不低于 ${values.price}` : '请输入划线价',
      // 失焦时自动纠正：划线价不得低于销售单价。
      onBlur: () => {
        const price = Number(values.price ?? 0);
        const oldPrice = Number(values.oldPrice ?? 0);
        if (price && oldPrice && oldPrice < price) updateValue(price);
      },
    }),
  },
  {
    prop: 'currency',
    label: '币种',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'currency',
    search: false,
    table: false,
    span: 8,
  },
  {
    prop: 'stock',
    label: '库存',
    type: 'number',
    required: true,
    rules: [{ type: 'number', min: 0, max: 99999, message: '库存 0 ~ 99999' }],
    search: false,
    table: { width: 90 },
  },
  {
    prop: 'moq',
    label: '起订量',
    type: 'select',
    search: false,
    table: false,
    options: ({ values }) =>
      values.unit === 'set'
        ? [
            { label: '1 套', value: 1 },
            { label: '5 套', value: 5 },
          ]
        : [
            { label: '1 个', value: 1 },
            { label: '10 个', value: 10 },
            { label: '50 个', value: 50 },
          ],
    tip: 'options 写成函数时按当前表单值返回，切换单位即可看到选项变化。',
  },
  {
    prop: 'unit',
    label: '计量单位',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_unit',
    search: false,
    table: { type: 'dict', width: 90 },
  },
  {
    type: 'group',
    label: '单件重量',
    anchor: true,
    description: '重量与单位并排在同一个标签下，值仍然平铺在表单对象里。',
    children: [
      {
        prop: 'weightValue',
        label: '重量',
        type: 'number',
        required: true,
        props: { min: 0, precision: 3 },
      },
      {
        prop: 'weightUnit',
        label: '重量单位',
        type: 'select',
        optionSource: 'dict',
        dictCode: 'goods_unit',
        span: 8,
      },
    ],
  },
  {
    prop: 'features',
    label: '销售属性',
    type: 'checkbox',
    options: featureOptions,
    search: false,
    table: false,
  },
  {
    prop: 'attrs',
    label: '技术参数',
    type: 'text',
    form: false,
    search: false,
    // 列表展开单元格：对象数组按 labelKey 取文案，多行字符串按换行拆分。
    table: {
      type: 'listExpand',
      width: 200,
      cellProps: { labelKey: 'name', max: 2, unit: '项参数' },
    },
  },
  {
    prop: 'pictures',
    label: '商品图集',
    type: 'picture',
    search: false,
    form: {
      props: {
        maxCount: 5,
        width: 96,
        height: 96,
        accept: ['image/*'],
        crop: {
          enabled: true,
          aspectRatio: 1,
          aspectRatios: [
            { label: '1:1', value: 1 },
            { label: '4:3', value: 4 / 3 },
            { label: '自由', value: null },
          ],
          mimeType: 'image/webp',
          quality: 0.9,
        },
        dimensions: { minWidth: 200, minHeight: 200 },
      },
    },
    table: { type: 'picture', width: 150, maxPreviewCount: 3 },
  },
  {
    prop: 'cover',
    label: '主图',
    type: 'picture',
    search: false,
    table: false,
    form: {
      props: { maxCount: 1, width: 110, height: 110, addWatermark: true },
    },
  },
  {
    prop: 'files',
    label: '规格附件',
    type: 'file',
    search: false,
    form: {
      props: { maxCount: 4, maxSize: 20, accept: ['.pdf', '.xlsx', '.docx'] },
    },
    table: { type: 'file', width: 130, maxPreviewCount: 2 },
  },
  {
    prop: 'supplierId',
    label: '主供应商',
    type: 'async-select',
    search: false,
    table: false,
    // entityKey 走 registerEntity 注册的实体：下拉分页 + 弹窗选择 + 回显补拉。
    apiOptions: {
      entityKey: 'supplier',
      labelKey: 'name',
      valueKey: 'id',
      subtitleKey: 'level',
      // params 的函数形态可按当前表单值收窄候选集。
      params: ({ values }) => (values.region ? { region: values.region } : {}),
    },
    required: true,
  },
  {
    prop: 'auditor',
    label: '审核人',
    type: 'select',
    // 值存的是 userName：表单候选取自用户表，表格列仍走 userLookupFields 取头像。
    options: scenarioUsers.map((user) => ({
      label: user.name,
      value: user.userName,
    })),
    search: false,
    table: { type: 'avatar', width: 150 },
    form: { props: { multiple: false } },
  },
  {
    prop: 'createBy',
    label: '创建人',
    type: 'text',
    form: false,
    search: false,
    table: { type: 'avatar', width: 160 },
  },
  {
    prop: 'createTime',
    label: '创建时间',
    type: 'datetime',
    form: false,
    // 搜索区没有内置日期区间控件，用 type: 'slot' 接自定义区间选择。
    search: { type: 'slot' },
    table: { valueType: 'datetime', width: 170, sortable: true },
  },
  {
    prop: 'onlineDate',
    label: '上架日期',
    type: 'date',
    search: false,
    table: { valueType: 'date', width: 120 },
  },
  {
    prop: 'region',
    label: '销售区域',
    type: 'cascader',
    options: regionOptions,
    search: false,
    table: false,
    props: { props: { checkStrictly: true, emitPath: false } },
  },
  {
    prop: 'warehouse',
    label: '发货仓',
    type: 'select',
    options: scenarioWarehouses,
    search: false,
    table: false,
    hideOnCreate: true,
    tip: 'hideOnCreate：新增时不出现，编辑时可见。',
  },
  {
    prop: 'description',
    label: '商品详情',
    type: 'rich-text',
    span: 24,
    search: false,
    table: false,
    translateConfig: { layout: 'tabs' },
    // 富文本工具栏追加自定义工具：数组项要么给 onClick（渲染成按钮），要么给 component。
    props: {
      maxHeight: 320,
      richTextTools: [
        {
          key: 'insertSellingPoints',
          label: '插入卖点模板',
          icon: Document,
          order: 90,
          // context 同时带编辑器能力与表单上下文（formData / getFormData / mode）。
          onClick: ({ getFormData, updateValue, mode }) => {
            if (mode === 'view') return;
            const { name, description } = getFormData();
            const html =
              '<p>额定电流 50A，耐压 600V，工作温度 -55℃ 至 125℃。</p>';
            updateValue(
              `${description ?? ''}<p><strong>${name ?? ''}</strong></p>${html}`,
            );
          },
        },
        {
          key: 'wordCount',
          label: '字数统计',
          component: ScenarioWordCountTool,
          order: 95,
        },
      ],
    },
  },
  {
    prop: 'rating',
    label: '推荐指数',
    type: 'slot',
    search: false,
    table: false,
    span: 8,
  },
  {
    prop: 'agree',
    label: '上架声明',
    type: 'component',
    component: 'ScenarioAgreeCheckbox',
    required: true,
    rules: [
      {
        validator: (_rule, value, callback) =>
          callback(value ? undefined : new Error('上架前需要确认参数真实性')),
        trigger: 'change',
      },
    ],
    search: false,
    table: false,
    tip: 'component 字段使用注册名，值属性与更新事件由注册配置声明。',
  },
  {
    prop: 'remark',
    label: '内部备注',
    type: 'textarea',
    search: false,
    table: false,
    span: 24,
    // 查看态 SchemaForm 自动渲染为纯文本，copyable 让文本后面带一个复制按钮。
    copyable: true,
  },
  {
    prop: 'sort',
    label: '排序',
    type: 'number',
    form: false,
    search: false,
    table: false,
  },
];
