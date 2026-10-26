import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { Icon } from '../ui/Icon';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, id, 'aria-describedby': describedBy, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <input
        ref={ref}
        id={inputId}
        {...rest}
        aria-invalid={error ? true : rest['aria-invalid']}
        aria-describedby={[describedBy, hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined}
      />
      {hint && <p id={hintId} className="field__hint">{hint}</p>}
      {error ? (
        <p id={errorId} className="field__error" role="alert">
          <Icon name="error" />Error: {error}
        </p>
      ) : null}
    </div>
  );
});
