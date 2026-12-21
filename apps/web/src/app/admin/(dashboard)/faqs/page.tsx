'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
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

interface Faq {
  id: string;
  question: string;
  answer: string;
  isPublished: boolean;
  sortOrder: number;
}

/** CMS-004 (AM-14): questions shown on the contact page, in this order. */
export default function FaqsPage() {
  const { can } = useSession();
  const { data, setData, error, loading, reload } = useAdminData<Faq[]>(
    can('SUPER_ADMIN') ? '/admin/faqs' : null,
  );
  const action = useAction();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState({ question: '', answer: '', isPublished: true });

  if (!can('SUPER_ADMIN')) return <Notice tone="error">Only a Super Admin can change FAQs.</Notice>;
  if (loading && !data) return <Loading />;
  if (error || !data)
    return <Notice tone="error">{error?.message ?? 'Could not load FAQs'}</Notice>;

  const open = (faq?: Faq) => {
    setEditing(faq?.id ?? 'new');
    setDraft(
      faq
        ? { question: faq.question, answer: faq.answer, isPublished: faq.isPublished }
        : { question: '', answer: '', isPublished: true },
    );
  };
  async function save(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() =>
      editing === 'new'
        ? adminPost('/admin/faqs', draft)
        : adminPatch(`/admin/faqs/${editing}`, draft),
    );
    if (result) {
      setEditing(null);
      reload();
    }
  }
  const move = async (from: number, to: number) => {
    const ids = data.map((f) => f.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    const result = await action.run(() => adminPatch<Faq[]>('/admin/faqs/reorder', { ids }));
    if (result) setData(result.data);
  };

  const form = (
    <form onSubmit={save} className="flex flex-col gap-3 rounded-lg bg-surface-sky/70 p-4">
      <Field label="Question" required error={action.error?.fieldError('question')}>
        <input
          required
          maxLength={255}
          value={draft.question}
          onChange={(e) => setDraft({ ...draft, question: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Field label="Answer" required error={action.error?.fieldError('answer')}>
        <textarea
          required
          rows={4}
          maxLength={4000}
          value={draft.answer}
          onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
          className={inputClass}
        />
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
        title="FAQs"
        description="Answers to common questions, shown on the contact page."
        actions={
          editing !== 'new' && (
            <Button variant="primary" onClick={() => open()}>
              Add a question
            </Button>
          )
        }
      />
      <ErrorNotice error={action.error} />
      {editing === 'new' && <Card title="New question">{form}</Card>}
      {data.length === 0 && editing !== 'new' && (
        <p className="text-body text-ink-muted">No questions yet.</p>
      )}
      <ol className="flex flex-col gap-3">
        {data.map((faq, index) => (
          <li key={faq.id}>
            <Card>
              {editing === faq.id ? (
                form
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex max-w-prose flex-col gap-1">
                    <p className="text-title">
                      {faq.question} {!faq.isPublished && <Badge>Hidden</Badge>}
                    </p>
                    <p className="text-body whitespace-pre-line text-ink-muted">{faq.answer}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      aria-label="Move up"
                      disabled={action.busy || index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowUp aria-hidden size={14} />
                    </Button>
                    <Button
                      size="sm"
                      aria-label="Move down"
                      disabled={action.busy || index === data.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowDown aria-hidden size={14} />
                    </Button>
                    <Button size="sm" onClick={() => open(faq)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={action.busy}
                      onClick={async () => {
                        if (
                          window.confirm('Delete this question?') &&
                          (await action.run(() => adminDelete(`/admin/faqs/${faq.id}`)))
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
      </ol>
    </>
  );
}
