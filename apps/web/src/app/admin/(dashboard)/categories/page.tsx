'use client';

import { type FormEvent, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  ErrorNotice,
  Field,
  inputClass,
  Loading,
  Notice,
  PageHeader,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { adminDelete, adminPatch, adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import type { Category } from '@/lib/admin/types';
import { useAction, useAdminData } from '@/lib/admin/use-api';

/** ADM-008 / VEH-013. Categories are deactivated, never deleted, so vehicles keep theirs. */
export default function CategoriesPage() {
  const { can } = useSession();
  const canEdit = can('SUPER_ADMIN');
  const { data, error, loading, reload } = useAdminData<Category[]>('/admin/categories');
  const action = useAction();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: '', description: '' });

  async function create(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() =>
      adminPost('/admin/categories', { name, description: description || undefined }),
    );
    if (result) {
      setName('');
      setDescription('');
      reload();
    }
  }
  const change = async (id: string, body: Record<string, unknown>) => {
    const result = await action.run(() => adminPatch(`/admin/categories/${id}`, body));
    if (result) {
      setEditing(null);
      reload();
    }
  };

  return (
    <>
      <PageHeader
        title="Categories"
        description="The types of vehicle visitors browse by. The web address of a category never changes when you rename it."
      />
      {!canEdit && <Notice tone="warning">Only a Super Admin can change categories.</Notice>}
      <ErrorNotice error={action.error} />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <Notice tone="error">{error.message}</Notice>
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Description</th>
              <th className={th}>Vehicles</th>
              <th className={th}>Status</th>
              {canEdit && (
                <th className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {data?.map((c) =>
              editing === c.id ? (
                <tr key={c.id}>
                  <td className={td}>
                    <input
                      aria-label="Name"
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      className={inputClass}
                    />
                  </td>
                  <td className={td} colSpan={3}>
                    <input
                      aria-label="Description"
                      value={draft.description}
                      onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                      className={inputClass}
                    />
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <Button
                      size="sm"
                      variant="navy"
                      disabled={action.busy}
                      onClick={() =>
                        change(c.id, {
                          name: draft.name,
                          description: draft.description || undefined,
                        })
                      }
                    >
                      Save
                    </Button>{' '}
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </td>
                </tr>
              ) : (
                <tr key={c.id}>
                  <td className={td}>
                    <span className="font-semibold">{c.name}</span>
                    <span className="block font-mono text-caption text-ink-muted">
                      /categories/{c.slug}
                    </span>
                  </td>
                  <td className={td}>{c.description ?? '—'}</td>
                  <td className={`${td} tabular-nums`}>{c.vehicleCount}</td>
                  <td className={td}>
                    {c.isActive ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>}
                  </td>
                  {canEdit && (
                    <td className={`${td} whitespace-nowrap`}>
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditing(c.id);
                          setDraft({ name: c.name, description: c.description ?? '' });
                        }}
                      >
                        Edit
                      </Button>{' '}
                      {c.isActive ? (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={action.busy}
                          onClick={async () => {
                            if (
                              window.confirm(
                                `Deactivate ${c.name}? It leaves the website; its vehicles keep it.`,
                              )
                            ) {
                              if (await action.run(() => adminDelete(`/admin/categories/${c.id}`)))
                                reload();
                            }
                          }}
                        >
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={action.busy}
                          onClick={() => change(c.id, { isActive: true })}
                        >
                          Reactivate
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ),
            )}
          </tbody>
        </Table>
      )}
      {canEdit && (
        <Card title="Add a category">
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
            <Field label="Name" required error={action.error?.fieldError('name')}>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Description">
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Button type="submit" variant="primary" disabled={action.busy}>
              Add category
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
