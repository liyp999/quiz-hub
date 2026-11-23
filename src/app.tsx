import { Routes, Route } from 'react-router-dom';
import AuthProvider from '@/components/auth/AuthProvider';
import RequireAuth from '@/components/auth/RequireAuth';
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
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="password" element={<PasswordPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="books" element={<BooksPage />} />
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
