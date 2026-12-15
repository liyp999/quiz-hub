import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const routes = [
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue') },
  { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue') },
  { path: '/password', name: 'password', component: () => import('@/views/PasswordView.vue') },
  {
    path: '/admin',
    component: () => import('@/views/AdminView.vue'),
    meta: { admin: true },
    children: [
      { path: '', component: () => import('@/views/admin/OverviewSection.vue') },
      { path: 'users', component: () => import('@/views/admin/UsersSection.vue') },
      { path: 'content', component: () => import('@/views/admin/ContentSection.vue') },
      { path: 'reports', component: () => import('@/views/admin/ReportsSection.vue') },
      { path: 'announcements', component: () => import('@/views/admin/AnnouncementsSection.vue') },
      { path: 'questions', component: () => import('@/views/admin/QuestionsSection.vue') },
      { path: 'question-bank', component: () => import('@/views/admin/CustomQuestionsSection.vue') },
      { path: 'music', component: () => import('@/views/admin/MusicSection.vue') },
      { path: 'stats', component: () => import('@/views/admin/StatsSection.vue') },
      { path: 'ops', component: () => import('@/views/admin/OpsSection.vue') },
      { path: 'audit', component: () => import('@/views/admin/AuditSection.vue') },
    ],
  },
  {
    path: '/',
    component: () => import('@/components/layout/AppLayout.vue'),
    meta: { auth: true },
    children: [
      { path: '', name: 'home', component: () => import('@/views/HomeView.vue') },
      { path: 'books', name: 'books', component: () => import('@/views/BooksView.vue') },
      { path: 'books/guji/:bookId', name: 'guji-reader', component: () => import('@/views/GujiReaderView.vue') },
      { path: 'books/:bookId', name: 'book', component: () => import('@/views/BookView.vue') },
      { path: 'practice', name: 'practice', component: () => import('@/views/PracticeView.vue') },
      { path: 'review', name: 'review', component: () => import('@/views/ReviewView.vue') },
      { path: 'music', name: 'music', component: () => import('@/views/MusicView.vue') },
      { path: 'community', name: 'community', component: () => import('@/views/CommunityView.vue') },
      { path: 'account', name: 'account', component: () => import('@/views/AccountView.vue') },
      { path: ':pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.MIAODA_CLIENT_BASE_PATH || '/'),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.meta.admin && auth.user?.role !== 'super_admin') {
    return { name: 'not-found' };
  }
  if (to.meta.auth && !auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  if ((to.name === 'login' || to.name === 'register') && auth.user) {
    return { name: 'home' };
  }
  return true;
});

export default router;
