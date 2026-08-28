import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open, onClose, title, children, width = 'max-w-md',
}: { open: boolean; onClose: () => void; title: string; children: ReactNode; width?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-ink-900/40 p-4 overflow-y-auto">
      <div className={`bg-paper-card rounded-card shadow-card w-full ${width} my-8`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-paper-border">
          <h3 className="font-display font-bold text-ink-900">{title}</h3>
          <button onClick={onClose} className="text-ink-300 hover:text-ink-700">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
