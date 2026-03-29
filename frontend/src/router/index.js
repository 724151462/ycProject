import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    redirect: '/dream'
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../components/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/dream',
    name: 'DreamGenerator',
    component: () => import('../components/DreamGenerator.vue'),
    meta: { requiresAuth: true }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

// 路由守卫：检查登录状态
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('authToken');

  if (to.meta.requiresAuth && !token) {
    // 需要登录但没有token，重定向到登录页
    next({ path: '/login', query: { redirect: to.fullPath } });
  } else if (to.path === '/login' && token) {
    // 已登录访问登录页，跳转到首页
    next('/dream');
  } else {
    next();
  }
});

export default router;