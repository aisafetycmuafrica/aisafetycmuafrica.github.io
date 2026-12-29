// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from './authContext';

const links = [
  ['Team', '/admin/team'],
  ['Programs', '/admin/programs'],
  ['Events', '/admin/events'],
  ['Blog', '/admin/blog'],
  ['Projects', '/admin/projects'],
  ['Contact', '/admin/contact'],
  ['Media', '/admin/media'],
] as const;

export function AdminLayout() {
  const { session, logout } = useAuth();
  if (session.status !== 'authenticated') return null;
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin">
          ASICA Admin
        </Link>
        <nav aria-label="Administration">
          <NavLink to="/admin" end>
            Dashboard
          </NavLink>
          {session.user.role === 'admin' && (
            <NavLink to="/admin/organization">Organization</NavLink>
          )}
          {links.map(([label, path]) => (
            <NavLink key={path} to={path}>
              {label}
            </NavLink>
          ))}
          {session.user.role === 'admin' && <NavLink to="/admin/users">Users</NavLink>}
        </nav>
        <Link to="/">View website</Link>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <span>
            {session.user.full_name} ({session.user.role})
          </span>
          <button type="button" onClick={logout}>
            Sign out
          </button>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
