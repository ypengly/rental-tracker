import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ExternalLink, RefreshCw, Unlink, CheckCircle2, Clock, FileSpreadsheet,
} from 'lucide-react';
import * as endpoints from '../api/endpoints';
import type { GoogleStatus, SyncLog } from '../lib/types';
import { Card } from '../components/Card';
import { Field, Input, Button } from '../components/Form';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({ fullName: '', phone: '', email: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [google, setGoogle] = useState<GoogleStatus | null>(null);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (user) setProfileForm({ fullName: user.fullName, phone: user.phone || '', email: user.email });
  }, [user]);

  function loadGoogle() {
    endpoints.fetchGoogleStatus().then(setGoogle);
    endpoints.fetchSyncLogs().then(setLogs).catch(() => {});
  }

  useEffect(loadGoogle, []);

  useEffect(() => {
    const g = params.get('google');
    if (g === 'connected') {
      toast.show('success', 'Google Account Connected', 'Your spreadsheet is ready.');
      loadGoogle();
      params.delete('google');
      setParams(params, { replace: true });
    } else if (g === 'error') {
      toast.show('error', 'Google connection failed', 'Please try connecting again.');
      params.delete('google');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await endpoints.updateSettings(profileForm);
      await refreshUser();
      toast.show('success', 'Profile updated');
    } catch (err: any) {
      toast.show('error', 'Could not update profile', err.response?.data?.error);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleConnect() {
    setConnecting(true);
    try {
      const { url } = await endpoints.getGoogleConnectUrl();
      window.location.href = url;
    } catch (err: any) {
      toast.show('error', 'Could not start Google connection', err.response?.data?.error);
      setConnecting(false);
    }
  }

  async function handleSyncNow() {
    setSyncing(true);
    try {
      await endpoints.syncNow();
      toast.show('success', 'Synchronization completed');
      loadGoogle();
    } catch (err: any) {
      toast.show('error', 'Google Sheets is temporarily unavailable', 'Your data is safe. Please retry.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm('Disconnect Google Sheets? Automatic syncing will stop until you reconnect.')) return;
    try {
      await endpoints.disconnectGoogle();
      toast.show('success', 'Google account disconnected');
      loadGoogle();
    } catch (err: any) {
      toast.show('error', 'Could not disconnect', err.response?.data?.error);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-ink-900">Settings</h1>
        <p className="text-sm text-ink-500 mt-1">Your profile and Google Sheets connection.</p>
      </div>

      {/* Property Information */}
      <Card className="p-5">
        <h2 className="font-display font-bold text-ink-900 mb-4">Property Owner Information</h2>
        <form onSubmit={handleProfileSave} className="grid sm:grid-cols-2 gap-x-4">
          <Field label="Full name">
            <Input value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} />
          </Field>
          <Field label="Phone">
            <Input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
          </Field>
          <Field label="Email">
            <Input type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
          </Field>
          <div className="flex items-end pb-4">
            <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save changes'}</Button>
          </div>
        </form>
      </Card>

      {/* Google Sheets */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <FileSpreadsheet size={18} className="text-ledger-700" />
          <h2 className="font-display font-bold text-ink-900">Google Sheets</h2>
        </div>

        {!google ? (
          <p className="text-sm text-ink-500">Checking connection…</p>
        ) : !google.connected ? (
          <div>
            <p className="text-sm text-ink-500 mb-4">
              Status: <span className="font-medium text-ink-700">Not Connected</span>
            </p>
            <Button onClick={handleConnect} disabled={connecting}>
              {connecting ? 'Redirecting to Google…' : 'Connect Google Account'}
            </Button>
            <p className="text-xs text-ink-500 mt-3">
              You'll sign in with Google directly — RentLedger never sees or stores your Google password.
            </p>
          </div>
        ) : (
          <div>
            <p className="flex items-center gap-1.5 text-sm text-status-paid font-medium mb-3">
              <CheckCircle2 size={15} /> Google Account Connected
            </p>
            <div className="rounded-lg bg-paper border border-paper-border p-4 mb-4">
              <p className="text-sm text-ink-500 mb-0.5">Spreadsheet</p>
              <p className="font-medium text-ink-900 mb-2">{google.spreadsheetName}</p>
              <p className="text-xs text-ink-500 flex items-center gap-1.5">
                <Clock size={12} />
                Last synced: {google.lastSyncedAt ? new Date(google.lastSyncedAt).toLocaleString() : 'Not synced yet'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {google.spreadsheetUrl && (
                <a href={google.spreadsheetUrl} target="_blank" rel="noreferrer">
                  <Button variant="secondary" type="button"><ExternalLink size={14} /> Open Spreadsheet</Button>
                </a>
              )}
              <Button variant="secondary" onClick={handleSyncNow} disabled={syncing}>
                <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Synchronizing…' : 'Sync Now'}
              </Button>
              <Button variant="danger" onClick={handleDisconnect}><Unlink size={14} /> Disconnect</Button>
            </div>

            {logs.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-ink-500 mb-2">Recent sync activity</p>
                <div className="space-y-1.5">
                  {logs.slice(0, 5).map((log) => (
                    <div key={log.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-paper">
                      <span className="text-ink-700">{log.syncType}</span>
                      <span className={log.status === 'success' ? 'text-status-paid' : log.status === 'failed' ? 'text-status-overdue' : 'text-ink-500'}>
                        {log.status}
                      </span>
                      <span className="text-ink-500">{new Date(log.startedAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
