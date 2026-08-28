const STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  Paid: { bg: 'bg-status-paidBg', text: 'text-status-paid', dot: 'bg-status-paid' },
  Active: { bg: 'bg-status-paidBg', text: 'text-status-paid', dot: 'bg-status-paid' },
  Occupied: { bg: 'bg-status-paidBg', text: 'text-status-paid', dot: 'bg-status-paid' },
  synced: { bg: 'bg-status-paidBg', text: 'text-status-paid', dot: 'bg-status-paid' },

  Pending: { bg: 'bg-status-pendingBg', text: 'text-status-pending', dot: 'bg-status-pending' },
  pending: { bg: 'bg-status-pendingBg', text: 'text-status-pending', dot: 'bg-status-pending' },

  Overdue: { bg: 'bg-status-overdueBg', text: 'text-status-overdue', dot: 'bg-status-overdue' },
  failed: { bg: 'bg-status-overdueBg', text: 'text-status-overdue', dot: 'bg-status-overdue' },
  Inactive: { bg: 'bg-status-overdueBg', text: 'text-status-overdue', dot: 'bg-status-overdue' },

  Available: { bg: 'bg-status-availableBg', text: 'text-status-available', dot: 'bg-status-available' },
  Maintenance: { bg: 'bg-status-maintenanceBg', text: 'text-status-maintenance', dot: 'bg-status-maintenance' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STYLES[status] || { bg: 'bg-paper-border', text: 'text-ink-500', dot: 'bg-ink-300' };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}
