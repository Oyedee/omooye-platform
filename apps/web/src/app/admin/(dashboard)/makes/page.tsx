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
} from '@/components/admin/ui';
import { adminPatch, adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import type { Make, Model } from '@/lib/admin/types';
import { useAction, useAdminData } from '@/lib/admin/use-api';

/** ADM-009 / VEH-014. A model always belongs to its make (BR-021). */
export default function MakesPage() {
  const { can } = useSession();
  const canEdit = can('SUPER_ADMIN');
  const { data, error, loading, reload } = useAdminData<Make[]>('/admin/makes');
  const action = useAction();
  const [newMake, setNewMake] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [newModel, setNewModel] = useState('');

  async function run(request: () => Promise<unknown>) {
    const result = await action.run(request);
    if (result) reload();
    return result;
  }

  async function addMake(event: FormEvent) {
    event.preventDefault();
    if (await run(() => adminPost('/admin/makes', { name: newMake }))) setNewMake('');
  }

  async function addModel(event: FormEvent, makeId: string) {
    event.preventDefault();
    if (await run(() => adminPost('/admin/models', { makeId, name: newModel }))) setNewModel('');
  }

  const rename = (kind: 'makes' | 'models', item: Make | Model) => {
    const name = window.prompt(`New name for ${item.name}`, item.name)?.trim();
    if (name && name !== item.name)
      void run(() => adminPatch(`/admin/${kind}/${item.id}`, { name }));
  };
  const toggle = (kind: 'makes' | 'models', item: Make | Model) =>
    run(() => adminPatch(`/admin/${kind}/${item.id}`, { isActive: !item.isActive }));

  return (
    <>
      <PageHeader
        title="Makes and models"
        description="Inactive makes and models are hidden from forms and the website; vehicles that use them keep them."
      />
      {!canEdit && <Notice tone="warning">Only a Super Admin can change makes and models.</Notice>}
      <ErrorNotice error={action.error} />
      {canEdit && (
        <Card title="Add a make">
          <form onSubmit={addMake} className="flex flex-wrap items-end gap-3">
            <Field
              label="Make"
              required
              error={action.error?.fieldError('name')}
              className="min-w-64 flex-1"
            >
              <input
                required
                value={newMake}
                onChange={(e) => setNewMake(e.target.value)}
                className={inputClass}
                placeholder="Mercedes-Benz"
              />
            </Field>
            <Button type="submit" variant="primary" disabled={action.busy}>
              Add make
            </Button>
          </form>
        </Card>
      )}
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <Notice tone="error">{error.message}</Notice>
      ) : (
        <ul className="flex flex-col gap-2">
          {data?.map((make) => (
            <li key={make.id} className="rounded-lg border border-border bg-surface-raised">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <button
                  type="button"
                  aria-expanded={open === make.id}
                  onClick={() => {
                    setOpen(open === make.id ? null : make.id);
                    setNewModel('');
                  }}
                  className="flex items-center gap-3 text-left"
                >
                  <span className="text-title">{make.name}</span>
                  <span className="text-body-sm text-ink-muted">
                    {make.models.length} models · {make.vehicleCount} vehicles
                  </span>
                  {!make.isActive && <Badge>Inactive</Badge>}
                </button>
                {canEdit && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => rename('makes', make)}>
                      Rename
                    </Button>
                    <Button
                      size="sm"
                      variant={make.isActive ? 'danger' : 'outline'}
                      onClick={() => toggle('makes', make)}
                    >
                      {make.isActive ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  </div>
                )}
              </div>
              {open === make.id && (
                <div className="flex flex-col gap-3 border-t border-border p-4">
                  <ul className="flex flex-col divide-y divide-border">
                    {make.models.map((model) => (
                      <li
                        key={model.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <span className="text-body">
                          {model.name}{' '}
                          <span className="text-body-sm text-ink-muted">
                            ({model.vehicleCount} vehicles)
                          </span>{' '}
                          {!model.isActive && <Badge>Inactive</Badge>}
                        </span>
                        {canEdit && (
                          <span className="flex gap-2">
                            <Button size="sm" onClick={() => rename('models', model)}>
                              Rename
                            </Button>
                            <Button
                              size="sm"
                              variant={model.isActive ? 'danger' : 'outline'}
                              onClick={() => toggle('models', model)}
                            >
                              {model.isActive ? 'Deactivate' : 'Reactivate'}
                            </Button>
                          </span>
                        )}
                      </li>
                    ))}
                    {make.models.length === 0 && (
                      <li className="py-2 text-body-sm text-ink-muted">No models yet.</li>
                    )}
                  </ul>
                  {canEdit && (
                    <form
                      onSubmit={(e) => addModel(e, make.id)}
                      className="flex flex-wrap items-end gap-3"
                    >
                      <Field label={`New ${make.name} model`} className="min-w-64 flex-1">
                        <input
                          required
                          value={newModel}
                          onChange={(e) => setNewModel(e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Button type="submit" variant="navy" disabled={action.busy}>
                        Add model
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
