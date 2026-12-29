// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ApiError } from '../api/client';
import { useAuth } from './authContext';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DataTable } from './components/DataTable';
import { FormField } from './components/FormField';
import { MarkdownEditor } from './components/MarkdownEditor';
import { MediaSelector } from './components/MediaSelector';
import { useToast } from './components/toastContext';
import { errorMessage } from './errorMessage';
import { applyApiFieldErrors, mediaFieldError } from './formErrors';
import {
  type MediaSelection,
  type Program,
  type ProgramFields,
  programFormSchema,
  programSchema,
} from './organizationSchemas';
import { pageSchema } from './schemas';
import { useAdminList, useRefreshAdminList } from './useAdminList';

const programsSchema = pageSchema(programSchema);
const empty: ProgramFields = {
  title: '',
  slug: '',
  level: '',
  status_label: '',
  status_tone: 'upcoming',
  summary: '',
  body: '',
  apply_url: '',
};

function ProgramForm({ initial, onDone }: { initial: Program | null; onDone: () => void }) {
  const { request } = useAuth();
  const notify = useToast();
  const refresh = useRefreshAdminList('/admin/programs');
  const [cover, setCover] = useState<MediaSelection | null>(initial?.cover ?? null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const form = useForm<ProgramFields>({
    resolver: zodResolver(programFormSchema),
    defaultValues: initial ? { ...initial, apply_url: initial.apply_url ?? '' } : empty,
  });
  const save = useMutation({
    mutationFn: async (values: ProgramFields) => {
      const { slug, ...other } = values;
      return programSchema.parse(
        await request(initial ? `/admin/programs/${initial.id}` : '/admin/programs', {
          method: initial ? 'PATCH' : 'POST',
          body: JSON.stringify({
            ...other,
            ...(slug.trim() ? { slug } : {}),
            apply_url: values.apply_url || null,
            cover_media_id: cover?.id ?? null,
          }),
        }),
      );
    },
    onSuccess: async () => {
      notify(initial ? 'Program updated.' : 'Program created.');
      await refresh();
      onDone();
    },
    onError: (error) => {
      applyApiFieldErrors(error, form.setError, [
        'title',
        'slug',
        'level',
        'status_label',
        'status_tone',
        'summary',
        'body',
        'apply_url',
      ]);
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        error.message === 'Slug already exists'
      ) {
        form.setError('slug', { type: 'server', message: error.message });
      }
    },
  });
  const errors = form.formState.errors;
  return (
    <section>
      <h2>{initial ? 'Edit program' : 'Create program'}</h2>
      <form
        onSubmit={form.handleSubmit((values) => {
          if (uploadOpen || save.isPending) return;
          if (initial && !values.slug.trim()) {
            form.setError('slug', { type: 'validate', message: 'Enter a slug.' });
            return;
          }
          save.mutate(values);
        })}
        noValidate
      >
        <FormField
          label="Title"
          registration={form.register('title')}
          error={errors.title?.message}
        />
        <FormField
          label={initial ? 'Slug' : 'Slug (optional)'}
          registration={form.register('slug')}
          error={errors.slug?.message}
        />
        <FormField
          label="Level"
          registration={form.register('level')}
          error={errors.level?.message}
        />
        <FormField
          label="Status label"
          registration={form.register('status_label')}
          error={errors.status_label?.message}
        />
        <div className="admin-field">
          <label htmlFor="program-tone">Status tone</label>
          <select
            id="program-tone"
            {...form.register('status_tone')}
            aria-invalid={Boolean(errors.status_tone)}
            aria-describedby={errors.status_tone ? 'program-tone-error' : undefined}
          >
            <option value="open">Open</option>
            <option value="upcoming">Upcoming</option>
            <option value="closed">Closed</option>
          </select>
          {errors.status_tone && (
            <p id="program-tone-error" className="admin-error" role="alert">
              {errors.status_tone.message}
            </p>
          )}
        </div>
        <FormField
          label="Summary"
          registration={form.register('summary')}
          error={errors.summary?.message}
        />
        <Controller
          name="body"
          control={form.control}
          render={({ field }) => (
            <MarkdownEditor
              label="Body"
              value={field.value}
              onChange={field.onChange}
              error={errors.body?.message}
            />
          )}
        />
        <FormField
          label="Apply URL"
          registration={form.register('apply_url')}
          error={errors.apply_url?.message}
        />
        {save.error && (
          <p className="admin-error" role="alert">
            {errorMessage(save.error, 'Could not save program.')}
          </p>
        )}
        <div className="admin-actions">
          <button type="submit" disabled={save.isPending || uploadOpen}>
            {save.isPending ? 'Saving...' : 'Save program'}
          </button>
          <button type="button" disabled={save.isPending} onClick={onDone}>
            Cancel
          </button>
        </div>
      </form>
      <MediaSelector
        label="Cover"
        disabled={save.isPending}
        value={cover}
        onUploadStateChange={setUploadOpen}
        error={mediaFieldError(save.error)}
        onChange={(value) => {
          setCover(value);
          save.reset();
        }}
      />
      <p>Save the program after selecting or removing its cover.</p>
    </section>
  );
}

export function ProgramsPage() {
  const { request, session } = useAuth();
  const notify = useToast();
  const refresh = useRefreshAdminList('/admin/programs');
  const { page, setPage, query } = useAdminList('/admin/programs', programsSchema);
  const [editing, setEditing] = useState<Program | 'new' | null>(null);
  const [target, setTarget] = useState<Program | null>(null);
  const changeStatus = useMutation({
    mutationFn: (program: Program) =>
      request(
        `/admin/programs/${program.id}/${program.status === 'draft' ? 'publish' : 'unpublish'}`,
        { method: 'POST' },
      ),
    onSuccess: async () => {
      notify('Program status updated.');
      await refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => request(`/admin/programs/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      setTarget(null);
      notify('Program deleted.');
      if (query.data?.items.length === 1 && page > 1) setPage(page - 1);
      await refresh();
    },
  });
  const busy = editing !== null || changeStatus.isPending || remove.isPending;
  return (
    <>
      <h1>Programs</h1>
      <button type="button" disabled={busy} onClick={() => setEditing('new')}>
        Create program
      </button>
      {editing && (
        <ProgramForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}
      {query.isPending && <p role="status">Loading programs...</p>}
      {query.isError && (
        <p role="alert">
          {errorMessage(query.error, 'Could not load programs.')}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {changeStatus.error && (
        <p role="alert">{errorMessage(changeStatus.error, 'Could not change status.')}</p>
      )}
      {query.data && (
        <DataTable
          rows={query.data.items}
          rowKey={(program) => program.id}
          page={page}
          limit={query.data.limit}
          total={query.data.total}
          onPageChange={setPage}
          columns={[
            { label: 'Title', render: (program) => program.title },
            { label: 'Status', render: (program) => program.status },
            {
              label: 'Actions',
              render: (program) => (
                <div className="admin-actions">
                  <button type="button" disabled={busy} onClick={() => setEditing(program)}>
                    Edit {program.title}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeStatus.mutate(program)}
                  >
                    {program.status === 'draft' ? 'Publish' : 'Unpublish'} {program.title}
                  </button>
                  {session.status === 'authenticated' && session.user.role === 'admin' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        remove.reset();
                        setTarget(program);
                      }}
                    >
                      Delete {program.title}
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}
      <ConfirmDialog
        open={target !== null}
        title="Delete program?"
        description="This removes the program."
        error={errorMessage(remove.error, 'Could not delete program.')}
        busy={remove.isPending}
        onConfirm={() => {
          if (target) remove.mutate(target.id);
        }}
        onCancel={() => setTarget(null)}
      />
    </>
  );
}
