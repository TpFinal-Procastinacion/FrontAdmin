import type { ReactNode } from 'react';
import { Icon, type IconName } from '../ui/Icon';

export interface AlertProps {
  kind?: 'error' | 'info' | 'success' | 'warning' | 'neutral' | 'locked';
  children: ReactNode;
  action?: ReactNode;
  label?: string;
}

/** Región `aria-live`: los errores se anuncian como `alert`, la información como `status`. */
export function Alert({ kind = 'info', children, action, label: customLabel }: AlertProps) {
  const urgent = kind === 'error' || kind === 'warning';
  const label = customLabel ?? { error: 'Error', info: 'Información', success: 'Éxito', warning: 'Aviso', neutral: 'Información', locked: 'No disponible' }[kind];
  const icon: IconName = { error: 'error', info: 'info', success: 'success', warning: 'warning', neutral: 'info', locked: 'lock' }[kind] as IconName;
  return (
    <div
      className={`alert alert--${kind}`}
      role={urgent ? 'alert' : 'status'}
      aria-live={urgent ? 'assertive' : 'polite'}
    >
      <Icon name={icon} />
      <div className="alert__content"><span className="visually-hidden">{label} </span>{children}{action && <div className="alert__action">{action}</div>}</div>
    </div>
  );
}
