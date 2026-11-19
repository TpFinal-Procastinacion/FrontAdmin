import { forwardRef, useId, useState } from 'react';
import type { TextFieldProps } from './TextField';

export const PasswordField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type'>>(
  function PasswordField({ label, error, hint, id, 'aria-describedby': describedBy, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const [visible, setVisible] = useState(false);
    return (
      <div className="field">
        <label htmlFor={inputId}>{label}</label>
        <div className="field__row">
          <input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            aria-invalid={error ? true : undefined}
            aria-describedby={[describedBy, hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-controls={inputId}
          >
            {visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          </button>
        </div>
        {hint && <p id={hintId} className="field__hint">{hint}</p>}
        {error ? (
          <p id={errorId} className="field__error" role="alert">
            Error: {error}
          </p>
        ) : null}
      </div>
    );
  },
);
