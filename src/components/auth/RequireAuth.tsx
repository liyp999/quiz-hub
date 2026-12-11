import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth-context';

export default function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // 弱口令账号：服务端已拒绝除改密外的所有接口，前端同步把人带到改密页，
  // 否则用户只会看到满屏 403。
  if (user.passwordWeak) {
    return <Navigate to="/password?force=1" replace />;
  }

  return <Outlet />;
}
