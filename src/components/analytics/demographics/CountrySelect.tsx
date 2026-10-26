import { useId } from 'react';
import { demoCopy } from '../../../analytics/demographics/copy';
import type { CountryOption } from '../../../analytics/demographics/types';
import styles from '../tasks-competencies/TaskStatusFilter.module.css';

export function CountrySelect({ country, options, onChange }: {
  country: string | null; options: readonly CountryOption[]; onChange: (country: string | null) => void;
}) {
  const id = useId();
  return <div className={styles.filter}>
    <label htmlFor={id}>{demoCopy.countryLabel}</label>
    <select id={id} value={country ?? ''} onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}>
      <option value="">{demoCopy.allCountries}</option>
      {options.map(({ raw }) => <option key={raw} value={raw}>{raw}</option>)}
    </select>
  </div>;
}
