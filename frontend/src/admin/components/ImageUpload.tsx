// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../authContext';
import { errorMessage } from '../errorMessage';
import { type Media, mediaSchema, presignSchema } from '../schemas';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];
const MAX_SIZE = 5 * 1024 * 1024;

export function ImageUpload({ onUploaded }: { onUploaded: (media: Media) => void }) {
  const { request } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState('');
  const [preview, setPreview] = useState('');
  const [validationError, setValidationError] = useState('');

  const active = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => () => active.current?.abort(), []);

  const upload = useMutation({
    mutationFn: async (input: { file: File; altText: string; signal: AbortSignal }) => {
      const { file, altText, signal } = input;
      const signed = presignSchema.parse(
        await request('/admin/media/presign', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, content_type: file.type, size: file.size }),
          signal,
        }),
      );
      const uploaded = await fetch(signed.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
        signal,
      });
      if (!uploaded.ok) throw new Error(`Image upload failed (${uploaded.status}).`);
      return mediaSchema.parse(
        await request('/admin/media', {
          method: 'POST',
          body: JSON.stringify({ key: signed.key, alt_text: altText }),
          signal,
        }),
      );
    },
  });
  const busy = upload.isPending;
  const error = validationError || errorMessage(upload.error, 'Image upload failed.');

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file || !TYPES.includes(file.type) || file.size <= 0 || file.size > MAX_SIZE) {
      upload.reset();
      setValidationError('Choose a JPEG, PNG, WebP, SVG, or GIF image up to 5 MiB.');
      return;
    }
    if (!alt.trim() || alt.trim().length > 255) {
      upload.reset();
      setValidationError('Provide alt text between 1 and 255 characters.');
      return;
    }
    setValidationError('');
    active.current = new AbortController();
    // Per-call callbacks are skipped if the form unmounts before the upload settles.
    upload.mutate(
      { file, altText: alt.trim(), signal: active.current.signal },
      {
        onSuccess: (media) => {
          onUploaded(media);
          setFile(null);
          setPreview('');
          setAlt('');
          form.reset();
        },
      },
    );
  }

  return (
    <form onSubmit={submit}>
      <div className="admin-field">
        <label htmlFor="image-upload-file">Image</label>
        <input
          id="image-upload-file"
          type="file"
          accept={TYPES.join(',')}
          disabled={busy}
          onChange={(event) => {
            const selected = event.target.files?.[0] ?? null;
            setFile(selected);
            setPreview(selected ? URL.createObjectURL(selected) : '');
          }}
        />
      </div>
      {preview && <img className="admin-preview" src={preview} alt="Selected image preview" />}
      <div className="admin-field">
        <label htmlFor="image-upload-alt">Alt text</label>
        <input
          id="image-upload-alt"
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
          maxLength={255}
          disabled={busy}
        />
      </div>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? 'Uploading...' : 'Upload image'}
      </button>
    </form>
  );
}
