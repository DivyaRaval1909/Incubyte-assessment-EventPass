import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Ticket, Calendar, BookmarkCheck, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (path) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Ticket className="h-5 w-5" />
          </span>
          <span>EventPass</span>
        </Link>

        {user ? (
          <nav className="flex items-center gap-2 sm:gap-3">
            <Link to="/" className={navLinkClass('/')}>
              <Calendar className="h-4 w-4" />
              <span className="hidden sm:inline">Events</span>
            </Link>
            {user.role !== 'admin' && (
              <Link to="/bookings" className={navLinkClass('/bookings')}>
                <BookmarkCheck className="h-4 w-4" />
                <span className="hidden sm:inline">My Bookings</span>
              </Link>
            )}
            {user.role === 'admin' && (
              <Link to="/admin" className={navLinkClass('/admin')}>
                <ShieldCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}

            <div className="ml-2 flex items-center gap-3 border-l border-slate-800 pl-3">
              <div className="hidden text-right md:block">
                <p className="text-xs font-medium text-white">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-indigo-400">{user.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </nav>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
