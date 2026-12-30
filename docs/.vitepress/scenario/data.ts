/**
 * 完整业务场景（商品管理）使用的数据与取数函数。
 *
 * 与 docs/.vitepress/mock.ts 相互独立：那份只服务已有示例，这份额外覆盖
 * 服务端分页 / 排序 / 搜索、级联与树形、用户目录与在线状态、可控上传进度与
 * 失败重试、导入解析与提交、模板下载与导出下载。
 */

/* ------------------------------ 图片与占位资源 ------------------------------ */

/** 内联 SVG 头像：无外链依赖，日夜主题下都稳定。 */
function svgAvatar(text: string, bg: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="16" fill="${bg}"/><text x="48" y="48" dy="0.36em" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="38">${text}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** 内联 SVG 色块图，用于「加载失败 / 空态」以外的正常图片。 */
function svgPhoto(label: string, from: string, to: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/><text x="32" y="352" fill="#ffffff" font-family="sans-serif" font-size="30">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** 站内产品示意图（docs/public/scenario），不依赖外部 CDN，离线也能渲染。 */
const ASSET = '/scenario';
export const SCENARIO_PHOTO_A = `${ASSET}/01-overview.svg`;
export const SCENARIO_PHOTO_B = `${ASSET}/02-coupling.svg`;
export const SCENARIO_PHOTO_C = `${ASSET}/04-formats.svg`;
export const SCENARIO_PHOTO_D = `${ASSET}/12-checklist.svg`;
const [PHOTO_A, PHOTO_B, PHOTO_C, PHOTO_D] = [
  SCENARIO_PHOTO_A,
  SCENARIO_PHOTO_B,
  SCENARIO_PHOTO_C,
  SCENARIO_PHOTO_D,
];

/** 必然 404 的地址，用于演示图片加载失败占位。 */
export const SCENARIO_BROKEN_IMAGE = `${ASSET}/__disguise_ui_missing__.svg`;

/** 附件用文档；docs/public/test.pdf 是站内真实文件。 */
const PDF_URL = '/test.pdf';

/* --------------------------------- 字典数据 --------------------------------- */

/** 合并了原有 mock 字典，重复注入时不会让其它页面的字典失效。 */
export const scenarioDictData = {
  sys_status: [
    { code: '1', name: '启用', color: 'success', status: 1 },
    { code: '0', name: '停用', color: 'danger', status: 1 },
  ],
  sys_user_sex: [
    { code: '1', name: '男', color: 'primary', status: 1 },
    { code: '2', name: '女', color: 'danger', status: 1 },
  ],
  sys_job: [
    { code: 'dev', name: '研发', color: 'primary', status: 1 },
    { code: 'design', name: '设计', color: 'warning', status: 1 },
    { code: 'ops', name: '运维', color: 'success', status: 1 },
  ],
  goods_status: [
    { code: 'on', name: '已上架', color: 'success', status: 1 },
    { code: 'off', name: '已下架', color: 'info', status: 1 },
    { code: 'draft', name: '草稿', color: 'warning', status: 1 },
    { code: 'pre', name: '预售', color: 'primary', status: 1 },
  ],
  goods_type: [
    { code: 'conn', name: '连接器', color: 'primary', status: 1 },
    { code: 'cable', name: '线缆组件', color: 'success', status: 1 },
    { code: 'acc', name: '配件', color: 'warning', status: 1 },
    { code: 'kit', name: '套装', color: 'danger', status: 1 },
  ],
  goods_brand: [
    { code: 'SP', name: 'SP 系列', cssClass: '#2f6fed', status: 1 },
    { code: 'KN', name: 'KN 系列', cssClass: '#12b76a', status: 1 },
    { code: 'EP', name: 'EP 系列', cssClass: '#f79009', status: 1 },
  ],
  goods_unit: [
    { code: 'piece', name: '个', color: 'info', status: 1 },
    { code: 'pack', name: '包', color: 'info', status: 1 },
    { code: 'set', name: '套', color: 'info', status: 1 },
  ],
  currency: [
    { code: 'USD', name: '美元', color: 'success', status: 1 },
    { code: 'EUR', name: '欧元', color: 'primary', status: 1 },
    { code: 'CNY', name: '人民币', color: 'warning', status: 1 },
  ],
};

/* ------------------------------- 用户目录 ------------------------------- */

export const scenarioUsers = [
  {
    userId: 1,
    userName: 'chenchen',
    name: '陈晨',
    avatar: svgAvatar('陈', '#2f6fed'),
    subtitle: '产品中心 / 商品运营',
    deptName: '产品中心',
    gender: 'female',
    age: 32,
    workYears: 8,
    jobLevel: 'P6',
    email: 'chenchen@example.com',
    phone: '13800000001',
  },
  {
    userId: 2,
    userName: 'linzhou',
    name: '林舟',
    avatar: svgAvatar('林', '#12b76a'),
    subtitle: '研发部 / 前端',
    deptName: '研发部',
    gender: 'male',
    age: 29,
    workYears: 5,
    jobLevel: 'P5',
    email: 'linzhou@example.com',
    phone: '13800000002',
  },
  {
    userId: 3,
    userName: 'suwan',
    name: '苏晚',
    avatar: svgAvatar('苏', '#f79009'),
    subtitle: '设计部 / 视觉',
    deptName: '设计部',
    gender: 'female',
    age: 27,
    workYears: 4,
    jobLevel: 'P4',
    email: 'suwan@example.com',
    phone: '13800000003',
  },
  {
    userId: 4,
    userName: 'zhouqi',
    name: '周启',
    avatar: svgAvatar('周', '#7a5af8'),
    subtitle: '运营部 / 类目负责人',
    deptName: '运营部',
    gender: 'male',
    age: 35,
    workYears: 11,
    jobLevel: 'P7',
    email: 'zhouqi@example.com',
    phone: '13800000004',
  },
  {
    userId: 5,
    userName: 'hanning',
    name: '韩宁',
    avatar: svgAvatar('韩', '#06aed4'),
    subtitle: '财务部',
    deptName: '财务部',
    gender: 'female',
    age: 31,
    workYears: 7,
    jobLevel: 'P5',
    email: 'hanning@example.com',
    phone: '13800000005',
  },
  {
    userId: 6,
    userName: 'gaoyu',
    name: '高宇',
    avatar: svgAvatar('高', '#ef4444'),
    subtitle: '研发部 / 后端',
    deptName: '研发部',
    gender: 'male',
    age: 33,
    workYears: 9,
    jobLevel: 'P6',
    email: 'gaoyu@example.com',
    phone: '13800000006',
  },
];

/** 表格里 createBy / updateBy 这类业务列 → 用户数据的匹配字段。 */
export const scenarioUserLookupFields = {
  createBy: 'userName',
  updateBy: 'userName',
  auditor: 'userName',
} as const;

/* ------------------------------- 分类与级联 ------------------------------- */

/** 树形表格数据：`children` 子节点、同级可拖动排序。 */
export const scenarioCategories = [
  {
    id: 100,
    name: '圆形连接器',
    code: 'CAT-ROUND',
    status: 'on',
    sort: 1,
    children: [
      { id: 101, name: 'SP17 系列', code: 'CAT-SP17', status: 'on', sort: 1 },
      { id: 102, name: 'SP21 系列', code: 'CAT-SP21', status: 'on', sort: 2 },
      {
        id: 103,
        name: '面板安装座',
        code: 'CAT-PANEL',
        status: 'draft',
        sort: 3,
      },
    ],
  },
  {
    id: 200,
    name: '线缆组件',
    code: 'CAT-CABLE',
    status: 'on',
    sort: 2,
    children: [
      { id: 201, name: '成型线缆', code: 'CAT-MOULDED', status: 'on', sort: 1 },
      { id: 202, name: '散件线材', code: 'CAT-BULK', status: 'off', sort: 2 },
    ],
  },
  {
    id: 300,
    name: '附件',
    code: 'CAT-ACC',
    status: 'on',
    sort: 3,
    children: [
      { id: 301, name: '保护帽', code: 'CAT-CAP', status: 'on', sort: 1 },
      { id: 302, name: '装配工具', code: 'CAT-TOOL', status: 'pre', sort: 2 },
    ],
  },
  { id: 400, name: '待归类', code: 'CAT-UNCAT', status: 'draft', sort: 4 },
];

/** cascader 三级区域数据。 */
export const scenarioRegions = [
  {
    value: 'na',
    label: '北美',
    children: [
      {
        value: 'us',
        label: '美国',
        children: [
          { value: 'us-la', label: '洛杉矶' },
          { value: 'us-ny', label: '纽约' },
        ],
      },
      {
        value: 'ca',
        label: '加拿大',
        children: [{ value: 'ca-to', label: '多伦多' }],
      },
    ],
  },
  {
    value: 'eu',
    label: '欧洲',
    children: [
      {
        value: 'de',
        label: '德国',
        children: [
          { value: 'de-ber', label: '柏林' },
          { value: 'de-mun', label: '慕尼黑' },
        ],
      },
      {
        value: 'fr',
        label: '法国',
        children: [{ value: 'fr-par', label: '巴黎' }],
      },
    ],
  },
  {
    value: 'as',
    label: '亚洲',
    children: [
      {
        value: 'cn',
        label: '中国',
        children: [
          { value: 'cn-sz', label: '深圳' },
          { value: 'cn-hz', label: '杭州' },
        ],
      },
      {
        value: 'jp',
        label: '日本',
        children: [{ value: 'jp-tyo', label: '东京' }],
      },
    ],
  },
];

/** 静态 options 场景（select / radio / checkbox 复用）。 */
export const scenarioWarehouses = [
  { label: '美西仓 WH-US', value: 'wh-us' },
  { label: '欧洲仓 WH-DE', value: 'wh-de' },
  { label: '华南仓 WH-CN', value: 'wh-cn' },
];

/* --------------------------------- 商品数据 --------------------------------- */

const NAMES = [
  'SP17 圆形连接器 2 芯 公头 焊接式',
  'SP17 圆形连接器 3 芯 母头 面板安装',
  'SP17 防水对接套装 IP68',
  'SP21 大电流 4 芯 线缆连接器',
  'KN 系列螺纹耦合件 尼龙',
  'KN 系列密封套件 50 只装',
  'EP 成型线缆 1.5m 双端',
  'EP 散件线材 100m 卷',
  '连接器保护帽 螺纹式',
  '压接工具 棘轮式',
  'SP17 后螺母面板座 4 芯',
  'SP17 前螺母面板座 5 芯',
  'SP21 穿墙隔板座 6 芯',
  'KN 高温密封脂 20g',
  'EP 线缆标识套环 200 只',
  'SP17 镀金端子 100 只',
  'SP17 银合金端子 100 只',
  'SP21 电缆夹 20 只',
  'KN 快插接头 8mm',
  'KN 快插接头 12mm',
  'EP 屏蔽端子 50 只',
  'SP17 装配润滑剂 100ml',
  'SP21 高低温测试样件',
  'KN 系列选型手册样张',
  'EP 定制线束 样品',
  '连接器通用清洁布 50 片',
];

const TYPES = [
  'conn',
  'conn',
  'kit',
  'conn',
  'acc',
  'acc',
  'cable',
  'cable',
  'acc',
];
const BRANDS = ['SP', 'SP', 'SP', 'SP', 'KN', 'KN', 'EP', 'EP'];
const STATUSES = ['on', 'on', 'off', 'draft', 'pre'];
const UNITS = ['piece', 'pack', 'set'];
const CATS: Array<[number, string[]]> = [
  [101, ['圆形连接器', 'SP17 系列']],
  [102, ['圆形连接器', 'SP21 系列']],
  [103, ['圆形连接器', '面板安装座']],
  [201, ['线缆组件', '成型线缆']],
  [202, ['线缆组件', '散件线材']],
  [301, ['附件', '保护帽']],
  [302, ['附件', '装配工具']],
  [400, ['待归类']],
];

function productFiles(index: number) {
  if (index % 5 === 4) return [];
  if (index % 5 === 3) {
    return [
      {
        fileUrl: PDF_URL,
        fileOriginName: `SP17-规格书-${index + 1}.pdf`,
        fileSuffix: 'pdf',
        fileSizeInfo: 388_000 + index * 1000,
      },
      {
        fileUrl: PDF_URL,
        fileOriginName: `选型清单-${index + 1}.xlsx`,
        fileSuffix: 'xlsx',
        fileSizeInfo: 96_512,
      },
    ];
  }
  if (index % 5 === 2) {
    // 兼容旧接口：只有 url / name / size 的形态
    return [
      {
        url: PDF_URL,
        name: `装配说明-${index + 1}.pdf`,
        size: 128_000,
        type: 'pdf',
      },
    ];
  }
  return PDF_URL;
}

function productPictures(index: number) {
  if (index % 7 === 6) return '';
  if (index % 7 === 5) return [PHOTO_A, SCENARIO_BROKEN_IMAGE];
  if (index % 7 === 4) return `${PHOTO_B},${PHOTO_C},${PHOTO_D}`;
  if (index % 7 === 3) {
    return [
      { fileUrl: PHOTO_A, name: 'overview.svg' },
      { fileUrl: PHOTO_B, name: 'coupling.svg' },
    ];
  }
  return index % 2 ? [PHOTO_A, PHOTO_B, PHOTO_C] : PHOTO_A;
}

function productAttrs(index: number) {
  if (index % 4 === 3) {
    // 对象数组：按 labelKey 取名称
    return [
      { name: 'IP68 防护', code: 'IP68' },
      { name: '-55℃~125℃', code: 'TEMP' },
      { name: '镀金触点', code: 'AU' },
      { name: '螺纹耦合', code: 'THR' },
      { name: '可锁存', code: 'LOCK' },
    ];
  }
  if (index % 4 === 2) {
    // 多行字符串：按换行拆分
    return '50A 额定电流\n600V 耐压\n1000 次插拔';
  }
  if (index % 4 === 1) return ['2 芯', '焊接端接', '面板安装'];
  return [];
}

export const scenarioProducts: Record<string, any>[] = NAMES.map(
  (name, index) => ({
    id: index + 1,
    code: `SP17-${String(index + 1).padStart(4, '0')}`,
    name,
    brand: BRANDS[index % BRANDS.length],
    type: TYPES[index % TYPES.length],
    status: STATUSES[index % STATUSES.length],
    unit: UNITS[index % UNITS.length],
    categoryId: CATS[index % CATS.length][0],
    categoryName: CATS[index % CATS.length][1].join(' / '),
    categoryPath: CATS[index % CATS.length][1],
    price: 12.5 + index * 3.75,
    oldPrice: index % 3 === 0 ? 20.5 + index * 3.75 : '',
    stock: (index * 37) % 900,
    // 起订量必须落在 scenario-fields 里该单位可选的档位上，否则详情会显示「未知选项」
    moq: index % 3 === 2 ? [1, 5][index % 2] : [1, 10, 50][index % 3],
    currency: ['USD', 'EUR', 'CNY'][index % 3],
    weight: { value: Number((0.05 + index * 0.03).toFixed(2)), unit: 'kg' },
    attrs: productAttrs(index),
    pictures: productPictures(index),
    cover:
      index % 3 === 0
        ? PHOTO_B
        : svgPhoto(`SKU ${index + 1}`, '#2f6fed', '#12b76a'),
    files: productFiles(index),
    videoUrl: index % 9 === 8 ? PDF_URL : '',
    supplierId: (index % 12) + 1,
    region: scenarioRegions[index % 3].children[0].value,
    description: `<p>${name}</p><p>额定电流 50A，耐压 600V，工作温度 -55℃ 至 125℃。</p>`,
    titleI18n: {
      en: `${name}`,
      zh_cn: name,
    },
    onlineDate: `2026-${String((index % 12) + 1).padStart(2, '0')}-08`,
    createTime: `2026-0${(index % 9) + 1}-1${index % 9} 09:2${index % 6}:00`,
    updateTime: `2026-1${index % 3}-0${(index % 9) + 1} 14:3${index % 6}:00`,
    createBy: scenarioUsers[index % scenarioUsers.length].userName,
    updateBy: scenarioUsers[(index + 2) % scenarioUsers.length].userName,
    auditor:
      index % 5 === 4
        ? ''
        : scenarioUsers[index % scenarioUsers.length].userName,
    remark: index % 6 === 0 ? '类目调整中，暂不建议批量改价。' : '',
    sort: index + 1,
  }),
);

/* --------------------------------- 取数函数 --------------------------------- */

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function matchKeyword(row: Record<string, any>, keyword: string) {
  const kw = keyword.trim().toLowerCase();
  return [row.code, row.name, row.categoryName]
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(kw));
}

/** 供 CrudPage / TableEntity 使用：入参名取自 setupDisguise 的 paginationConfig。 */
export async function fetchScenarioProducts(params: {
  pageNum?: number;
  pageSize?: number;
  query?: Record<string, any>;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
}) {
  await sleep(240);
  const {
    pageNum = 1,
    pageSize = 10,
    query = {},
    sortField,
    sortOrder = 'asc',
  } = params;

  let rows = scenarioProducts.filter((row) => {
    if (query.code && !String(row.code).includes(query.code.trim()))
      return false;
    if (query.name && !matchKeyword(row, query.name)) return false;
    if (query.status && row.status !== query.status) return false;
    if (query.brand && row.brand !== query.brand) return false;
    if (query.categoryPath?.length) {
      const path: string[] = Array.isArray(query.categoryPath)
        ? query.categoryPath
        : [query.categoryPath];
      const target = String(path[path.length - 1]);
      if (!String(row.categoryName).includes(target)) return false;
    }
    // SearchForm 会把日期区间拆成 `${prop}Start` / `${prop}End`，旧的原地数组一并兼容
    const from = query.createTimeStart ?? query.createTime?.[0];
    const to = query.createTimeEnd ?? query.createTime?.[1];
    if (from && row.createTime < String(from)) return false;
    if (to && row.createTime > `${to} 23:59:59`) return false;
    return true;
  });

  if (sortField) {
    rows = [...rows].sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      if (left === right) return 0;
      const result = left > right ? 1 : -1;
      return sortOrder === 'desc' ? -result : result;
    });
  }

  const start = (pageNum - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), total: rows.length };
}

/* --------------------------------- 供应商实体 -------------------------------- */

const SUPPLIER_LEVELS = ['战略', '核心', '常规'];
export const scenarioSuppliers = Array.from({ length: 26 }, (_, index) => ({
  id: index + 1,
  name: `${['华瑞', '恒泰', 'Linkwise', 'Nordwind', '凯德', '明远', 'Union Cable'][index % 7]}电子${index + 1}`,
  contact: scenarioUsers[index % scenarioUsers.length].name,
  phone: `1380000${String(1000 + index).slice(-4)}`,
  level: SUPPLIER_LEVELS[index % 3],
  region: scenarioRegions[index % 3].label,
  settle: ['月结 30 天', '月结 60 天', '货到付款'][index % 3],
}));

/** DialogList 取数：`{ page, per_page, params } → { items, total }`。 */
export async function fetchScenarioSuppliers(params: {
  page?: number;
  per_page?: number;
  params?: Record<string, any>;
}) {
  await sleep(200);
  const { page = 1, per_page: perPage = 10, params: filters = {} } = params;
  const items = scenarioSuppliers.filter((row) => {
    if (filters.name && !row.name.includes(filters.name.trim())) return false;
    if (filters.level && row.level !== filters.level) return false;
    if (filters.region && row.region !== filters.region) return false;
    return true;
  });
  const start = (page - 1) * perPage;
  return { items: items.slice(start, start + perPage), total: items.length };
}

/**
 * AsyncSelect 取数：演示滚动翻页与回显补拉。
 * `perPage` 传 3 时下拉里滚到底即可触发下一页；`selectedValues` 决定
 * 已选项不在当前页时能否正确回显标签。
 */
export async function fetchScenarioAttributeOptions(params: {
  page?: number;
  per_page?: number;
  keyword?: string;
  selectedValues?: Array<number | string>;
}) {
  await sleep(260);
  const { page = 1, per_page: perPage = 10, keyword, selectedValues } = params;
  const rows = scenarioSuppliers.filter((row) => {
    if (
      keyword &&
      !row.name.toLowerCase().includes(keyword.trim().toLowerCase())
    ) {
      return false;
    }
    // 接口按值过滤，避免为回显返回全量列表。
    if (selectedValues?.length && !selectedValues.includes(row.id))
      return false;
    return true;
  });
  const start = (page - 1) * perPage;
  return { items: rows.slice(start, start + perPage), total: rows.length };
}

/* ------------------------------ 上传：进度与失败 ------------------------------ */

export interface ScenarioUploadResult {
  url: string;
  cache_url?: string;
}

/**
 * 可控上传：分阶段进度 + 可复现的失败。
 *
 * 失败条件只对文件名以 `fail` 开头的文件生效，因此替换全局 `uploadFile` 后，
 * 其它页面的上传示例仍然是「必然成功」，不会被这个 mock 影响。
 */
export async function scenarioUploadFile(
  file: File,
  options?: { onProgress?: (percent: number) => void },
): Promise<ScenarioUploadResult> {
  const willFail = /^fail/i.test(file.name);
  const steps = willFail ? [12, 28] : [10, 42, 76, 100];
  for (const percent of steps) {
    await sleep(160);
    options?.onProgress?.(percent);
  }
  if (willFail) {
    throw new Error('网络异常，上传失败（文件名以 fail 开头时模拟）');
  }
  const url = URL.createObjectURL(file);
  return { url, cache_url: url };
}

/* -------------------------------- 导入与导出 -------------------------------- */

export const scenarioImportTargetFields = [
  {
    field: 'code',
    label: '商品编码',
    required: true,
    allowDuplicateCheck: true,
  },
  {
    field: 'name',
    label: '商品名称',
    required: true,
    allowDuplicateCheck: false,
  },
  {
    field: 'brand',
    label: '品牌',
    required: false,
    allowDuplicateCheck: false,
  },
  { field: 'price', label: '单价', required: true, allowDuplicateCheck: false },
  {
    field: 'status',
    label: '状态',
    required: false,
    allowDuplicateCheck: false,
  },
];

/** 模拟解析 Excel：两个 sheet、8 行预览、已存在的编码自动勾选查重。 */
export async function parseScenarioImportFile() {
  await sleep(400);
  const previewRows = Array.from({ length: 8 }, (_, index) => ({
    code: `SP17-00${index + 1}`,
    name: NAMES[index % NAMES.length],
    brand: BRANDS[index % BRANDS.length],
    price: (12.5 + index * 2).toFixed(2),
    status: STATUSES[index % STATUSES.length],
  }));
  return {
    fileName: '商品批量导入.xlsx',
    total: 128,
    sheets: [
      { label: '商品信息（128 行）', value: 'goods' },
      { label: '规格参数（46 行）', value: 'spec' },
    ],
    currentSheet: 'goods',
    previewColumns: [
      { prop: 'code', label: '商品编码', width: 120 },
      { prop: 'name', label: '商品名称', minWidth: 220 },
      { prop: 'brand', label: '品牌', width: 90 },
      { prop: 'price', label: '单价', width: 90 },
      { prop: 'status', label: '状态', width: 90 },
    ],
    previewRows,
    mappings: scenarioImportTargetFields.map((field) => ({
      targetField: field.field,
      targetLabel: field.label,
      sourceColumn: field.field,
      required: field.required ?? false,
      duplicateCheck: field.field === 'code',
      allowDuplicateCheck: field.allowDuplicateCheck ?? true,
    })),
  };
}

/** 模拟提交导入：`update` 全部成功，`create` 造出一段失败结果。 */
export async function submitScenarioImport(payload: {
  mode: string;
  onProgress?: (progress: number, message?: string) => void;
}) {
  payload.onProgress?.(25, '校验数据格式');
  await sleep(400);
  payload.onProgress?.(60, '写入商品主表');
  await sleep(400);
  payload.onProgress?.(95, '同步索引');
  await sleep(200);

  if (payload.mode === 'update') {
    return {
      success: true,
      title: '导入完成',
      description: '已更新 128 条商品数据，2 条无变更。',
      successCount: 128,
      failureCount: 0,
    };
  }
  return {
    success: false,
    title: '部分数据导入失败',
    description: '121 条成功，7 条失败。失败行未写入，可修正后重新导入。',
    detail: '第 3、7、12、45、88、101、126 行：商品编码已存在。',
    successCount: 121,
    failureCount: 7,
  };
}

function toCsv(rows: Record<string, any>[]) {
  const headers = [
    '商品编码',
    '商品名称',
    '品牌',
    '状态',
    '单价',
    '库存',
    '分类',
  ];
  const body = rows.map((row) =>
    [
      row.code,
      row.name,
      row.brand,
      row.status,
      row.price,
      row.stock,
      row.categoryName,
    ]
      .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
      .join(','),
  );
  return [headers.join(','), ...body].join('\n');
}

export function scenarioTemplateCsv() {
  return [
    '商品编码,商品名称,品牌,单价,状态',
    'SP17-0001,SP17 圆形连接器 2 芯,SP,12.50,on',
    'SP17-0002,SP17 圆形连接器 3 芯,SP,16.25,on',
  ].join('\n');
}

/**
 * 注入 setupDisguise 的 request 客户端。
 * ImportDialog 的 `api` / `templateUrl` 与 CrudPage 的 `exportConfig` 都走这里。
 */
export const scenarioRequest = {
  // 占位前缀即可：下面的 download / upload 会拦截请求，真实宿主换成自己的网关。
  getBaseUrl: () => '/api',
  async download<T>(url: string, config?: Record<string, any>): Promise<T> {
    await sleep(900);
    if (url.includes('/export')) {
      const filters = config?.data ?? {};
      const result = await fetchScenarioProducts({
        pageNum: 1,
        pageSize: 200,
        query: filters,
      });
      // 与真实后端一致：收到 ids 只导勾选行，没勾选就按查询条件导全量；
      // 文件内容交给组件落盘，避免宿主与组件各下载一次
      const ids = String(filters.ids ?? '')
        .split(',')
        .filter(Boolean);
      const rows = ids.length
        ? result.rows.filter((row) => ids.includes(String(row.id)))
        : result.rows;
      return {
        data: new Blob([`\ufeff${toCsv(rows)}`], {
          type: 'text/csv;charset=utf-8',
        }),
        headers: {
          get: (name: string) =>
            name.toLowerCase() === 'content-disposition'
              ? 'attachment; filename="products.csv"'
              : null,
        },
      } as unknown as T;
    }
    return {
      data: new Blob([`\ufeff${scenarioTemplateCsv()}`], {
        type: 'text/csv;charset=utf-8',
      }),
      headers: {
        get: (name: string) =>
          name.toLowerCase() === 'content-disposition'
            ? 'attachment; filename="goods-import-template.csv"'
            : null,
      },
    } as unknown as T;
  },
  async upload<T>(url: string, data?: Record<string, any>): Promise<T> {
    await sleep(500);
    const mode = data?.mode;
    return {
      success: mode === 'update',
      data: {
        successCount: mode === 'update' ? 128 : 121,
        failureCount: mode === 'update' ? 0 : 7,
        message: mode === 'update' ? '更新导入完成' : '存在重复的商品编码',
      },
    } as unknown as T;
  },
};

/* -------------------------------- 拖动排序 -------------------------------- */

/** 把 rowSort 回写到数组：树形只重排被拖动的那一层。 */
export function applyScenarioRowSort(
  rows: Record<string, any>[],
  payload: {
    rows: Record<string, any>[];
    parentRowKey?: null | number | string;
  },
) {
  if (payload.parentRowKey === undefined) {
    rows.splice(0, rows.length, ...payload.rows);
    return;
  }
  const level =
    payload.parentRowKey === null
      ? rows
      : (rows.find((row) => row.id === payload.parentRowKey)?.children ?? []);
  level.splice(0, level.length, ...payload.rows);
}
