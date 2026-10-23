import type { ReactNode } from 'react';
import type { TaskStatusFilter } from '../../../analytics/tasks-competencies/types';
import styles from './TaskStatusFilter.module.css';

export interface StatusOption { value: TaskStatusFilter; label: string }

export const TC3_OPTIONS: readonly StatusOption[] = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'completed', label: 'Completadas' },
  { value: 'not-completed', label: 'No completadas' },
];

export const TC2_OPTIONS: readonly StatusOption[] = [
  { value: 'completed', label: 'Completadas' },
  { value: 'not-completed', label: 'No completadas' },
];

/** Control nativo con etiqueta visible, enumeración cerrada, siempre válido (FR-007, S6). */
export function TaskStatusFilter({ id, label, options, value, onChange }: {
  id: string; label: string; options: readonly StatusOption[]; value: TaskStatusFilter;
  onChange: (value: TaskStatusFilter) => void;
}): ReactNode {
  return <div className={styles.filter}>
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={(event) => onChange(event.target.value as TaskStatusFilter)}>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </div>;
}
