import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, MapPin, DoorOpen, Pencil, Trash2, ArrowRight } from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { Property } from '../lib/types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { Field, Input, Textarea, Button } from '../components/Form';
import { useToast } from '../context/ToastContext';

export function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [form, setForm] = useState({ name: '', address: '', description: '' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  function load() {
    setLoading(true);
    endpoints.fetchProperties().then(setProperties).finally(() => setLoading(false));
  }

  useEffect(load, []);

  function openCreate() {
    setEditing(null);
    setForm({ name: '', address: '', description: '' });
    setModalOpen(true);
  }

  function openEdit(p: Property) {
    setEditing(p);
    setForm({ name: p.name, address: p.address || '', description: p.description || '' });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await endpoints.updateProperty(editing.id, form);
        toast.show('success', 'Property updated');
      } else {
        await endpoints.createProperty(form);
        toast.show('success', 'Property created', 'Synced to Google Sheets if connected.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast.show('error', 'Could not save property', err.response?.data?.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: Property) {
    if (!confirm(`Delete "${p.name}"? This also removes its rooms and tenants.`)) return;
    try {
      await endpoints.deleteProperty(p.id);
      toast.show('success', 'Property deleted');
      load();
    } catch (err: any) {
      toast.show('error', 'Could not delete property', err.response?.data?.error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">Properties</h1>
          <p className="text-sm text-ink-500 mt-1">Manage the buildings you rent out.</p>
        </div>
        <Button onClick={openCreate}><Plus size={16} /> Add Property</Button>
      </div>

      {loading ? (
        <p className="text-sm text-ink-500">Loading properties…</p>
      ) : properties.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-ink-700 font-medium">No properties yet</p>
          <p className="text-sm text-ink-500 mt-1 mb-4">Add your first property to start tracking rooms and tenants.</p>
          <Button onClick={openCreate} className="mx-auto"><Plus size={16} /> Add Property</Button>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {properties.map((p) => (
            <Card key={p.id} className="p-5 flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-display font-bold text-ink-900">{p.name}</h3>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(p)} className="text-ink-300 hover:text-ledger-700 p-1"><Pencil size={14} /></button>
                  <button onClick={() => handleDelete(p)} className="text-ink-300 hover:text-status-overdue p-1"><Trash2 size={14} /></button>
                </div>
              </div>
              {p.address && (
                <p className="flex items-center gap-1.5 text-sm text-ink-500 mb-1">
                  <MapPin size={13} /> {p.address}
                </p>
              )}
              <p className="flex items-center gap-1.5 text-sm text-ink-500 mb-4">
                <DoorOpen size={13} /> {p.roomCount ?? 0} rooms · {p.occupiedCount ?? 0} occupied
              </p>
              {p.description && <p className="text-sm text-ink-700 mb-4 line-clamp-2">{p.description}</p>}
              <Link
                to={`/properties/${p.id}`}
                className="mt-auto flex items-center gap-1.5 text-sm font-medium text-ledger-700 hover:underline"
              >
                View rooms <ArrowRight size={14} />
              </Link>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Property' : 'Add Property'}>
        <form onSubmit={handleSave}>
          <Field label="Property name">
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Mekong Residence" />
          </Field>
          <Field label="Address">
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street 271, Phnom Penh" />
          </Field>
          <Field label="Description">
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional notes about this property" />
          </Field>
          <div className="flex justify-end gap-2 mt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
