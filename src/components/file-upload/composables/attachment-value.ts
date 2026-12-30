import type { AttachmentData } from '../file-upload.type';

/** 宿主可能给的四种值形态 */
export type AttachmentInput =
  AttachmentData | AttachmentData[] | string | string[] | null | undefined;

const attachmentUrl = (file: AttachmentData): string =>
  file.fileUrl || file.url || '';

/** 回显行总得有个可读的名字，取地址末段（丢掉 query 与 hash） */
export const attachmentName = (url: string): string => {
  const clean = url.split('?')[0]?.split('#')[0] ?? '';
  const last = clean.split('/').pop() ?? '';
  try {
    return decodeURIComponent(last) || 'file';
  } catch {
    // 畸形百分号编码不该拖垮整行渲染
    return last || 'file';
  }
};

const toAttachment = (value: AttachmentData | string): AttachmentData => {
  if (typeof value !== 'string') return value;
  const url = value.trim();
  return { url, fileUrl: url, name: attachmentName(url) };
};

/**
 * 归一化已上传附件列表。
 *
 * 逗号串与裸串都会拆成条目：宿主库里存的常常还是字符串，不拆的话编辑态一条都渲染不出来。
 */
export function toAttachmentList(value: AttachmentInput): AttachmentData[] {
  if (value === null || value === undefined || value === '') return [];

  let values: (AttachmentData | string)[];
  if (Array.isArray(value)) values = value;
  else if (typeof value === 'object') values = [value];
  else values = String(value).split(',');

  return values
    .map((item) => (typeof item === 'string' ? item.trim() : item))
    .filter((item): item is AttachmentData | string => !!item)
    .map(toAttachment);
}

/** 逗号串入参回写仍是逗号串，别把宿主的值形态改掉 */
export function toCommaString(list: AttachmentData[]): string {
  return list.map(attachmentUrl).filter(Boolean).join(',');
}
