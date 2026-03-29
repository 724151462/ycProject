/**
 * 路由守卫中间件：检查用户是否已登录
 */

import { useAuthStore } from '../stores/auth';

export function setupAuthGuard(router) {
  router.beforeEach(async (to, from, next) => {
    const authStore = useAuthStore();

    // 如果需要登录
    if (to.meta.requiresAuth) {
      // 如果没有token，直接跳转到登录页
      if (!authStore.token) {
        next({
          path: '/login',
          query: { redirect: to.fullPath }
        });
        return;
      }

      // 验证token是否有效
      const isValid = await authStore.validateToken();
      if (!isValid) {
        authStore.logout();
        next({
          path: '/login',
          query: { redirect: to.fullPath }
        });
        return;
      }
    }

    // 如果已登录访问登录页，跳转到首页
    if (to.path === '/login' && authStore.isLoggedIn) {
      next('/dream');
      return;
    }

    next();
  });
}

export default setupAuthGuard;