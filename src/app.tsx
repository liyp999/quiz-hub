import { Routes, Route } from 'react-router-dom';
import AuthProvider from '@/components/auth/AuthProvider';
import RequireAuth from '@/components/auth/RequireAuth';
import RequireAdmin from '@/components/auth/RequireAdmin';
import { Layout } from '@/components/Layout';
import LoginPage from '@/pages/LoginPage/LoginPage';
import RegisterPage from '@/pages/RegisterPage/RegisterPage';
import PasswordPage from '@/pages/PasswordPage/PasswordPage';
import HomePage from '@/pages/HomePage/HomePage';
import PracticePage from '@/pages/PracticePage/PracticePage';
import ReviewPage from '@/pages/ReviewPage/ReviewPage';
import MusicPage from '@/pages/MusicPage/MusicPage';
import CommunityPage from '@/pages/CommunityPage/CommunityPage';
import AccountPage from '@/pages/AccountPage/AccountPage';
import BooksPage from '@/pages/BooksPage/BooksPage';
import BookPage from '@/pages/BooksPage/BookPage';
import GujiReader from '@/pages/BooksPage/GujiReader';
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage';
import AdminPage from '@/pages/AdminPage/AdminPage';
import OverviewSection from '@/pages/AdminPage/sections/OverviewSection';
import UsersSection from '@/pages/AdminPage/sections/UsersSection';
import ContentSection from '@/pages/AdminPage/sections/ContentSection';
import ReportsSection from '@/pages/AdminPage/sections/ReportsSection';
import AnnouncementsSection from '@/pages/AdminPage/sections/AnnouncementsSection';
import QuestionsSection from '@/pages/AdminPage/sections/QuestionsSection';
import CustomQuestionsSection from '@/pages/AdminPage/sections/CustomQuestionsSection';
import MusicSection from '@/pages/AdminPage/sections/MusicSection';
import StatsSection from '@/pages/AdminPage/sections/StatsSection';
import OpsSection from '@/pages/AdminPage/sections/OpsSection';
import AuditSection from '@/pages/AdminPage/sections/AuditSection';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="password" element={<PasswordPage />} />
        <Route element={<RequireAdmin />}>
          <Route path="admin" element={<AdminPage />}>
            <Route index element={<OverviewSection />} />
            <Route path="users" element={<UsersSection />} />
            <Route path="content" element={<ContentSection />} />
            <Route path="reports" element={<ReportsSection />} />
            <Route path="announcements" element={<AnnouncementsSection />} />
            <Route path="questions" element={<QuestionsSection />} />
            <Route path="question-bank" element={<CustomQuestionsSection />} />
            <Route path="music" element={<MusicSection />} />
            <Route path="stats" element={<StatsSection />} />
            <Route path="ops" element={<OpsSection />} />
            <Route path="audit" element={<AuditSection />} />
          </Route>
        </Route>
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="books" element={<BooksPage />} />
            <Route path="books/guji/:bookId" element={<GujiReader />} />
            <Route path="books/:bookId" element={<BookPage />} />
            <Route path="practice" element={<PracticePage />} />
            <Route path="review" element={<ReviewPage />} />
            <Route path="music" element={<MusicPage />} />
            <Route path="community" element={<CommunityPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}
