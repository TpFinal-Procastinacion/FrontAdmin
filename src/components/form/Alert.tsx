import type { ReactNode } from 'react';

export interface AlertProps {
  kind?: 'error' | 'info';
  children: ReactNode;
}

/** Región `aria-live`: los errores se anuncian como `alert`, la información como `status`. */
export function Alert({ kind = 'info', children }: AlertProps) {
  return (
    <div
      className={kind === 'error' ? 'alert alert--error' : 'alert'}
      role={kind === 'error' ? 'alert' : 'status'}
      aria-live={kind === 'error' ? 'assertive' : 'polite'}
    >
      {children}
    </div>
  );
}
