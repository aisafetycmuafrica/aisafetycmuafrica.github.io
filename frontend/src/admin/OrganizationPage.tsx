// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { useAuth } from './authContext';
import { FormField } from './components/FormField';
import { MarkdownEditor } from './components/MarkdownEditor';
import { MediaSelector } from './components/MediaSelector';
import { useToast } from './components/toastContext';
import { errorMessage } from './errorMessage';
import { applyApiFieldErrors, mediaFieldError } from './formErrors';
import {
  type MediaSelection,
  type Organization,
  type OrganizationFields,
  organizationFormSchema,
  organizationSchema,
} from './organizationSchemas';

function OrganizationForm({ initial }: { initial: Organization }) {
  const { request } = useAuth();
  const notify = useToast();
  const queryClient = useQueryClient();
  const [logo, setLogo] = useState<MediaSelection | null>(initial.logo);
  const [uploadOpen, setUploadOpen] = useState(false);
  const form = useForm<OrganizationFields>({
    resolver: zodResolver(organizationFormSchema),
    defaultValues: initial,
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'social_links' });
  const save = useMutation({
    mutationFn: async (values: OrganizationFields) =>
      organizationSchema.parse(
        await request('/admin/organization', {
          method: 'PUT',
          body: JSON.stringify({
            ...values,
            social_links: values.social_links.map((link, index) => ({
              ...link,
              sort_order: index,
            })),
            logo_media_id: logo?.id ?? null,
          }),
        }),
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'organization'], updated);
      form.reset(updated);
      setLogo(updated.logo);
      notify('Organization updated.');
    },
    onError: (error) =>
      applyApiFieldErrors(error, form.setError, [
        'name',
        'full_name',
        'tagline',
        'mission',
        'about',
        'contact_email',
        'location',
        'seo_description',
        ...fields.flatMap((_, index) => [
          `social_links.${index}.platform` as const,
          `social_links.${index}.url` as const,
        ]),
      ]),
  });
  const errors = form.formState.errors;

  return (
    <>
      <form
        onSubmit={form.handleSubmit((values) => {
          if (!uploadOpen && !save.isPending) save.mutate(values);
        })}
        noValidate
      >
        <FormField label="Name" registration={form.register('name')} error={errors.name?.message} />
        <FormField
          label="Full name"
          registration={form.register('full_name')}
          error={errors.full_name?.message}
        />
        <FormField
          label="Tagline"
          registration={form.register('tagline')}
          error={errors.tagline?.message}
        />
        <Controller
          name="mission"
          control={form.control}
          render={({ field }) => (
            <MarkdownEditor
              label="Mission"
              value={field.value}
              onChange={field.onChange}
              error={errors.mission?.message}
            />
          )}
        />
        <Controller
          name="about"
          control={form.control}
          render={({ field }) => (
            <MarkdownEditor
              label="About"
              value={field.value}
              onChange={field.onChange}
              error={errors.about?.message}
            />
          )}
        />
        <FormField
          label="Contact email"
          type="email"
          registration={form.register('contact_email')}
          error={errors.contact_email?.message}
        />
        <FormField
          label="Location"
          registration={form.register('location')}
          error={errors.location?.message}
        />
        <FormField
          label="SEO description"
          registration={form.register('seo_description')}
          error={errors.seo_description?.message}
        />
        <h2>Social links</h2>
        {fields.map((field, index) => (
          <fieldset key={field.id}>
            <legend>Social link {index + 1}</legend>
            <FormField
              label="Platform"
              registration={form.register(`social_links.${index}.platform`)}
              error={errors.social_links?.[index]?.platform?.message}
            />
            <FormField
              label="URL"
              type="url"
              registration={form.register(`social_links.${index}.url`)}
              error={errors.social_links?.[index]?.url?.message}
            />
            <button type="button" onClick={() => remove(index)}>
              Remove social link
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() => append({ platform: '', url: '', sort_order: fields.length })}
        >
          Add social link
        </button>
        {save.error && (
          <p className="admin-error" role="alert">
            {errorMessage(save.error, 'Could not save organization.')}
          </p>
        )}
        <div className="admin-actions">
          <button type="submit" disabled={save.isPending || uploadOpen}>
            {save.isPending ? 'Saving...' : 'Save organization'}
          </button>
        </div>
      </form>
      <MediaSelector
        label="Logo"
        disabled={save.isPending}
        value={logo}
        onUploadStateChange={setUploadOpen}
        error={mediaFieldError(save.error)}
        onChange={(value) => {
          setLogo(value);
          save.reset();
        }}
      />
      <p>Save the organization after selecting or removing its logo.</p>
    </>
  );
}

export function OrganizationPage() {
  const { request } = useAuth();
  const query = useQuery({
    queryKey: ['admin', 'organization'],
    queryFn: async ({ signal }) =>
      organizationSchema.parse(await request('/organization', { signal })),
  });
  return (
    <>
      <h1>Organization</h1>
      {query.isPending && <p role="status">Loading organization...</p>}
      {query.isError && (
        <p role="alert">
          {errorMessage(query.error, 'Could not load organization.')}{' '}
          <button type="button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {query.data && <OrganizationForm initial={query.data} />}
    </>
  );
}
