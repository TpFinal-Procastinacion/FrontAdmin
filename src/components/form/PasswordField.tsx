import { forwardRef, useId, useState } from 'react';
import type { TextFieldProps } from './TextField';

export const PasswordField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type'>>(
  function PasswordField({ label, error, id, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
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
            aria-describedby={error ? errorId : undefined}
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
        {error ? (
          <p id={errorId} className="field__error">
            Error: {error}
          </p>
        ) : null}
      </div>
    );
  },
);
