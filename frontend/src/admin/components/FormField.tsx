// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import type { HTMLInputTypeAttribute } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

export function FormField({
  label,
  registration,
  error,
  type = 'text',
  autoComplete,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
}) {
  const id = `field-${registration.name}`;
  return (
    <div className="admin-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...registration}
      />
      {error && (
        <p className="admin-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
