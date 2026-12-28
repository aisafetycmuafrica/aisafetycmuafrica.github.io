// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router-dom';
import { z } from 'zod';
import { FormField } from './components/FormField';
import { useAuth } from './authContext';
import { errorMessage } from './errorMessage';

const schema = z.object({
  email: z.email('Enter a valid email address.').max(255),
  password: z.string().min(1, 'Enter your password.').max(1024),
});
type Fields = z.infer<typeof schema>;

export function LoginPage() {
  const { session, login, retry, logout } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const signIn = useMutation({
    gcTime: 0, // Do not keep the password in the mutation cache.
    mutationFn: ({ email, password }: Fields) => login(email, password),
  });
  const error = errorMessage(signIn.error, 'Sign-in failed.');
  if (session.status === 'authenticated') return <Navigate to="/admin" replace />;
  if (session.status === 'loading') return <p role="status">Checking your session...</p>;
  if (session.status === 'error') {
    return (
      <main className="admin-login">
        <p role="alert">{session.message}</p>
        <button onClick={retry}>Try again</button>
        <button onClick={logout}>Sign out</button>
      </main>
    );
  }

  return (
    <main className="admin-login">
      <h1>Admin sign in</h1>
      <p>Sign in with your staff account.</p>
      {session.message && <p role="alert">{session.message}</p>}
      {error && <p role="alert">{error}</p>}
      <form onSubmit={handleSubmit((data) => signIn.mutate(data))} noValidate>
        <FormField
          label="Email"
          type="email"
          autoComplete="username"
          registration={register('email')}
          error={errors.email?.message}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register('password')}
          error={errors.password?.message}
        />
        <button className="btn btn--solid" disabled={signIn.isPending} type="submit">
          {signIn.isPending ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
