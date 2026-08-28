import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import * as endpoints from '../api/endpoints';
import type { GoogleStatus } from '../lib/types';

export function SyncIndicator() {
  const [status, setStatus] = useState<GoogleStatus | null>(null);

  const load = useCallback(() => {
    endpoints.fetchGoogleStatus().then(setStatus).catch(() => setStatus({ connected: false }));
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  if (!status) return null;

  let label = 'Not connected';
  let dotClass = 'bg-ink-300';
  if (status.connected) {
    label = 'Google Sheets Synced';
    dotClass = 'bg-status-paid';
    if (!status.lastSyncedAt) {
      label = 'Sync Pending';
      dotClass = 'bg-status-pending';
    }
  }

  return (
    <Link
      to="/settings"
      className="flex items-center gap-2 rounded-full border border-paper-border bg-paper-card px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-ledger-500/40 transition"
      title={status.lastSyncedAt ? `Last synced ${new Date(status.lastSyncedAt).toLocaleString()}` : undefined}
    >
      <span className="relative flex h-2 w-2">
        {(status.connected && !status.lastSyncedAt) && (
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${dotClass} opacity-60`} />
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${dotClass}`} />
      </span>
      {label}
    </Link>
  );
}
