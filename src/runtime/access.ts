import {
  getAccessChecker,
  getAccessToken,
  hasInjectedAccessChecker,
} from './context';
import { warnOnce } from './dev';

/******************************** 权限 ********************************/

/**
 * 判断按钮权限码。未注入时默认放行。
 */
export function useAccess() {
  return {
    hasAccessByCodes(codes: string[]) {
      if (codes.length && !hasInjectedAccessChecker()) {
        warnOnce(
          'access-not-injected',
          '未通过 setupDisguise 注入 hasAccess，权限控制的按钮和行操作会全部显示',
        );
      }
      return getAccessChecker().value(codes);
    },
  };
}

/**
 * 导出时读取访问令牌。
 */
export function useAccessStore() {
  return {
    get accessToken() {
      return getAccessToken();
    },
  };
}
