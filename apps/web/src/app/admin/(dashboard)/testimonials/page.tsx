'use client';

import { Star } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  dateOnly,
  ErrorNotice,
  Field,
  inputClass,
  Loading,
  Notice,
  PageHeader,
} from '@/components/admin/ui';
import { adminDelete, adminPatch, adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import { useAction, useAdminData } from '@/lib/admin/use-api';

interface Testimonial {
  id: string;
  customerName: string;
  content: string;
  rating: number | null;
  isPublished: boolean;
  createdAt: string;
}

/** CMS-003: what customers said, shown on the homepage once published. */
export default function TestimonialsPage() {
  const { can } = useSession();
  const { data, error, loading, reload } = useAdminData<Testimonial[]>(
    can('SUPER_ADMIN') ? '/admin/testimonials' : null,
  );
  const action = useAction();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState({
    customerName: '',
    content: '',
    rating: '',
    isPublished: false,
  });

  if (!can('SUPER_ADMIN'))
    return <Notice tone="error">Only a Super Admin can change testimonials.</Notice>;
  if (loading && !data) return <Loading />;
  if (error || !data)
    return <Notice tone="error">{error?.message ?? 'Could not load testimonials'}</Notice>;

  const open = (t?: Testimonial) => {
    setEditing(t?.id ?? 'new');
    setDraft(
      t
        ? {
            customerName: t.customerName,
            content: t.content,
            rating: t.rating ? String(t.rating) : '',
            isPublished: t.isPublished,
          }
        : { customerName: '', content: '', rating: '', isPublished: false },
    );
  };
  async function save(event: FormEvent) {
    event.preventDefault();
    const body = { ...draft, rating: draft.rating ? Number(draft.rating) : null };
    const result = await action.run(() =>
      editing === 'new'
        ? adminPost('/admin/testimonials', body)
        : adminPatch(`/admin/testimonials/${editing}`, body),
    );
    if (result) {
      setEditing(null);
      reload();
    }
  }

  const form = (
    <form onSubmit={save} className="flex flex-col gap-3 rounded-md bg-surface-sky p-4">
      <Field
        label="Name to show"
        hint="As the customer agreed, for example “Chinedu, Lagos”."
        required
        error={action.error?.fieldError('customerName')}
      >
        <input
          required
          maxLength={150}
          value={draft.customerName}
          onChange={(e) => setDraft({ ...draft, customerName: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field label="What they said" required error={action.error?.fieldError('content')}>
        <textarea
          required
          rows={3}
          maxLength={1000}
          value={draft.content}
          onChange={(e) => setDraft({ ...draft, content: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field label="Stars" error={action.error?.fieldError('rating')}>
        <select
          value={draft.rating}
          onChange={(e) => setDraft({ ...draft, rating: e.target.value })}
          className={`${inputClass} max-w-40`}
        >
          <option value="">No rating</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} stars
            </option>
          ))}
        </select>
      </Field>
      <Checkbox
        label="Show on the website"
        checked={draft.isPublished}
        onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
      />
      <div className="flex gap-2">
        <Button type="submit" variant="navy" disabled={action.busy}>
          Save
        </Button>
        <Button variant="ghost" onClick={() => setEditing(null)}>
          Cancel
        </Button>
      </div>
    </form>
  );

  return (
    <>
      <PageHeader
        title="Testimonials"
        description="Publish only what customers agreed to share, under the name they chose."
        actions={
          editing !== 'new' && (
            <Button variant="primary" onClick={() => open()}>
              Add a testimonial
            </Button>
          )
        }
      />
      <ErrorNotice error={action.error} />
      {editing === 'new' && <Card title="New testimonial">{form}</Card>}
      {data.length === 0 && editing !== 'new' && (
        <p className="text-body text-ink-muted">No testimonials yet.</p>
      )}
      <ul className="flex flex-col gap-3">
        {data.map((t) => (
          <li key={t.id}>
            <Card>
              {editing === t.id ? (
                form
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <figure className="flex max-w-prose flex-col gap-1">
                    <blockquote className="text-body">&ldquo;{t.content}&rdquo;</blockquote>
                    <figcaption className="flex flex-wrap items-center gap-2 text-body-sm text-ink-muted">
                      {t.customerName}
                      {t.rating && (
                        <span
                          className="inline-flex items-center gap-0.5 text-warning"
                          aria-label={`${t.rating} stars`}
                        >
                          {Array.from({ length: t.rating }, (_, i) => (
                            <Star key={i} aria-hidden size={12} fill="currentColor" />
                          ))}
                        </span>
                      )}
                      · added {dateOnly(t.createdAt)}
                      {t.isPublished ? (
                        <Badge tone="success">Published</Badge>
                      ) : (
                        <Badge>Hidden</Badge>
                      )}
                    </figcaption>
                  </figure>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      disabled={action.busy}
                      onClick={async () => {
                        if (
                          await action.run(() =>
                            adminPatch(`/admin/testimonials/${t.id}`, {
                              isPublished: !t.isPublished,
                            }),
                          )
                        )
                          reload();
                      }}
                    >
                      {t.isPublished ? 'Hide' : 'Publish'}
                    </Button>
                    <Button size="sm" onClick={() => open(t)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={action.busy}
                      onClick={async () => {
                        if (
                          window.confirm('Delete this testimonial?') &&
                          (await action.run(() => adminDelete(`/admin/testimonials/${t.id}`)))
                        )
                          reload();
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
