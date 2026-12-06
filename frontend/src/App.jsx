import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CatalogPage from './pages/CatalogPage';
import BookDetailPage from './pages/BookDetailPage';
import BookFormPage from './pages/BookFormPage';
import LoansPage from './pages/LoansPage';
import ReadersPage from './pages/ReadersPage';
import ReaderDetailPage from './pages/ReaderDetailPage';
import OverdueReportPage from './pages/OverdueReportPage';
import RankingPage from './pages/RankingPage';
import MyLoansPage from './pages/MyLoansPage';
import MyReservationsPage from './pages/MyReservationsPage';

function RequireRole({ role, children }) {
  const { user } = useAuth();
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, loading, isLibrarian } = useAuth();

  if (loading) return <Loading />;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  const lib = (el) => <RequireRole role="LIBRARIAN">{el}</RequireRole>;
  const reader = (el) => <RequireRole role="READER">{el}</RequireRole>;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to={isLibrarian ? '/painel' : '/acervo'} replace />} />
        <Route path="acervo" element={<CatalogPage />} />
        <Route path="livros/:id" element={<BookDetailPage />} />
        <Route path="ranking" element={<RankingPage />} />

        <Route path="painel" element={lib(<DashboardPage />)} />
        <Route path="livros/novo" element={lib(<BookFormPage />)} />
        <Route path="livros/:id/editar" element={lib(<BookFormPage />)} />
        <Route path="emprestimos" element={lib(<LoansPage />)} />
        <Route path="leitores" element={lib(<ReadersPage />)} />
        <Route path="leitores/:id" element={lib(<ReaderDetailPage />)} />
        <Route path="relatorios/atrasos" element={lib(<OverdueReportPage />)} />

        <Route path="meus-emprestimos" element={reader(<MyLoansPage />)} />
        <Route path="minhas-reservas" element={reader(<MyReservationsPage />)} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
