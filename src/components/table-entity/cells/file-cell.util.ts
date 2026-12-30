import type { AttachmentData } from '@/components/file-upload/file-upload.type';

import { $t as t } from '@/runtime/i18n';

export type FileKind = 'doc' | 'other' | 'pdf' | 'xlsx';
/** 徽标着色比大类多一档：压缩包在查看态很常见，落到「其他」灰块会失去辨识 */
export type FileTone = 'doc' | 'other' | 'pdf' | 'xlsx' | 'zip';

export function toSafeString(val: unknown): string {
  return typeof val === 'string' ? val : '';
}

export function getFileNameFromUrl(fileUrl: string): string {
  try {
    const cleanUrl = fileUrl.split('?')[0]?.split('#')[0] ?? '';
    const segments = cleanUrl.split('/');
    const last = segments[segments.length - 1] || '';
    return decodeURIComponent(last || 'file');
  } catch {
    return 'file';
  }
}

const IMAGE_EXTENSIONS = [
  '.bmp',
  '.gif',
  '.ico',
  '.jpeg',
  '.jpg',
  '.png',
  '.svg',
  '.webp',
];

export function isImageAttachment(attachment: AttachmentData): boolean {
  const mime = toSafeString(attachment.fileSuffix).toLowerCase();
  if (mime.startsWith('image/')) return true;

  const raw = (
    toSafeString(attachment.fileUrl) ||
    toSafeString(attachment.fileOriginName) ||
    ''
  ).toLowerCase();
  return IMAGE_EXTENSIONS.some((extension) => raw.endsWith(extension));
}

/**
 * 根据文件名 / MIME 判断文件大类
 */
export function getFileKind(
  fileName: string,
  mime: string,
): { kind: FileKind; label: string } {
  const name = (fileName || '').toLowerCase();
  const m = (mime || '').toLowerCase();
  if (m === 'application/pdf' || name.endsWith('.pdf')) {
    return { kind: 'pdf', label: 'PDF' };
  }
  if (
    m.includes('spreadsheet') ||
    m.includes('excel') ||
    m === 'application/vnd.ms-excel' ||
    name.endsWith('.xlsx') ||
    name.endsWith('.xls') ||
    name.endsWith('.csv')
  ) {
    return { kind: 'xlsx', label: 'Excel' };
  }
  if (
    m.includes('word') ||
    m === 'application/msword' ||
    name.endsWith('.doc') ||
    name.endsWith('.docx')
  ) {
    return { kind: 'doc', label: 'Word' };
  }
  return { kind: 'other', label: t('components.tableEntity.fileKindOther') };
}

const SPREADSHEET_MIME = [
  'application/vnd.ms-excel',
  'spreadsheet',
  'text/csv',
];
const ARCHIVE_EXTENSIONS = ['.7z', '.gz', '.rar', '.tar', '.zip'];

/** 徽标色档：先看扩展名再看 MIME，两者都缺才落灰 */
export function getFileTone(fileName: string, mime: string): FileTone {
  const name = (fileName || '').toLowerCase();
  const m = (mime || '').toLowerCase();
  if (m === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (
    SPREADSHEET_MIME.some((value) => m.includes(value)) ||
    ['.csv', '.xls', '.xlsx'].some((extension) => name.endsWith(extension))
  ) {
    return 'xlsx';
  }
  if (
    m.includes('word') ||
    ['.doc', '.docx', '.pages'].some((extension) => name.endsWith(extension))
  ) {
    return 'doc';
  }
  if (
    m.includes('zip') ||
    m.includes('compressed') ||
    m.includes('tar') ||
    ARCHIVE_EXTENSIONS.some((extension) => name.endsWith(extension))
  ) {
    return 'zip';
  }
  return 'other';
}

/** 徽标文字取扩展名，最多四字符，取不到就写 FILE */
export function getFileBadge(fileName: string, mime: string): string {
  const name = (fileName || '').toLowerCase();
  const dot = name.lastIndexOf('.');
  const query = name.search(/[?#]/);
  const ext =
    dot > -1 && (query === -1 || dot < query) ? name.slice(dot + 1) : '';
  const normalized = ext.slice(0, 4).toUpperCase();
  if (normalized) return normalized;
  if ((mime || '').toLowerCase() === 'application/pdf') return 'PDF';
  return 'FILE';
}

/**
 * 格式化文件大小
 */
export function formatFileSize(size?: null | number): string {
  if (!size || size <= 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}
