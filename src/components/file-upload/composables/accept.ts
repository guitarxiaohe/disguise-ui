/**
 * accept 归一化工具
 *
 * 同一份归一化结果同时供 input[accept] 属性与上传前校验使用，
 * 避免出现「文件选择器不过滤、校验却把全部文件拒掉」。
 */

export interface AcceptRule {
  /** 写回 input[accept] 的归一化值 */
  attribute: string;
  /** 匹配方式：通配、后缀或 MIME 前缀 */
  kind: 'all' | 'mime' | 'suffix';
  /** 用于匹配的归一化小写值 */
  value: string;
}

interface AcceptMatchableFile {
  name?: string;
  type?: string;
}

function normalizeEntry(entry: string): AcceptRule | null {
  const trimmed = String(entry ?? '').trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();

  // 通配符表示不限制，必须在前缀匹配之前处理，否则会被当成后缀而全部拒绝
  if (lower === '*' || lower === '*/*') {
    return { attribute: lower, kind: 'all', value: '' };
  }

  // 含斜杠视为 MIME，image/* 归一为 image/ 前缀匹配
  if (lower.includes('/')) {
    return {
      attribute: lower,
      kind: 'mime',
      value: lower.endsWith('*') ? lower.slice(0, -1) : lower,
    };
  }

  // 裸后缀（pdf、xlsx）补点按后缀匹配，否则会被当成 MIME 前缀而全部拒绝
  const suffix = lower.startsWith('.') ? lower : `.${lower}`;
  return { attribute: suffix, kind: 'suffix', value: suffix };
}

/** 归一化 accept 配置，非法或空项会被丢弃 */
export function normalizeAccept(accept?: string[]): AcceptRule[] {
  return (accept ?? [])
    .map(normalizeEntry)
    .filter((rule): rule is AcceptRule => rule !== null);
}

/** 生成 input 的 accept 属性值 */
export function buildAcceptAttribute(rules: AcceptRule[]): string {
  return rules
    .map((rule) => rule.attribute)
    .filter(Boolean)
    .join(',');
}

/** 空规则视为不限制，与既有组件行为保持一致 */
export function isFileAcceptedByRules(
  rules: AcceptRule[],
  file: AcceptMatchableFile,
): boolean {
  if (rules.length === 0) return true;

  const name = String(file?.name ?? '').toLowerCase();
  const type = String(file?.type ?? '').toLowerCase();

  return rules.some((rule) => {
    if (rule.kind === 'all') return true;
    if (rule.kind === 'suffix') return name.endsWith(rule.value);
    return Boolean(type) && type.startsWith(rule.value);
  });
}

/** 直接把原始 accept 配置用于校验的便捷入口 */
export function isFileAccepted(
  accept: string[] | undefined,
  file: AcceptMatchableFile,
): boolean {
  return isFileAcceptedByRules(normalizeAccept(accept), file);
}
