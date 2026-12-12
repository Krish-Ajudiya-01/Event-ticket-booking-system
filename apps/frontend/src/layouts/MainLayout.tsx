import { Calendar, LogOut, ShieldCheck, Ticket, User as UserIcon } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function MainLayout() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-navy-700 hover:bg-slate-100 hover:text-navy-900'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-navy-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Ticket className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-navy-900">EventHub</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated && (
              <>
                <NavLink to="/" end className={navLinkClass}>
                  <Calendar className="h-4 w-4" />
                  <span>Events</span>
                </NavLink>
                <NavLink to="/my-bookings" className={navLinkClass}>
                  <Ticket className="h-4 w-4" />
                  <span>My Bookings</span>
                </NavLink>
                {isAdmin && (
                  <NavLink to="/admin" className={navLinkClass}>
                    <ShieldCheck className="h-4 w-4" />
                    <span>Admin</span>
                  </NavLink>
                )}
              </>
            )}
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                <div className="hidden sm:flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-navy-800">
                  <UserIcon className="h-3.5 w-3.5 text-brand-600" />
                  <span>{user.name}</span>
                  {isAdmin && (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      ADMIN
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-slate-50 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-slate-100"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-brand-700 transition-colors"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        EventHub — Live Event Discovery &amp; Ticket Booking Platform
      </footer>
    </div>
  );
}
