import { useEffect } from 'react';
import { useAnalytics } from '../analytics/useAnalytics';
import { METRIC_IDS, type BlockView, type ActiveDraft } from '../analytics/types';
import { describeActiveFilter, includesToday, validateActiveDraft } from '../analytics/filters';
import { useSession } from '../session/useSession';
import { MetricBlock } from '../components/analytics/MetricBlock';
import { MetricValue } from '../components/analytics/MetricValue';
import { ActivePeriodFilter } from '../components/analytics/ActivePeriodFilter';
import { DataFreshnessNotice } from '../components/analytics/DataFreshnessNotice';
import { HorizontalBarChart } from '../components/analytics/HorizontalBarChart';
import { DataTable } from '../components/analytics/DataTable';
import { useTasksCompetencies } from '../analytics/tasks-competencies/useTasksCompetencies';
import { TasksCompetenciesSection } from '../components/analytics/tasks-competencies/TasksCompetenciesSection';
import { useDemographics } from '../analytics/demographics/useDemographics';
import { DemographicsSection } from '../components/analytics/demographics/DemographicsSection';
import styles from './DashboardPage.module.css';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/form/Button';

function visibleResult(view: BlockView) {
  if (view.status === 'ready' || view.status === 'stale') return view.result;
  if (view.status === 'invalidFilter' || view.status === 'pendingFilter') return view.retainedPrevious;
  return null;
}

export function DashboardPage() {
  const { profile } = useSession();
  const { state, store } = useAnalytics();
  const tc = useTasksCompetencies();
  const demo = useDemographics();
  const view = state.blocks.M1.view;
  const result = visibleResult(view);
  const active = state.blocks.M2;
  const activeResult = visibleResult(active.view);
  const topAppsResult = visibleResult(state.blocks.M4.view);
  const activeSelection = activeResult?.selection ?? (active.view.status === 'loading' ? active.view.selection : active.appliedSelection);
  function changeActive(draft: ActiveDraft) {
    const validation = validateActiveDraft(draft);
    if (validation.valid) void store.apply(validation.selection, draft);
    else store.invalidate('M2', draft, validation);
  }
  useEffect(() => {
    METRIC_IDS.forEach((id) => { void store.ensureLoaded(id); });
    (['TC1', 'TC2', 'TC3', 'TC4', 'TC5', 'TC6'] as const).forEach((id) => { void tc.store.ensureLoaded(id); });
    (['DD1', 'DD2', 'DD3', 'DD4'] as const).forEach((id) => { void demo.store.ensureLoaded(id); });
  }, [store, tc.store, demo.store]);
  function refreshAll() {
    void store.refreshAll();
    void tc.store.refreshAll();
    void demo.store.refreshAll();
  }
  return <div className={styles.dashboard}>
    <PageHeader eyebrow="Panel de analíticas" title={<>Hola, {profile?.username}</>} description={<DataFreshnessNotice />} actions={<Button type="button" onClick={refreshAll}>Actualizar</Button>} />
    <div className={styles.sectionHeading}><h2>Actividad y uso</h2><p>Una mirada a tu comunidad y sus hábitos.</p></div>
    <div className={styles.grid}>
      <MetricBlock title="Usuarios registrados" help="Total de usuarios sincronizados desde la app" view={view} retry={() => { void store.refresh('M1'); }}>
        {result?.payload.metricId === 'M1' && <>
          <MetricValue value={result.payload.totalUsers} />
          {result.payload.totalUsers === 0 && <p>Todavía no hay usuarios registrados</p>}
        </>}
      </MetricBlock>
      <MetricBlock title="Usuarios activos" help="Usuarios con actividad registrada por la app en el período" view={active.view}
        retry={() => { void store.refresh('M2'); }}>
        {activeResult?.payload.metricId === 'M2' && <MetricValue value={activeResult.payload.activeUsers} />}
        {active.draftFilter.metricId === 'M2' && <ActivePeriodFilter draft={active.draftFilter} validation={active.validation} onChange={changeActive} />}
        <p className="analytics-note">La fecha corresponde al calendario local del teléfono del usuario.</p>
        {activeSelection?.metricId === 'M2' && <>
          <p>{describeActiveFilter(activeSelection.filter)}</p>
          {active.validation.valid && includesToday(activeSelection.filter) && <p>El período en curso puede estar incompleto hasta la próxima sincronización.</p>}
        </>}
      </MetricBlock>
      <MetricBlock wide title="Top 5 de apps" help="Promedio de minutos por día de uso de cada app, sobre todo el historial. No incluye los días en que la app no se usó"
        view={state.blocks.M4.view} retry={() => { void store.refresh('M4'); }}>
        {topAppsResult?.payload.metricId === 'M4' && topAppsResult.payload.items.length > 0 && <>
          <HorizontalBarChart items={topAppsResult.payload.items} />
          <details className="analytics-details"><summary>Ver datos de uso por app</summary><DataTable items={topAppsResult.payload.items} /></details>
        </>}
      </MetricBlock>

    </div>
    <DemographicsSection state={demo.state} store={demo.store} />
    <TasksCompetenciesSection state={tc.state} store={tc.store} />
    <details className="analytics-details analytics-pending"><summary>Más indicadores de actividad</summary><div className={styles.grid}>
      <MetricBlock title="Tiempo de pantalla por rango de edad"
        help="Promedio de minutos diarios por usuario, dando el mismo peso a cada persona y considerando sus días con datos, sobre todo el historial disponible."
        view={state.blocks.M3.view} retry={() => { void store.refresh('M3'); }} />

      <MetricBlock title="Registros por mes de alta" view={state.blocks.M5.view} retry={() => { void store.refresh('M5'); }} />
    </div></details>
  </div>;
}
