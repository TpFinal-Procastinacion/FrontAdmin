import { forwardRef, type ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  busy?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ busy = false, disabled, variant = 'primary', className = '', children, ...rest }, ref) {
  return (
    <button {...rest} ref={ref} className={`btn btn--${variant} ${className}`.trim()} disabled={disabled || busy} aria-busy={busy || undefined}>
      {children}
    </button>
  );
});
