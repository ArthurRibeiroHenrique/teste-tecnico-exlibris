import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

const LIBRARIAN_LINKS = [
  ['/painel', 'Painel'],
  ['/acervo', 'Acervo'],
  ['/emprestimos', 'Empréstimos'],
  ['/leitores', 'Leitores'],
  ['/relatorios/atrasos', 'Atrasos'],
  ['/ranking', 'Mais emprestados'],
];

const READER_LINKS = [
  ['/acervo', 'Acervo'],
  ['/meus-emprestimos', 'Meus empréstimos'],
  ['/minhas-reservas', 'Minhas reservas'],
  ['/ranking', 'Mais emprestados'],
];

export default function Layout() {
  const { user, logout, isLibrarian } = useAuth();
  const links = isLibrarian ? LIBRARIAN_LINKS : READER_LINKS;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">📚 Biblioteca</div>
        <nav>
          {links.map(([to, label]) => (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="user">
          <span>
            {user.name}
            <small>{isLibrarian ? 'Bibliotecário(a)' : 'Leitor(a)'}</small>
          </span>
          <button type="button" className="btn btn-ghost" onClick={logout}>
            Sair
          </button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
