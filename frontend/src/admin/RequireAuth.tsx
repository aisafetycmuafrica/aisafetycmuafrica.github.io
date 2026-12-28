// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Link, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './authContext';

export function RequireAuth({ adminOnly = false }: { adminOnly?: boolean }) {
  const { session, retry, logout } = useAuth();
  if (session.status === 'loading') return <p role="status">Checking your session...</p>;
  if (session.status === 'error') {
    return (
      <main className="admin-login">
        <h1>Unable to restore session</h1>
        <p role="alert">{session.message}</p>
        <button type="button" onClick={retry}>
          Try again
        </button>
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </main>
    );
  }
  if (session.status === 'anonymous') return <Navigate to="/admin/login" replace />;
  if (adminOnly && session.user.role !== 'admin') {
    return (
      <section>
        <h1>Access denied</h1>
        <Link to="/admin">Back to dashboard</Link>
      </section>
    );
  }
  return <Outlet />;
}
