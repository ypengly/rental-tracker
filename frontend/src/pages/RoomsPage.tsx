import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, DoorOpen } from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { Room, Property, RoomStatus } from '../lib/types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { Field, Input, Select, Button } from '../components/Form';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';

const STATUSES: RoomStatus[] = ['Available', 'Occupied', 'Maintenance'];

export function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterProperty, setFilterProperty] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [form, setForm] = useState({ propertyId: '', roomNumber: '', floor: '', monthlyRent: '', status: 'Available' as RoomStatus });
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  function load() {
    setLoading(true);
    Promise.all([
      endpoints.fetchRooms(filterProperty ? Number(filterProperty) : undefined),
      endpoints.fetchProperties(),
    ])
      .then(([r, p]) => {
        setRooms(r);
        setProperties(p);
      })
      .finally(() => setLoading(false));
  }

  useEffect(load, [filterProperty]);

  function openCreate() {
    setEditing(null);
    setForm({ propertyId: properties[0]?.id.toString() || '', roomNumber: '', floor: '', monthlyRent: '', status: 'Available' });
    setModalOpen(true);
  }

  function openEdit(r: Room) {
    setEditing(r);
    setForm({ propertyId: r.propertyId.toString(), roomNumber: r.roomNumber, floor: r.floor || '', monthlyRent: r.monthlyRent.toString(), status: r.status });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        propertyId: Number(form.propertyId),
        roomNumber: form.roomNumber,
        floor: form.floor || undefined,
        monthlyRent: Number(form.monthlyRent),
        status: form.status,
      };
      if (editing) {
        await endpoints.updateRoom(editing.id, payload);
        toast.show('success', 'Room updated');
      } else {
        await endpoints.createRoom(payload);
        toast.show('success', 'Room added', 'Synced to Google Sheets if connected.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast.show('error', 'Could not save room', err.response?.data?.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(r: Room) {
    if (!confirm(`Delete Room ${r.roomNumber}?`)) return;
    try {
      await endpoints.deleteRoom(r.id);
      toast.show('success', 'Room deleted');
      load();
    } catch (err: any) {
      toast.show('error', 'Could not delete room', err.response?.data?.error);
    }
  }

  async function quickStatusChange(r: Room, status: RoomStatus) {
    try {
      await endpoints.updateRoom(r.id, { status });
      toast.show('success', `Room ${r.roomNumber} marked ${status}`);
      load();
    } catch (err: any) {
      toast.show('error', 'Could not update status', err.response?.data?.error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">Rooms</h1>
          <p className="text-sm text-ink-500 mt-1">Track availability across all your properties.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filterProperty} onChange={(e) => setFilterProperty(e.target.value)} className="w-48">
            <option value="">All properties</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Button onClick={openCreate} disabled={properties.length === 0}><Plus size={16} /> Add Room</Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-ink-500">Loading rooms…</p>
      ) : properties.length === 0 ? (
        <Card className="p-10 text-center text-sm text-ink-500">Add a property first, then come back to add rooms.</Card>
      ) : rooms.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-ink-700 font-medium">No rooms yet</p>
          <Button onClick={openCreate} className="mx-auto mt-3"><Plus size={16} /> Add Room</Button>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {rooms.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-lg bg-ledger-100 text-ledger-700 flex items-center justify-center">
                    <DoorOpen size={16} />
                  </div>
                  <div>
                    <p className="font-display font-bold text-ink-900">Room {r.roomNumber}</p>
                    <p className="text-xs text-ink-500">{r.propertyName}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(r)} className="text-ink-300 hover:text-ledger-700 p-1"><Pencil size={13} /></button>
                  <button onClick={() => handleDelete(r)} className="text-ink-300 hover:text-status-overdue p-1"><Trash2 size={13} /></button>
                </div>
              </div>
              {r.floor && <p className="text-xs text-ink-500 mb-1">{r.floor}</p>}
              <p className="text-sm font-semibold text-ink-900 mb-2">${r.monthlyRent}/month</p>
              {r.tenant && <p className="text-xs text-ink-500 mb-2">Tenant: {r.tenant.fullName}</p>}
              <div className="flex items-center justify-between">
                <StatusBadge status={r.status} />
                <Select
                  value={r.status}
                  onChange={(e) => quickStatusChange(r, e.target.value as RoomStatus)}
                  className="!w-auto text-xs py-1"
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Room' : 'Add Room'}>
        <form onSubmit={handleSave}>
          <Field label="Property">
            <Select required value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value })}>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Room number">
            <Input required value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} placeholder="101" />
          </Field>
          <Field label="Floor">
            <Input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} placeholder="1st Floor" />
          </Field>
          <Field label="Monthly rent (USD)">
            <Input required type="number" min="0" step="0.01" value={form.monthlyRent} onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })} placeholder="150" />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RoomStatus })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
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
