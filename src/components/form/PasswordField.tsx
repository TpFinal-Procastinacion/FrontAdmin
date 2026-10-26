import { forwardRef, useId, useState } from 'react';
import type { TextFieldProps } from './TextField';
import { Icon } from '../ui/Icon';
import { Button } from './Button';

export const PasswordField = forwardRef<HTMLInputElement, Omit<TextFieldProps, 'type'>>(
  function PasswordField({ label, error, hint, id, 'aria-describedby': describedBy, ...rest }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const [shown, setShown] = useState(false);
    const [previousValue, setPreviousValue] = useState(rest.value);
    if (previousValue !== rest.value) {
      setPreviousValue(rest.value);
      if (rest.value === '') setShown(false);
    }
    const visible = shown;
    return (
      <div className="field">
        <label htmlFor={inputId}>{label}</label>
        <div className="field__row">
          <input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            {...rest}
            aria-invalid={error ? true : rest['aria-invalid']}
            aria-describedby={[describedBy, hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined}
          />
          <Button variant="secondary"
            type="button"
            onClick={() => setShown((v) => !v)}
            disabled={rest.disabled}
            aria-pressed={visible}
            aria-controls={inputId}
          >
            {visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          </Button>
        </div>
        {hint && <p id={hintId} className="field__hint">{hint}</p>}
        {error ? (
          <p id={errorId} className="field__error" role="alert">
            <Icon name="error" />Error: {error}
          </p>
        ) : null}
      </div>
    );
  },
);
