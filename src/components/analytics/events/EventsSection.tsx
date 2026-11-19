import { useCallback, useEffect, useRef, useState } from 'react';
import { requestProtected } from '../../../api/client';
import { useSession } from '../../../session/useSession';
import { Button } from '../../form/Button';
import styles from './EventsSection.module.css';

const descriptions: Record<string, [string, string]> = {
  streak_broken: ['Racha perdida', 'Un usuario dejó de mantener su racha. Sirve para detectar interrupciones en el hábito.'],
  challenge_started: ['Desafío iniciado', 'Comenzó un desafío. Permite medir cuántas iniciativas se ponen en marcha.'],
  challenge_ended: ['Desafío finalizado', 'Terminó un desafío. No significa necesariamente que todos lo hayan completado.'],
};
function label(type: string) { return descriptions[type]?.[0] ?? type.replaceAll('_', ' '); }
interface Summary {
  available: boolean; total_events: number; users: number; groups: number;
  days: number; timezone: string; from_date: string; through_date: string;
  by_type: { event_type: string; count: number }[];
  by_day: { day: string; count: number }[];
  recent: { event_id: string; event_type: string; user_id: string | null; group_id: string | null;
    challenge_id: string | null; timestamp: number; received_time_used: boolean }[];
}
function adapt(value: unknown): Summary {
  const data = value as Summary;
  const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  if (!data || typeof data.available !== 'boolean' || !count(data.total_events) || !count(data.users) || !count(data.groups)
    || ![7, 30, 90].includes(data.days) || typeof data.timezone !== 'string'
    || typeof data.from_date !== 'string' || typeof data.through_date !== 'string'
    || !Array.isArray(data.by_type) || !data.by_type.every(r => typeof r.event_type === 'string' && count(r.count))
    || !Array.isArray(data.by_day) || !data.by_day.every(r => typeof r.day === 'string' && count(r.count))
    || !Array.isArray(data.recent) || !data.recent.every(r => typeof r.event_id === 'string' && typeof r.event_type === 'string'
      && Number.isFinite(r.timestamp) && typeof r.received_time_used === 'boolean'
      && [r.user_id, r.group_id, r.challenge_id].every(id => id === null || typeof id === 'string'))) throw new Error('invalid response');
  return data;
}

export function EventsSection({ refreshVersion }: { refreshVersion: number }) {
  const { snapshot } = useSession();
  const generation = snapshot.generation;
  const timezone = snapshot.status === 'authenticated' ? snapshot.timezone : 'UTC';
  const [days, setDays] = useState(30);
  const [showExample, setShowExample] = useState(false);
  const [result, setResult] = useState<{ data: Summary; consultedAt: number; generation: number } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const request = useRef(0);
  const reload = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    const id = ++request.current;
    setResult(null);
    setStatus('loading');
    void requestProtected('/api/admin/analytics/events/summary', {
      query: { days }, signal: controller.signal, expectedGeneration: generation,
    }).then(value => {
      if (controller.signal.aborted || request.current !== id) return;
      const data = adapt(value);
      if (data.days !== days || data.timezone !== timezone) throw new Error('wrong scope');
      setResult({ data, consultedAt: Date.now(), generation });
      setStatus('ready');
    }).catch(() => {
      if (!controller.signal.aborted && request.current === id) setStatus('error');
    });
    return () => controller.abort();
  }, [days, generation, timezone, revision, refreshVersion]);
  const realData = result?.generation === generation && result.data.days === days ? result.data : null;
  const data: Summary | null = showExample ? {
    available: true, days, timezone, from_date: '', through_date: '', total_events: 3, users: 1, groups: 1,
    by_type: [{ event_type: 'streak_broken', count: 2 }, { event_type: 'challenge_started', count: 1 }],
    by_day: [],
    recent: [
      { event_id: 'example-1', event_type: 'streak_broken', user_id: 'usuario-de-ejemplo', group_id: null, challenge_id: null, timestamp: Date.now(), received_time_used: false },
      { event_id: 'example-2', event_type: 'challenge_started', user_id: null, group_id: 'grupo-de-ejemplo', challenge_id: 'desafio-de-ejemplo', timestamp: Date.now() - 3600000, received_time_used: false },
      { event_id: 'example-3', event_type: 'streak_broken', user_id: 'usuario-de-ejemplo', group_id: null, challenge_id: null, timestamp: Date.now() - 7200000, received_time_used: false },
    ],
  } : realData;
  const date = (stamp: number) => new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short', timeZone: timezone }).format(stamp);
  const number = (value: number) => value.toLocaleString('es-AR');
  const max = Math.max(1, ...(data?.by_type.map(r => r.count) ?? []));
  return <section className={styles.section} aria-labelledby="events-heading" aria-busy={!showExample && status === 'loading'}>
    <div className={styles.heading}>
      <div><h2 id="events-heading">Qué pasó en la app</h2><p>Un evento es algo que ocurrió: por ejemplo, alguien perdió su racha o comenzó un desafío.</p></div>
      <label className={styles.filter}>Período de eventos<select value={days} onChange={e => setDays(Number(e.target.value))}>
        <option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option>
      </select></label>
    </div>
    <div className={styles.panel}>
      <p className={styles.note}>Este historial se alimenta a medida que llegan eventos. Los conteos pueden tardar hasta 15 segundos en actualizarse e incluyen el día de hoy.</p>
      <Button variant="secondary" aria-pressed={showExample} onClick={() => setShowExample(value => !value)}>{showExample ? 'Volver a datos reales' : 'Ver ejemplo'}</Button>
      {showExample && <div className={styles.example} role="status"><strong>Ejemplo ilustrativo · datos ficticios</strong><p>Un usuario perdió su racha dos veces y un grupo comenzó un desafío: son 3 eventos, 1 usuario y 1 grupo. Así podés detectar interrupciones en los hábitos y medir el inicio de desafíos. Estos registros no se guardan.</p></div>}
      {!showExample && status === 'loading' && <p role="status">Consultando eventos…</p>}
      {!showExample && status === 'error' && <div role="alert"><p>No se pudo consultar el historial de eventos.</p><Button variant="secondary" onClick={reload}>Reintentar eventos</Button></div>}
      {(showExample || status === 'ready') && data && <>
        {!data.available ? <div className={styles.empty}><h3>El historial todavía no está conectado</h3><p>El servicio de reportes debe comenzar a guardar eventos para que aparezcan acá.</p><Button variant="secondary" onClick={reload}>Volver a consultar eventos</Button></div>
          : data.total_events === 0 ? <div className={styles.empty}><h3>Todavía no hay eventos en este período</h3><p>Cuando llegue una racha perdida o un desafío iniciado, vas a ver su fecha y su cantidad acá. Podés probar con un período más amplio.</p></div>
          : <>
            <dl className={styles.totals}><div><dt>Eventos registrados</dt><dd>{number(data.total_events)}</dd></div><div><dt>Usuarios con eventos</dt><dd>{number(data.users)}</dd></div><div><dt>Grupos con eventos</dt><dd>{number(data.groups)}</dd></div></dl>
            <p className={styles.note}>Contamos sucesos, no personas: un mismo usuario puede generar varios eventos. Los eventos de grupo pueden no tener un usuario asociado.</p>
            <h3>Qué ocurrió más veces</h3>
            <ul className={styles.types}>{data.by_type.map(row => <li key={row.event_type}>
              <div className={styles.typeTitle}><strong>{label(row.event_type)}</strong><span>{number(row.count)}</span></div>
              <div className={styles.track} aria-hidden="true"><div style={{ width: `${row.count / max * 100}%` }} /></div>
              <p>{descriptions[row.event_type]?.[1] ?? 'Suceso registrado por la app.'}</p>
            </li>)}</ul>
            {!showExample && <details><summary>Ver cantidad por día</summary><div className={styles.tableWrap}><table><caption>Eventos por día ({timezone})</caption><thead><tr><th scope="col">Día</th><th scope="col">Cantidad</th></tr></thead><tbody>{data.by_day.map(row => <tr key={row.day}><th scope="row">{row.day.split('-').reverse().join('/')}</th><td>{number(row.count)}</td></tr>)}</tbody></table></div><p className={styles.note}>Los días sin eventos no aparecen en esta tabla.</p></details>}
            <h3>Últimos eventos del período</h3><p className={styles.note}>Hasta 20 registros. Los identificadores permiten reconocer a qué usuario, grupo o desafío pertenece cada uno.</p>
            <ol className={styles.timeline}>{data.recent.map(event => <li key={event.event_id}><div className={styles.typeTitle}><strong>{label(event.event_type)}</strong><time dateTime={new Date(event.timestamp).toISOString()}>{date(event.timestamp)}</time></div>
              <p>{[event.user_id && `Usuario: ${event.user_id}`, event.group_id && `Grupo: ${event.group_id}`, event.challenge_id && `Desafío: ${event.challenge_id}`].filter(Boolean).join(' · ') || 'Sin usuario ni grupo asociado'}</p>
              {event.received_time_used && <small>Fecha de recepción: el evento llegó sin una fecha válida.</small>}
            </li>)}</ol>
          </>}
        {!showExample && result && <p className={styles.note}>Última consulta de eventos: {date(result.consultedAt)} · Zona: {timezone}</p>}
      </>}
    </div>
  </section>;
}
