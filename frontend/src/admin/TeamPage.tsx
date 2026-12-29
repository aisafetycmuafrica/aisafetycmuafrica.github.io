// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from './authContext';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FormField } from './components/FormField';
import { MediaSelector } from './components/MediaSelector';
import { useToast } from './components/toastContext';
import { errorMessage } from './errorMessage';
import { applyApiFieldErrors, mediaFieldError } from './formErrors';
import {
  groupSchema,
  type MediaSelection,
  type TeamFields,
  type TeamMember,
  teamFormSchema,
  teamSchema,
} from './organizationSchemas';
import { pageSchema } from './schemas';
import { useRefreshAdminList } from './useAdminList';

const groups = groupSchema.options;
const teamPageSchema = pageSchema(teamSchema);
const empty: TeamFields = {
  name: '',
  role: '',
  group: 'core',
  bio: '',
  linkedin_url: '',
  github_url: '',
  website_url: '',
  is_open_position: false,
  is_visible: true,
};

function TeamForm({ initial, onDone }: { initial: TeamMember | null; onDone: () => void }) {
  const { request } = useAuth();
  const refresh = useRefreshAdminList('/admin/team');
  const notify = useToast();
  const [photo, setPhoto] = useState<MediaSelection | null>(initial?.photo ?? null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const form = useForm<TeamFields>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: initial
      ? {
          ...initial,
          linkedin_url: initial.linkedin_url ?? '',
          github_url: initial.github_url ?? '',
          website_url: initial.website_url ?? '',
        }
      : empty,
  });
  const save = useMutation({
    mutationFn: async (values: TeamFields) =>
      teamSchema.parse(
        await request(initial ? `/admin/team/${initial.id}` : '/admin/team', {
          method: initial ? 'PATCH' : 'POST',
          body: JSON.stringify({
            ...values,
            linkedin_url: values.linkedin_url || null,
            github_url: values.github_url || null,
            website_url: values.website_url || null,
            photo_media_id: photo?.id ?? null,
          }),
        }),
      ),
    onSuccess: async () => {
      notify(initial ? 'Team member updated.' : 'Team member created.');
      await refresh();
      onDone();
    },
    onError: (error) =>
      applyApiFieldErrors(error, form.setError, [
        'name',
        'role',
        'group',
        'bio',
        'linkedin_url',
        'github_url',
        'website_url',
        'is_open_position',
        'is_visible',
      ]),
  });
  const errors = form.formState.errors;
  return (
    <section>
      <h2>{initial ? 'Edit team member' : 'Create team member'}</h2>
      <form
        onSubmit={form.handleSubmit((values) => {
          if (!uploadOpen && !save.isPending) save.mutate(values);
        })}
        noValidate
      >
        <FormField label="Name" registration={form.register('name')} error={errors.name?.message} />
        <FormField label="Role" registration={form.register('role')} error={errors.role?.message} />
        <div className="admin-field">
          <label htmlFor="team-group">Group</label>
          <select
            id="team-group"
            {...form.register('group')}
            aria-invalid={Boolean(errors.group)}
            aria-describedby={errors.group ? 'team-group-error' : undefined}
          >
            {groups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
          {errors.group && (
            <p id="team-group-error" className="admin-error" role="alert">
              {errors.group.message}
            </p>
          )}
        </div>
        <div className="admin-field">
          <label htmlFor="team-bio">Biography</label>
          <textarea
            id="team-bio"
            {...form.register('bio')}
            aria-invalid={Boolean(errors.bio)}
            aria-describedby={errors.bio ? 'team-bio-error' : undefined}
          />
          {errors.bio && (
            <p id="team-bio-error" className="admin-error" role="alert">
              {errors.bio.message}
            </p>
          )}
        </div>
        <FormField
          label="LinkedIn URL"
          registration={form.register('linkedin_url')}
          error={errors.linkedin_url?.message}
        />
        <FormField
          label="GitHub URL"
          registration={form.register('github_url')}
          error={errors.github_url?.message}
        />
        <FormField
          label="Website URL"
          registration={form.register('website_url')}
          error={errors.website_url?.message}
        />
        <label>
          <input
            type="checkbox"
            {...form.register('is_open_position')}
            aria-invalid={Boolean(errors.is_open_position)}
            aria-describedby={errors.is_open_position ? 'team-open-error' : undefined}
          />{' '}
          Open position
        </label>
        {errors.is_open_position && (
          <p id="team-open-error" className="admin-error" role="alert">
            {errors.is_open_position.message}
          </p>
        )}
        <label>
          <input
            type="checkbox"
            {...form.register('is_visible')}
            aria-invalid={Boolean(errors.is_visible)}
            aria-describedby={errors.is_visible ? 'team-visible-error' : undefined}
          />{' '}
          Visible
        </label>
        {errors.is_visible && (
          <p id="team-visible-error" className="admin-error" role="alert">
            {errors.is_visible.message}
          </p>
        )}
        {save.error && (
          <p className="admin-error" role="alert">
            {errorMessage(save.error, 'Could not save team member.')}
          </p>
        )}
        <div className="admin-actions">
          <button type="submit" disabled={save.isPending || uploadOpen}>
            {save.isPending ? 'Saving...' : 'Save team member'}
          </button>
          <button type="button" onClick={onDone} disabled={save.isPending}>
            Cancel
          </button>
        </div>
      </form>
      <MediaSelector
        label="Photo"
        disabled={save.isPending}
        value={photo}
        onUploadStateChange={setUploadOpen}
        error={mediaFieldError(save.error)}
        onChange={(value) => {
          setPhoto(value);
          save.reset();
        }}
      />
      <p>Save the team member after selecting or removing their photo.</p>
    </section>
  );
}

export function TeamPage() {
  const { request, session } = useAuth();
  const notify = useToast();
  const refresh = useRefreshAdminList('/admin/team');
  const [group, setGroup] = useState('all');
  const [editing, setEditing] = useState<TeamMember | 'new' | null>(null);
  const [target, setTarget] = useState<TeamMember | null>(null);
  const query = useQuery({
    queryKey: ['admin', '/admin/team', 'all'],
    queryFn: async ({ signal }) => {
      const all: TeamMember[] = [];
      for (let page = 1; ; page++) {
        const result = teamPageSchema.parse(
          await request(`/admin/team?page=${page}&limit=100`, { signal }),
        );
        all.push(...result.items);
        if (all.length >= result.total) return all;
        if (!result.items.length) throw new Error('Team list changed while loading. Please retry.');
      }
    },
  });
  const update = useMutation({
    mutationFn: ({ id, visible }: { id: number; visible: boolean }) =>
      request(`/admin/team/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_visible: visible }),
      }),
    onSuccess: async () => {
      notify('Visibility updated.');
      await refresh();
    },
  });
  const reorder = useMutation({
    mutationFn: (items: { id: number; sort_order: number }[]) =>
      request('/admin/team/reorder', { method: 'PATCH', body: JSON.stringify(items) }),
    onSuccess: async () => {
      notify('Team order updated.');
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => request(`/admin/team/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setTarget(null);
      notify('Team member deleted.');
      await refresh();
    },
  });
  const rows = query.data ?? [];
  const visible = rows.filter((member) => group === 'all' || member.group === group);
  const busy = update.isPending || reorder.isPending || remove.isPending || editing !== null;
  function move(member: TeamMember, direction: number) {
    const position = visible.findIndex((item) => item.id === member.id);
    const neighbor = visible[position + direction];
    if (!neighbor) return;
    const ordered = [...rows];
    const from = ordered.findIndex((item) => item.id === member.id);
    const to = ordered.findIndex((item) => item.id === neighbor.id);
    [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
    reorder.mutate(ordered.map((item, index) => ({ id: item.id, sort_order: index })));
  }
  return (
    <>
      <h1>Team</h1>
      <button type="button" disabled={busy} onClick={() => setEditing('new')}>
        Create team member
      </button>
      {editing && (
        <TeamForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}
      <div className="admin-field">
        <label htmlFor="team-filter">Filter by group</label>
        <select id="team-filter" value={group} onChange={(event) => setGroup(event.target.value)}>
          <option value="all">All groups</option>
          {groups.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      {query.isPending && <p role="status">Loading team...</p>}
      {query.isError && (
        <p role="alert">
          {errorMessage(query.error, 'Could not load team.')}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {(update.error || reorder.error) && (
        <p role="alert">{errorMessage(update.error || reorder.error, 'Could not update team.')}</p>
      )}
      {query.data && visible.length === 0 && <p>No team members found.</p>}
      {visible.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Group</th>
                <th scope="col">Visibility</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((member, index) => (
                <tr key={member.id}>
                  <td>{member.name}</td>
                  <td>{member.group}</td>
                  <td>{member.is_visible ? 'Visible' : 'Hidden'}</td>
                  <td>
                    <div className="admin-actions">
                      <button type="button" disabled={busy} onClick={() => setEditing(member)}>
                        Edit {member.name}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          update.mutate({ id: member.id, visible: !member.is_visible })
                        }
                      >
                        {member.is_visible ? 'Hide' : 'Show'} {member.name}
                      </button>
                      <button
                        type="button"
                        disabled={busy || index === 0}
                        onClick={() => move(member, -1)}
                      >
                        Move {member.name} up
                      </button>
                      <button
                        type="button"
                        disabled={busy || index === visible.length - 1}
                        onClick={() => move(member, 1)}
                      >
                        Move {member.name} down
                      </button>
                      {session.status === 'authenticated' && session.user.role === 'admin' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            remove.reset();
                            setTarget(member);
                          }}
                        >
                          Delete {member.name}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={target !== null}
        title="Delete team member?"
        description="This removes the team member."
        error={errorMessage(remove.error, 'Could not delete team member.')}
        busy={remove.isPending}
        onConfirm={() => {
          if (target) remove.mutate(target.id);
        }}
        onCancel={() => setTarget(null)}
      />
    </>
  );
}
