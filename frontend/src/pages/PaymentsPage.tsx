import { useEffect, useState } from 'react';
import { Plus, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { Payment, Tenant, PaymentMethod, PaymentStatus } from '../lib/types';
import { Card } from '../components/Card';
import { Modal } from '../components/Modal';
import { Field, Input, Select, Button } from '../components/Form';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';

const METHODS: PaymentMethod[] = ['Cash', 'ABA', 'Bank Transfer', 'Other'];
const STATUSES: PaymentStatus[] = ['Paid', 'Pending', 'Overdue'];

function money(n: number) {
  return `$${n.toLocaleString()}`;
}

function currentMonthLabel() {
  const d = new Date();
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return `${months[d.getMonth()]} ${d.getFullYear()}`;
}

const emptyForm = {
  tenantId: '', paymentMonth: currentMonthLabel(), amount: '', paymentDate: new Date().toISOString().slice(0, 10),
  paymentMethod: 'ABA' as PaymentMethod, status: 'Paid' as PaymentStatus, note: '',
};

export function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [syncBanner, setSyncBanner] = useState<{ kind: 'ok' | 'fail'; message: string } | null>(null);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const toast = useToast();

  function load() {
    setLoading(true);
    Promise.all([endpoints.fetchPayments(), endpoints.fetchTenants()])
      .then(([p, t]) => { setPayments(p); setTenants(t); })
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function openCreate() {
    const active = tenants.find((t) => t.status === 'Active');
    setForm({ ...emptyForm, tenantId: active?.id.toString() || '', amount: active?.monthlyRent.toString() || '' });
    setSyncBanner(null);
    setModalOpen(true);
  }

  function handleTenantChange(tenantId: string) {
    const t = tenants.find((x) => x.id.toString() === tenantId);
    setForm({ ...form, tenantId, amount: t ? t.monthlyRent.toString() : form.amount });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSyncBanner(null);
    try {
      const result = await endpoints.createPayment({
        tenantId: Number(form.tenantId),
        paymentMonth: form.paymentMonth,
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        paymentMethod: form.paymentMethod,
        status: form.status,
        note: form.note || undefined,
      });
      load();
      if (result.sync.attempted && result.sync.success) {
        toast.show('success', 'Payment recorded', 'Google Sheets synchronized.');
        setModalOpen(false);
      } else if (result.sync.attempted && !result.sync.success) {
        // Payment saved successfully, but keep the modal open with a retry banner - never lose the payment.
        setSyncBanner({ kind: 'fail', message: result.sync.error || 'Google Sheets is temporarily unavailable.' });
        toast.show('warning', 'Payment saved', 'Google Sheets sync failed — your data is safe.');
      } else {
        toast.show('success', 'Payment recorded');
        setModalOpen(false);
      }
    } catch (err: any) {
      toast.show('error', 'Could not record payment', err.response?.data?.error);
    } finally {
      setSaving(false);
    }
  }

  async function handleRetry(paymentId: number) {
    setRetryingId(paymentId);
    try {
      await endpoints.retryPaymentSync(paymentId);
      toast.show('success', 'Google Sheets synchronized');
      load();
    } catch (err: any) {
      toast.show('error', 'Sync still failing', err.response?.data?.error || 'Google Sheets is temporarily unavailable.');
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">Payments</h1>
          <p className="text-sm text-ink-500 mt-1">Rent collected across all tenants.</p>
        </div>
        <Button onClick={openCreate} disabled={tenants.length === 0}><Plus size={16} /> Record Payment</Button>
      </div>

      {loading ? (
        <p className="text-sm text-ink-500">Loading payments…</p>
      ) : payments.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-ink-700 font-medium">No payments recorded yet</p>
          <Button onClick={openCreate} className="mx-auto mt-3" disabled={tenants.length === 0}><Plus size={16} /> Record Payment</Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-paper">
                <tr className="text-left text-ink-500 border-b border-paper-border">
                  <th className="px-5 py-3 font-medium">Tenant</th>
                  <th className="px-5 py-3 font-medium">Room</th>
                  <th className="px-5 py-3 font-medium">Month</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Sheets Sync</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-paper-border last:border-0">
                    <td className="px-5 py-3 font-medium text-ink-900">{p.tenant?.fullName}</td>
                    <td className="px-5 py-3 text-ink-500">{p.room ? `Room ${p.room.roomNumber}` : '—'}</td>
                    <td className="px-5 py-3 text-ink-500">{p.paymentMonth}</td>
                    <td className="px-5 py-3 text-ink-900">{money(p.amount)}</td>
                    <td className="px-5 py-3 text-ink-500">{p.paymentMethod}</td>
                    <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-5 py-3">
                      {p.syncStatus === 'synced' && (
                        <span className="inline-flex items-center gap-1 text-status-paid text-xs font-medium">
                          <CheckCircle2 size={13} /> Synced
                        </span>
                      )}
                      {p.syncStatus === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-ink-500 text-xs font-medium">
                          <RefreshCw size={13} /> Pending
                        </span>
                      )}
                      {p.syncStatus === 'failed' && (
                        <button
                          onClick={() => handleRetry(p.id)}
                          disabled={retryingId === p.id}
                          className="inline-flex items-center gap-1 text-status-overdue text-xs font-medium hover:underline disabled:opacity-50"
                        >
                          <AlertTriangle size={13} /> {retryingId === p.id ? 'Retrying…' : 'Retry Sync'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Payment">
        <form onSubmit={handleSave}>
          <Field label="Tenant">
            <Select required value={form.tenantId} onChange={(e) => handleTenantChange(e.target.value)}>
              <option value="" disabled>Select a tenant</option>
              {tenants.filter((t) => t.status === 'Active').map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}{t.room ? ` — Room ${t.room.roomNumber}` : ''}</option>
              ))}
            </Select>
          </Field>
          <Field label="Payment month">
            <Input required value={form.paymentMonth} onChange={(e) => setForm({ ...form, paymentMonth: e.target.value })} placeholder="August 2026" />
          </Field>
          <div className="grid grid-cols-2 gap-x-4">
            <Field label="Amount (USD)">
              <Input required type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label="Payment date">
              <Input required type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} />
            </Field>
            <Field label="Payment method">
              <Select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}>
                {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as PaymentStatus })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Note (optional)">
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Any additional detail" />
          </Field>

          {syncBanner?.kind === 'fail' && (
            <div className="mb-4 rounded-lg bg-status-pendingBg text-status-pending text-sm px-3 py-2.5">
              <p className="font-medium flex items-center gap-1.5"><CheckCircle2 size={14} /> Payment saved successfully.</p>
              <p className="mt-1 flex items-center gap-1.5"><AlertTriangle size={14} /> Google Sheets synchronization failed. {syncBanner.message}</p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await endpoints.syncNow();
                    setSyncBanner(null);
                    toast.show('success', 'Google Sheets synchronized');
                    load();
                    setModalOpen(false);
                  } catch (err: any) {
                    toast.show('error', 'Still unable to sync', err.response?.data?.error);
                  }
                }}
                className="mt-2 text-xs font-semibold underline"
              >
                Retry Sync
              </button>
            </div>
          )}

          <div className="flex justify-end gap-2 mt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Close</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Payment'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
