/**
 * 一个自定义项里只该有一个操作：出现多个可点击控件时不接管整行，
 * 否则点在行内空白处无法判断该触发哪一个。
 */
const CONTROL_SELECTOR = 'button, a[href], [role="button"]';

export function pickActionRowControl(
  candidates: ArrayLike<HTMLElement>,
  fallback: HTMLElement | null,
): HTMLElement | null {
  if (candidates.length > 1) return null;
  if (candidates.length === 1) return candidates[0] as HTMLElement;
  return fallback;
}

/**
 * 自定义 component 的下拉项没有行级回调，点击落在行内空白处时转给行里唯一的控件，
 * 使整行都能触发，命中范围与内置按钮一致。
 */
export function forwardActionRowClick(event: Event) {
  const row = event.currentTarget as HTMLElement | null;
  if (!row) return;
  const control = pickActionRowControl(
    row.querySelectorAll<HTMLElement>(CONTROL_SELECTOR),
    row.firstElementChild as HTMLElement | null,
  );
  // 点在控件自己身上时已经由它处理，再补一次会触发两遍。
  if (!control || control.contains(event.target as Node)) return;
  control.click();
}
