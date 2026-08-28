import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Eye } from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { Tenant, Property, Room, TenantStatus } from '../lib/types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { Field, Input, Select, Button } from '../components/Form';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';

const emptyForm = {
  fullName: '', phone: '', email: '', referenceNo: '',
  propertyId: '', roomId: '', monthlyRent: '', moveInDate: '', leaseEndDate: '', status: 'Active' as TenantStatus,
};

export function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  function load() {
    setLoading(true);
    Promise.all([endpoints.fetchTenants(), endpoints.fetchProperties(), endpoints.fetchRooms()])
      .then(([t, p, r]) => { setTenants(t); setProperties(p); setRooms(r); })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm, propertyId: properties[0]?.id.toString() || '' });
    setModalOpen(true);
  }

  function openEdit(t: Tenant) {
    setEditing(t);
    setForm({
      fullName: t.fullName,
      phone: t.phone || '',
      email: t.email || '',
      referenceNo: t.referenceNo || '',
      propertyId: t.property.id.toString(),
      roomId: t.room?.id.toString() || '',
      monthlyRent: t.monthlyRent.toString(),
      moveInDate: t.moveInDate ? t.moveInDate.slice(0, 10) : '',
      leaseEndDate: t.leaseEndDate ? t.leaseEndDate.slice(0, 10) : '',
      status: t.status,
    });
    setModalOpen(true);
  }

  // Rooms available for the selected property: currently-vacant rooms, plus the tenant's own current room when editing.
  const roomOptions = rooms.filter(
    (r) => r.propertyId.toString() === form.propertyId && (r.status !== 'Occupied' || r.id.toString() === (editing?.room?.id.toString() || ''))
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName,
        phone: form.phone || undefined,
        email: form.email || undefined,
        referenceNo: form.referenceNo || undefined,
        propertyId: Number(form.propertyId),
        roomId: form.roomId ? Number(form.roomId) : null,
        monthlyRent: Number(form.monthlyRent),
        moveInDate: form.moveInDate || undefined,
        leaseEndDate: form.leaseEndDate || undefined,
        status: form.status,
      };
      if (editing) {
        await endpoints.updateTenant(editing.id, payload);
        toast.show('success', 'Tenant updated');
      } else {
        await endpoints.createTenant(payload);
        toast.show('success', 'Tenant added', 'Synced to Google Sheets if connected.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast.show('error', 'Could not save tenant', err.response?.data?.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(t: Tenant) {
    if (!confirm(`Delete tenant "${t.fullName}"? Their payment history will be removed too.`)) return;
    try {
      await endpoints.deleteTenant(t.id);
      toast.show('success', 'Tenant deleted');
      load();
    } catch (err: any) {
      toast.show('error', 'Could not delete tenant', err.response?.data?.error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">Tenants</h1>
          <p className="text-sm text-ink-500 mt-1">Everyone renting from you, active or past.</p>
        </div>
        <Button onClick={openCreate} disabled={properties.length === 0}><Plus size={16} /> Add Tenant</Button>
      </div>

      {loading ? (
        <p className="text-sm text-ink-500">Loading tenants…</p>
      ) : tenants.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-ink-700 font-medium">No tenants yet</p>
          <Button onClick={openCreate} className="mx-auto mt-3" disabled={properties.length === 0}><Plus size={16} /> Add Tenant</Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-paper">
                <tr className="text-left text-ink-500 border-b border-paper-border">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Room</th>
                  <th className="px-5 py-3 font-medium">Rent</th>
                  <th className="px-5 py-3 font-medium">Phone</th>
                  <th className="px-5 py-3 font-medium">Lease Ends</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id} className="border-b border-paper-border last:border-0 hover:bg-paper/50">
                    <td className="px-5 py-3 font-medium text-ink-900">{t.fullName}</td>
                    <td className="px-5 py-3 text-ink-500">{t.room ? `Room ${t.room.roomNumber}` : '—'}</td>
                    <td className="px-5 py-3 text-ink-900">${t.monthlyRent}</td>
                    <td className="px-5 py-3 text-ink-500">{t.phone || '—'}</td>
                    <td className="px-5 py-3 text-ink-500">{t.leaseEndDate ? new Date(t.leaseEndDate).toLocaleDateString('en-GB') : '—'}</td>
                    <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                    <td className="px-5 py-3">
                      <div className="flex gap-1 justify-end">
                        <Link to={`/tenants/${t.id}`} className="text-ink-300 hover:text-ledger-700 p-1"><Eye size={14} /></Link>
                        <button onClick={() => openEdit(t)} className="text-ink-300 hover:text-ledger-700 p-1"><Pencil size={14} /></button>
                        <button onClick={() => handleDelete(t)} className="text-ink-300 hover:text-status-overdue p-1"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Tenant' : 'Add Tenant'} width="max-w-lg">
        <form onSubmit={handleSave}>
          <div className="grid sm:grid-cols-2 gap-x-4">
            <Field label="Full name">
              <Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Sok Dara" />
            </Field>
            <Field label="Reference / ID number">
              <Input value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} placeholder="ID-00123" />
            </Field>
            <Field label="Phone">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="012 345 678" />
            </Field>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="tenant@email.com" />
            </Field>
            <Field label="Property">
              <Select required value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value, roomId: '' })}>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <Field label="Room">
              <Select value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
                <option value="">Unassigned</option>
                {roomOptions.map((r) => <option key={r.id} value={r.id}>Room {r.roomNumber}</option>)}
              </Select>
            </Field>
            <Field label="Monthly rent (USD)">
              <Input required type="number" min="0" step="0.01" value={form.monthlyRent} onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })} placeholder="150" />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TenantStatus })}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            </Field>
            <Field label="Move-in date">
              <Input type="date" value={form.moveInDate} onChange={(e) => setForm({ ...form, moveInDate: e.target.value })} />
            </Field>
            <Field label="Lease end date">
              <Input type="date" value={form.leaseEndDate} onChange={(e) => setForm({ ...form, leaseEndDate: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
