import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Phone, Mail, Calendar, Hash } from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { TenantDetail } from '../lib/types';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

function money(n: number) {
  return `$${n.toLocaleString()}`;
}

export function TenantDetailPage() {
  const { id } = useParams();
  const [tenant, setTenant] = useState<TenantDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    endpoints.fetchTenant(Number(id)).then(setTenant).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="text-sm text-ink-500">Loading…</p>;
  if (!tenant) return <p className="text-sm text-ink-500">Tenant not found.</p>;

  return (
    <div className="space-y-6">
      <Link to="/tenants" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
        <ArrowLeft size={14} /> Back to tenants
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">{tenant.fullName}</h1>
          <p className="text-sm text-ink-500 mt-1">
            {tenant.property.name}{tenant.room ? ` · Room ${tenant.room.roomNumber}` : ' · Unassigned'}
          </p>
        </div>
        <StatusBadge status={tenant.status} />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-ink-500 flex items-center gap-1.5 mb-1"><Phone size={12} /> Phone</p>
          <p className="text-sm font-medium text-ink-900">{tenant.phone || '—'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-500 flex items-center gap-1.5 mb-1"><Mail size={12} /> Email</p>
          <p className="text-sm font-medium text-ink-900">{tenant.email || '—'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-500 flex items-center gap-1.5 mb-1"><Hash size={12} /> Reference</p>
          <p className="text-sm font-medium text-ink-900">{tenant.referenceNo || '—'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-ink-500 flex items-center gap-1.5 mb-1"><Calendar size={12} /> Lease ends</p>
          <p className="text-sm font-medium text-ink-900">{tenant.leaseEndDate ? new Date(tenant.leaseEndDate).toLocaleDateString('en-GB') : '—'}</p>
        </Card>
      </div>

      <div>
        <h2 className="font-display font-bold text-ink-900 mb-3">Payment History</h2>
        {tenant.payments.length === 0 ? (
          <Card className="p-8 text-center text-sm text-ink-500">No payments recorded for this tenant yet.</Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-paper">
                  <tr className="text-left text-ink-500 border-b border-paper-border">
                    <th className="px-5 py-3 font-medium">Month</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Method</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tenant.payments.map((p) => (
                    <tr key={p.id} className="border-b border-paper-border last:border-0">
                      <td className="px-5 py-3 font-medium text-ink-900">{p.paymentMonth}</td>
                      <td className="px-5 py-3 text-ink-900">{money(p.amount)}</td>
                      <td className="px-5 py-3 text-ink-500">{new Date(p.paymentDate).toLocaleDateString('en-GB')}</td>
                      <td className="px-5 py-3 text-ink-500">{p.paymentMethod}</td>
                      <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
