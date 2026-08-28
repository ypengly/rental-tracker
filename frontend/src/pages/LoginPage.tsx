import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Input, Button, Field } from '../components/Form';

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('landlord@demo.com');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(fullName, email, password);
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-ledger-900 px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 justify-center mb-8 text-white">
          <div className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center">
            <Building2 size={18} />
          </div>
          <span className="font-display font-extrabold text-xl">RentLedger</span>
        </div>

        <div className="bg-paper-card rounded-card shadow-card p-6">
          <h1 className="font-display font-bold text-lg text-ink-900 mb-1">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="text-sm text-ink-500 mb-6">
            {mode === 'login' ? 'Sign in to manage your rental properties.' : 'Start tracking your rental properties.'}
          </p>

          {error && (
            <div className="mb-4 rounded-lg bg-status-overdueBg text-status-overdue text-sm px-3 py-2">{error}</div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <Field label="Full name">
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Sok Vichea" />
              </Field>
            )}
            <Field label="Email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </Field>
            <Button type="submit" className="w-full mt-2" disabled={loading}>
              {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <p className="text-center text-sm text-ink-500 mt-5">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              className="text-ledger-700 font-medium hover:underline"
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </div>

        {mode === 'login' && (
          <p className="text-center text-xs text-ledger-100/60 mt-4">
            Demo login is pre-filled — just press Sign in.
          </p>
        )}
      </div>
    </div>
  );
}
