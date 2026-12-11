import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth-context';
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage';

/**
 * 超管守卫。
 *
 * AuthProvider 在首屏已经用 /auth/me 刷新过用户信息（含 role），
 * 所以这里拿到的 role 是服务端的真实值，不依赖本地缓存。
 * 非超管直接渲染 404，不暴露后台入口的存在。
 */
export default function RequireAdmin() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user.role !== 'super_admin') {
    return <NotFoundPage />;
  }
  return <Outlet />;
}
