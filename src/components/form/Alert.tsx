import type { ReactNode } from 'react';
import { Icon, type IconName } from '../ui/Icon';
export type AlertKind = 'error' | 'warning' | 'success' | 'info' | 'neutral' | 'locked';

export interface AlertProps {
  kind?: AlertKind;
  children: ReactNode;
  action?: ReactNode;
  label?: string;
}

/** Región `aria-live`: los errores se anuncian como `alert`, la información como `status`. */
const labels: Record<AlertKind, string> = { error: 'Error', warning: 'Aviso', success: 'Éxito', info: 'Información', neutral: 'Sin datos', locked: 'No disponible' };
const icons: Record<AlertKind, IconName> = { error: 'error', warning: 'warning', success: 'success', info: 'info', neutral: 'info', locked: 'lock' };
export function Alert({ kind = 'info', children, action, label }: AlertProps) {
  const urgent = kind === 'error' || kind === 'warning';
  return (
    <div
      className={`alert alert--${kind}`}
      role={kind === 'locked' ? undefined : urgent ? 'alert' : 'status'}
      aria-live={kind === 'locked' ? undefined : urgent ? 'assertive' : 'polite'}
    >
      <Icon name={icons[kind]} /><div className="alert__content"><span className="alert__label">{label ?? labels[kind]}</span><div>{children}</div>{action && <div className="alert__action">{action}</div>}</div>
    </div>
  );
}
