import { useId } from 'react';
import { activeDraft, localDay } from '../../analytics/filters';
import type { ActiveDraft, ActivePeriod, FilterValidation } from '../../analytics/types';
import styles from './ActivePeriodFilter.module.css';
import { Icon } from '../ui/Icon';

export function ActivePeriodFilter({ draft, validation, onChange }: {
  draft: ActiveDraft; validation: FilterValidation; onChange: (draft: ActiveDraft) => void;
}) {
  const id = useId();
  const field = draft.period === 'week' ? 'weekAnchorDay' : draft.period === 'month' ? 'month' : 'day';
  const label = draft.period === 'week' ? 'Fecha de la semana' : draft.period === 'month' ? 'Mes' : 'Día';
  return <div className={styles.filter}>
    <label htmlFor={`${id}-period`}>Período de actividad</label>
    <select id={`${id}-period`} value={draft.period} onChange={(e) => onChange({ ...activeDraft(), period: e.target.value as ActivePeriod })}>
      <option value="total">Total</option><option value="day">Día</option><option value="week">Semana</option><option value="month">Mes</option>
    </select>
    {draft.period !== 'total' && <>
      <label htmlFor={`${id}-date`}>{label}</label>
      <input id={`${id}-date`} type={draft.period === 'month' ? 'month' : 'date'} value={draft[field]}
        max={draft.period === 'month' ? localDay().slice(0, 7) : localDay()}
        aria-invalid={!validation.valid || undefined} aria-describedby={!validation.valid ? `${id}-error` : undefined}
        onChange={(e) => onChange({ ...draft, [field]: e.target.value })} />
    </>}
    {!validation.valid && <p id={`${id}-error`} role="alert"><Icon name="error" />{validation.message}</p>}
  </div>;
}
