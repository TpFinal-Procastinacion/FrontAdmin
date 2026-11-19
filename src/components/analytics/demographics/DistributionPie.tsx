import type { DistRow } from '../../../analytics/demographics/types';
import { formatCount, formatUsers } from '../../../analytics/demographics/formatters';
import { demoPercentRules, formatPercentWithCount } from '../../../analytics/demographics/percent';
import styles from './DistributionPie.module.css';

const colors = ['#a3432b', '#d5aa76', '#6c7c69', '#bdb5a3', '#6e6053', '#bf8060', '#8b997c', '#d9caba'];

function color(row: DistRow, index: number) {
  return row.raw === 'sin dato' ? '#aaa69d' : colors[index % colors.length];
}

function sector(start: number, end: number) {
  const point = (angle: number) => [110 + 96 * Math.cos(angle), 110 + 96 * Math.sin(angle)];
  const [x1, y1] = point(start);
  const [x2, y2] = point(end);
  return `M 110 110 L ${x1} ${y1} A 96 96 0 ${end - start > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`;
}

/** La torta representa todas las categorías; el ranking conserva el porcentaje global. */
export function DistributionPie({ rows, title, ranking = false, note }: {
  rows: readonly DistRow[]; title: string; ranking?: boolean; note?: string;
}) {
  const percent = (row: DistRow) => formatPercentWithCount(row.count, row.percentage, ranking ? demoPercentRules.country.rule : demoPercentRules.gender.rule);
  const isMissingCountry = (row: DistRow) => row.raw === 'sin dato' || row.raw.trim() === '';
  const missingRows = ranking ? rows.filter(isMissingCountry) : [];
  const missing = missingRows.length ? { ...missingRows[0],
    count: missingRows.reduce((sum, row) => sum + row.count, 0),
    percentage: missingRows.reduce((sum, row) => sum + row.percentage, 0),
  } : null;
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const chartRows = ranking && missing ? [...rows.filter((row) => !isMissingCountry(row)), { ...missing, raw: 'sin dato' }] : rows;
  const positive = chartRows.filter((row) => row.count > 0);
  const ranked = [...rows].filter((row) => !ranking || (row.raw !== 'sin dato' && row.raw.trim() !== ''))
    .sort((a, b) => b.percentage - a.percentage || a.label.localeCompare(b.label, 'es'));
  const displayed = ranking ? ranked.slice(0, 5) : rows;
  const leading = ranked.find((row) => row.count > 0);
  let cursor = -Math.PI / 2;
  return <div className={styles.layout}>
    <figure className={styles.figure}>
      <svg className={styles.pie} viewBox="0 0 220 220" aria-hidden="true">
        {total === 0 && <circle cx="110" cy="110" r="96" fill="#e9edf0" />}
        {positive.map((row) => {
          const start = cursor;
          cursor += row.count / total * Math.PI * 2;
          const fill = color(row, rows.indexOf(row));
          return positive.length === 1
            ? <circle key={row.sourceIndex} cx="110" cy="110" r="96" fill={fill} />
            : <path key={row.sourceIndex} d={sector(start, cursor)} fill={fill} stroke="white" strokeWidth="2.5" />;
        })}
        {total > 0 && <circle cx="110" cy="110" r="64" fill="var(--color-surface)" />}
      </svg>
      <figcaption><strong>{formatCount(total)}</strong> usuarios en total</figcaption>
    </figure>
    <div className={styles.information}>
      <p className={styles.eyebrow}>{title}</p>
      {leading && <p className={styles.insight}><strong>{leading.label}</strong> {ranking ? 'encabeza el ranking' : 'es la categoría con mayor participación'} con el <strong>{percent(leading)}</strong>.</p>}
      <ol className={styles.legend} aria-label={title}>
        {displayed.map((row, index) => <li key={row.sourceIndex} className={styles.item}>
          {ranking && <span className={styles.rank}>{String(index + 1).padStart(2, '0')}</span>}
          <span className={styles.swatch} style={{ backgroundColor: color(row, rows.indexOf(row)) }} aria-hidden="true" />
          <span className={styles.name}>{row.label}<small>{formatUsers(row.count)}</small></span>
          <strong className={styles.percent}>{percent(row)}</strong>
        </li>)}
      </ol>
      {ranking && displayed.length === 0 && <p>No hay países informados para armar el ranking.</p>}
      {ranking && missing && <p className={styles.missing}><span className={styles.swatch} style={{ backgroundColor: '#aaa69d' }} aria-hidden="true" /> Sin país informado: {formatUsers(missing.count)} · {percent(missing)}</p>}
      <p className={styles.note}>{note ?? (ranking ? 'Hasta 5 países, ordenados por porcentaje. La torta incluye todos los países y los usuarios sin dato.' : 'Porcentajes sobre todos los usuarios sincronizados, incluidos quienes no informaron género.')}</p>
    </div>
  </div>;
}
