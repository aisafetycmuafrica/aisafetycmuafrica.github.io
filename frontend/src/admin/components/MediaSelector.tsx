// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useState } from 'react';
import type { MediaSelection } from '../organizationSchemas';
import { ImageUpload } from './ImageUpload';

/** Select a newly uploaded image or retain/remove the existing one. */
export function MediaSelector({
  label,
  value,
  onChange,
  onUploadStateChange,
  error,
  disabled = false,
}: {
  label: string;
  value: MediaSelection | null;
  onChange: (value: MediaSelection | null) => void;
  onUploadStateChange: (open: boolean) => void;
  error?: string;
  disabled?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  return (
    <section>
      <h3>{label}</h3>
      {value ? (
        <>
          <img className="admin-preview" src={value.url} alt={value.alt_text} />
          <button type="button" disabled={disabled} onClick={() => onChange(null)}>
            Remove {label.toLowerCase()}
          </button>
        </>
      ) : (
        <p>No image selected.</p>
      )}
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setUploading(!uploading);
          onUploadStateChange(!uploading);
        }}
      >
        {uploading ? 'Close upload' : `Upload ${label.toLowerCase()}`}
      </button>
      {uploading && (
        <ImageUpload
          onUploaded={(image) => {
            onChange(image);
            setUploading(false);
            onUploadStateChange(false);
          }}
        />
      )}
    </section>
  );
}
