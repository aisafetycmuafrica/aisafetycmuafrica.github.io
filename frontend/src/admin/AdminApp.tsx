// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Route, Routes } from 'react-router-dom';
import { AdminLayout } from './AdminLayout';
import { AuthProvider } from './AuthProvider';
import { LoginPage } from './LoginPage';
import { MediaPage } from './MediaPage';
import { OrganizationPage } from './OrganizationPage';
import { ProgramsPage } from './ProgramsPage';
import { RequireAuth } from './RequireAuth';
import { TeamPage } from './TeamPage';
import { ToastProvider } from './components/ToastProvider';
import { UsersPage } from './UsersPage';
import './admin.css';

function Placeholder({ title }: { title: string }) {
  return (
    <>
      <h1>{title}</h1>
      <p>This section is coming soon.</p>
    </>
  );
}

export function AdminApp() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route element={<AdminLayout />}>
              <Route index element={<Placeholder title="Dashboard" />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="programs" element={<ProgramsPage />} />
              <Route path="events" element={<Placeholder title="Events" />} />
              <Route path="blog" element={<Placeholder title="Blog" />} />
              <Route path="projects" element={<Placeholder title="Projects" />} />
              <Route path="contact" element={<Placeholder title="Contact" />} />
              <Route path="media" element={<MediaPage />} />
              <Route element={<RequireAuth adminOnly />}>
                <Route path="organization" element={<OrganizationPage />} />
                <Route path="users" element={<UsersPage />} />
              </Route>
              <Route path="*" element={<Placeholder title="Page not found" />} />
            </Route>
          </Route>
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
