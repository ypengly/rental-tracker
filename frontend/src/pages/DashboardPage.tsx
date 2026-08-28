import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2, DoorOpen, DoorClosed, Users, CircleDollarSign, TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import * as endpoints from '../api/endpoints';
import type { DashboardData } from '../lib/types';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';

function money(n: number) {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    endpoints.fetchDashboard().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-ink-500 text-sm">Loading dashboard…</div>;
  }
  if (!data) {
    return <div className="text-ink-500 text-sm">Could not load dashboard data.</div>;
  }

  const stats = [
    { label: 'Total Properties', value: data.stats.totalProperties, icon: Building2 },
    { label: 'Total Rooms', value: data.stats.totalRooms, icon: DoorOpen },
    { label: 'Occupied Rooms', value: data.stats.occupiedRooms, icon: DoorClosed },
    { label: 'Available Rooms', value: data.stats.availableRooms, icon: DoorOpen },
    { label: 'Total Tenants', value: data.stats.totalTenants, icon: Users },
    { label: 'Unpaid Rent', value: money(data.stats.unpaidRent), icon: CircleDollarSign, accent: true },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-ink-900">Dashboard</h1>
        <p className="text-sm text-ink-500 mt-1">Here's how your rental business is doing.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center mb-3 ${s.accent ? 'bg-status-pendingBg text-status-pending' : 'bg-ledger-100 text-ledger-700'}`}>
              <s.icon size={16} />
            </div>
            <p className="text-xl font-display font-extrabold text-ink-900">{s.value}</p>
            <p className="text-xs text-ink-500 mt-0.5">{s.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Rent summary */}
        <Card className="p-5 lg:col-span-1">
          <h2 className="font-display font-bold text-ink-900 mb-1">Rent Summary</h2>
          <p className="text-xs text-ink-500 mb-4">{data.rentSummary.month}</p>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-ink-500">Expected Rent</span>
              <span className="font-semibold text-ink-900">{money(data.rentSummary.expected)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-ink-500">Collected Rent</span>
              <span className="font-semibold text-status-paid">{money(data.rentSummary.collected)}</span>
            </div>
            <div className="h-px bg-paper-border" />
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-ink-700">Outstanding</span>
              <span className="font-display font-extrabold text-status-pending">{money(data.rentSummary.outstanding)}</span>
            </div>
          </div>
          <div className="mt-4 h-2 rounded-full bg-paper overflow-hidden">
            <div
              className="h-full bg-ledger-700"
              style={{
                width: `${data.rentSummary.expected > 0 ? Math.min(100, (data.rentSummary.collected / data.rentSummary.expected) * 100) : 0}%`,
              }}
            />
          </div>
        </Card>

        {/* Chart */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={16} className="text-ledger-700" />
            <h2 className="font-display font-bold text-ink-900">Expected vs Collected Rent</h2>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.chart} margin={{ left: -20, right: 10, top: 5 }}>
                <defs>
                  <linearGradient id="collected" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#137A67" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#137A67" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E3E1D9" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#63645D' }} axisLine={false} tickLine={false} tickFormatter={(m) => m.split(' ')[0].slice(0, 3)} />
                <YAxis tick={{ fontSize: 11, fill: '#63645D' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #E3E1D9', fontSize: 12 }}
                  formatter={(v: any, name: any) => [money(Number(v)), name === 'expected' ? 'Expected' : 'Collected']}
                />
                <Area type="monotone" dataKey="expected" stroke="#B8672F" strokeWidth={2} fill="none" strokeDasharray="4 3" />
                <Area type="monotone" dataKey="collected" stroke="#137A67" strokeWidth={2} fill="url(#collected)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent payments */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-ink-900">Recent Payments</h2>
          <Link to="/payments" className="text-sm text-ledger-700 font-medium hover:underline">View all</Link>
        </div>
        {data.recentPayments.length === 0 ? (
          <p className="text-sm text-ink-500">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-ink-500 border-b border-paper-border">
                  <th className="pb-2 font-medium">Tenant</th>
                  <th className="pb-2 font-medium">Room</th>
                  <th className="pb-2 font-medium">Amount</th>
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentPayments.map((p) => (
                  <tr key={p.id} className="border-b border-paper-border last:border-0">
                    <td className="py-2.5 font-medium text-ink-900">{p.tenantName}</td>
                    <td className="py-2.5 text-ink-500">{p.roomNumber ? `Room ${p.roomNumber}` : '—'}</td>
                    <td className="py-2.5 text-ink-900">{money(p.amount)}</td>
                    <td className="py-2.5 text-ink-500">{new Date(p.paymentDate).toLocaleDateString('en-GB')}</td>
                    <td className="py-2.5"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
