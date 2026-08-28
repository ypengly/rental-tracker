import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'warning';
interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
}

interface ToastContextValue {
  show: (kind: ToastKind, title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);
let idCounter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((kind: ToastKind, title: string, description?: string) => {
    const id = ++idCounter;
    setToasts((t) => [...t, { id, kind, title, description }]);
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  function dismiss(id: number) {
    setToasts((t) => t.filter((x) => x.id !== id));
  }

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[90vw] max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-start gap-2.5 rounded-card border bg-paper-card shadow-card px-4 py-3 animate-[fadeIn_0.2s_ease-out]"
            style={{
              borderColor: t.kind === 'success' ? '#DEEFE9' : t.kind === 'warning' ? '#F4E3D3' : '#F6DEDB',
            }}
          >
            {t.kind === 'success' && <CheckCircle2 size={18} className="text-status-paid mt-0.5 shrink-0" />}
            {t.kind === 'warning' && <AlertTriangle size={18} className="text-status-pending mt-0.5 shrink-0" />}
            {t.kind === 'error' && <XCircle size={18} className="text-status-overdue mt-0.5 shrink-0" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink-900 font-sans">{t.title}</p>
              {t.description && <p className="text-xs text-ink-500 mt-0.5">{t.description}</p>}
            </div>
            <button onClick={() => dismiss(t.id)} className="text-ink-300 hover:text-ink-500 shrink-0">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
