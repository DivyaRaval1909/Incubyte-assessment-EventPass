import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Ticket, LogOut, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Button from './ui/Button';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (path) =>
    `px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 ${
      location.pathname === path
        ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-white'
        : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-zinc-950 dark:text-white"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-rose-600 text-white">
              <Ticket className="h-4 w-4" />
            </span>
            <span>EventPass</span>
          </Link>

          {user && (
            <nav className="flex items-center gap-1">
              <Link to="/" className={navLinkClass('/')}>
                Events
              </Link>
              {user.role !== 'admin' && (
                <Link to="/bookings" className={navLinkClass('/bookings')}>
                  My Bookings
                </Link>
              )}
              {user.role === 'admin' && (
                <Link to="/admin" className={navLinkClass('/admin')}>
                  Manage Events
                </Link>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-3 pl-1">
              <div className="hidden items-center gap-2 text-right sm:flex">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {user.name}
                </span>
                {user.role === 'admin' && (
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    Admin
                  </span>
                )}
              </div>
              <Button variant="secondary" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Get started
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
