import type { ReactNode } from 'react';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-paper-card border border-paper-border rounded-card shadow-card ${className}`}>
      {children}
    </div>
  );
}
