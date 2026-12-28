// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from './authContext';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DataTable } from './components/DataTable';
import { FormField } from './components/FormField';
import { useToast } from './components/toastContext';
import { errorMessage } from './errorMessage';
import { pageSchema, type User, userSchema } from './schemas';
import { useAdminList, useRefreshAdminList } from './useAdminList';

const userPageSchema = pageSchema(userSchema);
const createSchema = z.object({
  email: z.email('Enter a valid email address.').max(255),
  full_name: z.string().trim().min(1, 'Enter a name.').max(120),
  password: z.string().min(12, 'Use at least 12 characters.').max(1024),
  role: z.enum(['admin', 'editor']),
});
type CreateFields = z.infer<typeof createSchema>;

function CreateUser({ onCreated }: { onCreated: () => void }) {
  const { request } = useAuth();
  const notify = useToast();
  const refreshUsers = useRefreshAdminList('/admin/users');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateFields>({
    resolver: zodResolver(createSchema),
    defaultValues: { email: '', full_name: '', password: '', role: 'editor' },
  });

  const create = useMutation({
    gcTime: 0, // Do not keep the initial password in the mutation cache.
    mutationFn: async (data: CreateFields) =>
      userSchema.parse(
        await request('/admin/users', { method: 'POST', body: JSON.stringify(data) }),
      ),
    onSuccess: () => {
      reset();
      notify('User created.');
      onCreated();
      void refreshUsers();
    },
  });
  const error = errorMessage(create.error, 'Could not create user.');

  return (
    <form onSubmit={handleSubmit((data) => create.mutate(data))} noValidate>
      <FormField
        label="Full name"
        registration={register('full_name')}
        error={errors.full_name?.message}
      />
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        registration={register('email')}
        error={errors.email?.message}
      />
      <FormField
        label="Initial password"
        type="password"
        autoComplete="new-password"
        registration={register('password')}
        error={errors.password?.message}
      />
      <div className="admin-field">
        <label htmlFor="create-role">Role</label>
        <select id="create-role" {...register('role')}>
          <option value="editor">Editor</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button disabled={create.isPending} type="submit">
        {create.isPending ? 'Creating...' : 'Create user'}
      </button>
    </form>
  );
}

function EditUser({ user, isSelf }: { user: User; isSelf: boolean }) {
  const { request } = useAuth();
  const notify = useToast();
  const refreshUsers = useRefreshAdminList('/admin/users');
  const [name, setName] = useState(user.full_name);
  const [role, setRole] = useState(user.role);
  const [validationError, setValidationError] = useState('');
  const update = useMutation({
    mutationFn: async (changes: Pick<User, 'full_name' | 'role'>) =>
      userSchema.parse(
        await request(`/admin/users/${user.id}`, {
          method: 'PATCH',
          body: JSON.stringify(changes),
        }),
      ),
    onSuccess: () => {
      notify('User updated.');
      void refreshUsers();
    },
  });
  const error = validationError || errorMessage(update.error, 'Could not update user.');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || name.trim().length > 120) {
      update.reset();
      setValidationError('Enter a name up to 120 characters.');
      return;
    }
    setValidationError('');
    update.mutate({ full_name: name.trim(), role });
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor={`user-name-${user.id}`}>Name</label>
      <input
        id={`user-name-${user.id}`}
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={120}
      />
      <label htmlFor={`user-role-${user.id}`}>Role</label>
      <select
        id={`user-role-${user.id}`}
        value={role}
        disabled={isSelf}
        onChange={(event) => setRole(event.target.value === 'admin' ? 'admin' : 'editor')}
      >
        <option value="editor">Editor</option>
        <option value="admin">Admin</option>
      </select>
      <button type="submit" disabled={update.isPending}>
        Save
      </button>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function UsersPage() {
  const { session, request } = useAuth();
  const notify = useToast();
  const refreshUsers = useRefreshAdminList('/admin/users');
  const { page: currentPage, setPage, query } = useAdminList('/admin/users', userPageSchema);
  const { data } = query;
  const [target, setTarget] = useState<User | null>(null);
  const currentUserId = session.status === 'authenticated' ? session.user.id : null;
  const error = errorMessage(query.error, 'Could not load records.');
  const toggleActive = useMutation({
    mutationFn: (user: User) =>
      request(`/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !user.is_active }),
      }),
    onSuccess: (_result, user) => {
      notify(user.is_active ? 'User deactivated.' : 'User reactivated.');
      setTarget(null);
      void refreshUsers();
    },
  });

  return (
    <>
      <h1>Users</h1>
      <h2>Create user</h2>
      <CreateUser onCreated={() => setPage(1)} />
      <h2>Staff accounts</h2>
      {error && (
        <p role="alert">
          {error}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {!data && !error && <p role="status">Loading users...</p>}
      {data && (
        <DataTable
          rows={data.items}
          rowKey={(user) => user.id}
          page={currentPage}
          limit={data.limit}
          total={data.total}
          onPageChange={setPage}
          columns={[
            { label: 'Email', render: (user) => user.email },
            {
              label: 'Account',
              render: (user) => (
                <EditUser
                  key={`${user.id}-${user.full_name}-${user.role}`}
                  user={user}
                  isSelf={user.id === currentUserId}
                />
              ),
            },
            { label: 'Status', render: (user) => (user.is_active ? 'Active' : 'Inactive') },
            {
              label: 'Actions',
              render: (user) => (
                <button
                  type="button"
                  disabled={user.id === currentUserId}
                  onClick={() => {
                    toggleActive.reset();
                    setTarget(user);
                  }}
                >
                  {user.is_active ? 'Deactivate' : 'Reactivate'}
                </button>
              ),
            },
          ]}
        />
      )}
      <ConfirmDialog
        open={target !== null}
        title={target?.is_active ? 'Deactivate user?' : 'Reactivate user?'}
        description={
          target?.is_active
            ? 'This user will no longer be able to sign in.'
            : 'This user will be able to sign in again.'
        }
        error={errorMessage(toggleActive.error, 'Could not update user.')}
        busy={toggleActive.isPending}
        onConfirm={() => {
          if (target) toggleActive.mutate(target);
        }}
        onCancel={() => setTarget(null)}
      />
    </>
  );
}
