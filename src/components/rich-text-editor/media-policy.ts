/**
 * 富文本内容白名单与图片校验规则。
 * 链接与图片地址都会写进可被宿主再次渲染的 HTML，非法协议必须在这里统一拦下。
 */

export const LINK_PROTOCOLS = ['http', 'https', 'mailto', 'tel'] as const;
export const IMAGE_PROTOCOLS = ['http', 'https', 'blob'] as const;

const SCHEME_PATTERN = /^([a-z][a-z\d+.-]*):/i;
const DATA_IMAGE_PATTERN = /^data:(image\/[a-z0-9.+-]+)(;base64)?,([\s\S]*)$/i;

export const MB = 1024 * 1024;

function urlScheme(value: string) {
  return SCHEME_PATTERN.exec(value)?.[1]?.toLowerCase() ?? '';
}

/** 没有协议的相对路径允许通过；带协议时必须命中白名单。 */
export function isAllowedLinkHref(value: string) {
  const scheme = urlScheme(value);
  return !scheme || (LINK_PROTOCOLS as readonly string[]).includes(scheme);
}

/** 归一化链接地址，非法协议或空值返回 null。 */
export function resolveLinkHref(value: string) {
  const url = value.trim();
  if (!url) return null;
  if (urlScheme(url)) return isAllowedLinkHref(url) ? url : null;
  return /^[./#?]/.test(url) ? url : `https://${url}`;
}

function base64Bytes(payload: string) {
  const compact = payload.replace(/\s/g, '');
  const padding = compact.endsWith('==') ? 2 : compact.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((compact.length * 3) / 4) - padding);
}

function imageExtension(mediaType: string) {
  return (
    (mediaType.split('/')[1] ?? 'png').replace(/[^a-z0-9]+/gi, '-') || 'png'
  );
}

/** 解析 `data:` 图片，供粘贴阶段估算体积并还原成可上传的文件。 */
export function parseDataImage(src: string) {
  const match = DATA_IMAGE_PATTERN.exec(src);
  if (!match) return null;
  const [, mediaType, encoded = '', payload] = match;
  const base64 = Boolean(encoded);
  return {
    mediaType,
    size: base64 ? base64Bytes(payload) : payload.length,
    toFile(name: string) {
      if (!base64) return null;
      const binary = atob(payload.replace(/\s/g, ''));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      return new File([bytes], name, { type: mediaType });
    },
  };
}

/**
 * 图片节点解析 HTML 时的取值：相对地址交给宿主的 imageBaseUrl 拼接，
 * data:image 由体积阈值另行判断，其余只允许白名单协议。
 */
export function resolveImageSrc(value?: null | string): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (DATA_IMAGE_PATTERN.test(raw)) return raw;
  const scheme = urlScheme(raw);
  // 开头没有协议就是相对路径（assets/a.png、./a.png），交给宿主 imageBaseUrl 拼接。
  if (!scheme) return raw;
  return (IMAGE_PROTOCOLS as readonly string[]).includes(scheme) ? raw : null;
}

export type PastedHtmlResult = {
  html: string;
  /** 被移除的图片数量。 */
  dropped: number;
};

/**
 * 粘贴 HTML 里的 base64 图片会整段写进文档并撑大 v-model，超过阈值的连同
 * 非法协议图片一起删掉，改由图片上传流程处理。
 */
export function sanitizePastedImages(
  html: string,
  maxBytes: number,
): PastedHtmlResult {
  if (!/<img\b/i.test(html)) return { html, dropped: 0 };
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  let dropped = 0;
  parsed.body.querySelectorAll<HTMLImageElement>('img').forEach((image) => {
    const src = image.getAttribute('src');
    // 没有 src 的 img 由 TipTap 自己丢弃，不计入拦截数量。
    if (src === null) return;
    const dataImage = parseDataImage(src);
    const rejected = dataImage
      ? maxBytes > 0 && dataImage.size > maxBytes
      : resolveImageSrc(src) === null;
    if (!rejected) return;
    image.remove();
    dropped += 1;
  });
  return { html: parsed.body.innerHTML, dropped };
}

export type ImageSelection = {
  accepted: File[];
  /** 超过体积上限被拦下的数量。 */
  oversized: number;
  /** 超过数量上限被截断的数量。 */
  countExceeded: number;
};

/** 与 ImageUpload 同规则：`maxSize` 单位 MB，`0` 表示不限制。 */
export function selectImageFiles(
  files: File[],
  options: { maxCount?: number; maxSize?: number },
): ImageSelection {
  const images = files.filter((file) => file.type.startsWith('image/'));
  const maxBytes = (options.maxSize ?? 0) > 0 ? options.maxSize! * MB : 0;
  const sized = maxBytes
    ? images.filter((file) => file.size <= maxBytes)
    : images;
  const maxCount = options.maxCount ?? 0;
  const accepted = maxCount > 0 ? sized.slice(0, maxCount) : sized;
  return {
    accepted,
    oversized: images.length - sized.length,
    countExceeded: sized.length - accepted.length,
  };
}
