// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from './authContext';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DataTable } from './components/DataTable';
import { ImageUpload } from './components/ImageUpload';
import { useToast } from './components/toastContext';
import { errorMessage } from './errorMessage';
import { type Media, mediaSchema, pageSchema } from './schemas';
import { useAdminList, useRefreshAdminList } from './useAdminList';

const schema = pageSchema(mediaSchema);

function EditAlt({ media }: { media: Media }) {
  const { request } = useAuth();
  const notify = useToast();
  const refreshList = useRefreshAdminList('/admin/media');
  const [value, setValue] = useState(media.alt_text);
  const [validationError, setValidationError] = useState('');
  const update = useMutation({
    mutationFn: (altText: string) =>
      request(`/admin/media/${media.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ alt_text: altText }),
      }),
    onSuccess: () => {
      notify('Alt text updated.');
      void refreshList();
    },
  });
  const error = validationError || errorMessage(update.error, 'Could not update alt text.');

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!value.trim() || value.trim().length > 255) {
      update.reset();
      setValidationError('Provide alt text between 1 and 255 characters.');
      return;
    }
    setValidationError('');
    update.mutate(value.trim());
  }
  return (
    <form onSubmit={save}>
      <label htmlFor={`alt-${media.id}`}>Alt text</label>
      <input
        id={`alt-${media.id}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={255}
      />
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

export function MediaPage() {
  const { session, request } = useAuth();
  const notify = useToast();
  const { page, setPage, query } = useAdminList('/admin/media', schema);
  const { data } = query;
  const [target, setTarget] = useState<Media | null>(null);
  const isAdmin = session.status === 'authenticated' && session.user.role === 'admin';
  const error = errorMessage(query.error, 'Could not load records.');
  const refreshList = useRefreshAdminList('/admin/media');
  const remove = useMutation({
    mutationFn: (id: number) => request(`/admin/media/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setTarget(null);
      notify('Image deleted.');
      if (data?.items.length === 1 && page > 1) setPage(page - 1);
      void refreshList();
    },
  });

  return (
    <>
      <h1>Media library</h1>
      <h2>Upload image</h2>
      <ImageUpload
        onUploaded={() => {
          notify('Image uploaded.');
          setPage(1);
          void refreshList();
        }}
      />
      <h2>Images</h2>
      {error && (
        <p role="alert">
          {error}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {!data && !error && <p role="status">Loading images...</p>}
      {data && (
        <DataTable
          rows={data.items}
          rowKey={(media) => media.id}
          page={page}
          limit={data.limit}
          total={data.total}
          onPageChange={setPage}
          columns={[
            {
              label: 'Image',
              render: (media) => (
                <img className="admin-preview" src={media.url} alt={media.alt_text} />
              ),
            },
            {
              label: 'Description',
              render: (media) => <EditAlt key={`${media.id}-${media.alt_text}`} media={media} />,
            },
            {
              label: 'Actions',
              render: (media) =>
                isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      remove.reset();
                      setTarget(media);
                    }}
                  >
                    Delete
                  </button>
                ) : null,
            },
          ]}
        />
      )}
      <ConfirmDialog
        open={target !== null}
        title="Delete image?"
        description="This removes the public image and cannot be undone."
        error={errorMessage(remove.error, 'Could not delete image.')}
        busy={remove.isPending}
        onConfirm={() => {
          if (target) remove.mutate(target.id);
        }}
        onCancel={() => setTarget(null)}
      />
    </>
  );
}
