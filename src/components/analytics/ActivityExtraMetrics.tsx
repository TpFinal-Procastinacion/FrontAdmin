import { useId } from 'react';
import type { AnalyticsStore } from '../../analytics/queries';
import type { DashboardState, DraftFilter, RegistrationPeriod } from '../../analytics/types';
import { formatCount, formatMonth } from '../../analytics/formatters';
import { MetricBlock } from './MetricBlock';
import { Button } from '../form/Button';
import { MetricValue } from './MetricValue';
import filterStyles from './ActivePeriodFilter.module.css';
import styles from './ActivityExtraMetrics.module.css';

const periods: readonly [RegistrationPeriod, string][] = [
  ['all', 'Todo el historial'], ['last_week', 'Últimos 7 días completos'],
  ['last_month', 'Últimos 30 días completos'], ['last_3_months', 'Últimos 90 días completos'],
  ['last_year', 'Últimos 365 días completos'],
];
export function ActivityExtraMetrics({ state, store }: { state: DashboardState; store: AnalyticsStore }) {
  const id = useId();
  const age = state.blocks.M3;
  const registration = state.blocks.M5;
  const ageView = age.view;
  const registrationView = registration.view;
  const ageResult = ageView.status === 'ready' || ageView.status === 'stale' ? ageView.result
    : ageView.status === 'invalidFilter' ? ageView.retainedPrevious : null;
  const registrationResult = registrationView.status === 'ready' || registrationView.status === 'stale' ? registrationView.result : null;
  const registrationItems = registrationResult?.payload.metricId === 'M5' ? registrationResult.payload.items : [];
  const maxRegistrations = Math.max(1, ...registrationItems.map(item => item.users));
  function changeAge(draft: Extract<DraftFilter, { metricId: 'M3' }>) {
    const minAge = Number(draft.minAge), maxAge = Number(draft.maxAge);
    if (!/^\d+$/.test(draft.minAge) || !/^\d+$/.test(draft.maxAge) || !Number.isSafeInteger(minAge)
      || !Number.isSafeInteger(maxAge) || minAge > 120 || maxAge > 120 || minAge > maxAge) {
      store.invalidate('M3', draft, { valid: false, field: 'age', message: 'Ingresá edades enteras entre 0 y 120, con la mínima menor o igual a la máxima.' });
    } else void store.apply({ metricId: 'M3', filter: { minAge, maxAge } }, draft);
  }
  return <section aria-labelledby={`${id}-heading`}>
    <h2 id={`${id}-heading`}>Tiempo de pantalla y registros</h2>
    <div className={styles.grid}>
      <MetricBlock title="Tiempo de pantalla por rango de edad" view={ageView} retry={() => { void store.refresh('M3'); }}
        help="Minutos diarios de uso de apps. Sumamos las apps de cada día, promediamos los días de cada persona y luego entre personas, con igual peso. Solo incluye usuarios con edad y días con datos.">
        <div className={styles.shortcuts}><Button type="button" variant="secondary" onClick={() => changeAge({ metricId: 'M3', minAge: '10', maxAge: '15' })}>10–15 años</Button><Button type="button" variant="secondary" onClick={() => changeAge({ metricId: 'M3', minAge: '16', maxAge: '20' })}>16–20 años</Button></div>
        {age.draftFilter.metricId === 'M3' && <div className={filterStyles.filter}>
          <label htmlFor={`${id}-min`}>Edad mínima</label>
          <input id={`${id}-min`} type="number" min="0" max="120" step="1" value={age.draftFilter.minAge} aria-invalid={!age.validation.valid || undefined} aria-describedby={!age.validation.valid ? `${id}-error` : undefined}
            onChange={e => { if (age.draftFilter.metricId === 'M3') changeAge({ ...age.draftFilter, minAge: e.target.value }); }} />
          <label htmlFor={`${id}-max`}>Edad máxima</label>
          <input id={`${id}-max`} type="number" min="0" max="120" step="1" value={age.draftFilter.maxAge} aria-invalid={!age.validation.valid || undefined} aria-describedby={!age.validation.valid ? `${id}-error` : undefined}
            onChange={e => { if (age.draftFilter.metricId === 'M3') changeAge({ ...age.draftFilter, maxAge: e.target.value }); }} />
          {!age.validation.valid && <p id={`${id}-error`} role="alert">{age.validation.message}</p>}
        </div>}
        {ageResult?.payload.metricId === 'M3' && <>
          <p>De {ageResult.payload.filter.minAge} a {ageResult.payload.filter.maxAge} años · Todo el historial disponible</p>
          {ageResult.payload.avgMinutes !== null && <MetricValue value={ageResult.payload.avgMinutes} unit="min por usuario por día" average />}
        </>}
      </MetricBlock>
      <MetricBlock title="Registros por mes de alta" view={registrationView} retry={() => { void store.refresh('M5'); }}
        help="Usuarios agrupados por su mes de registro, según tu zona horaria. Los períodos acotados excluyen el día de hoy; todo el historial lo incluye. No incluye usuarios sin fecha de alta.">
        <div className={filterStyles.filter}>
          <label htmlFor={`${id}-period`}>Período de registros</label>
          <select id={`${id}-period`} value={registration.draftFilter.metricId === 'M5' ? registration.draftFilter.period ?? 'all' : 'all'}
            onChange={e => { const period = e.target.value as RegistrationPeriod; void store.apply({ metricId: 'M5', filter: { period } }, { metricId: 'M5', period }); }}>
            {periods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <p className="analytics-note">Zona horaria: {state.scope.timezone}. Solo se muestran meses con registros; el primero y el último pueden ser parciales.</p>
        {registrationResult?.payload.metricId === 'M5' && registrationResult.payload.items.length > 0 && <>
          <ul className={styles.bars} aria-label="Registros por mes">
            {registrationResult.payload.items.map(row => <li key={row.month}>
              <span>{formatMonth(row.month)}</span><strong>{formatCount(row.users)}</strong>
              <meter min={0} max={maxRegistrations} value={row.users} aria-label={formatMonth(row.month)}>{row.users}</meter>
            </li>)}
          </ul>
          <details className="analytics-details"><summary>Ver tabla de registros</summary>
            <table className={styles.table}><caption>Usuarios por mes de alta</caption><thead><tr><th scope="col">Mes</th><th scope="col">Usuarios</th></tr></thead>
              <tbody>{registrationResult.payload.items.map(row => <tr key={row.month}><th scope="row">{formatMonth(row.month)}</th><td>{formatCount(row.users)}</td></tr>)}</tbody>
            </table>
          </details>
        </>}
      </MetricBlock>
    </div>
  </section>;
}
