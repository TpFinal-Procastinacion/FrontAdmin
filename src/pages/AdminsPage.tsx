import { PageHeader } from '../components/ui/PageHeader';
import { ScrollRegion } from '../components/ui/ScrollRegion';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/form/Button';
import { Alert } from '../components/form/Alert';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../session/useSession';
import { ApiError } from '../api/errors';
import { useAccounts } from '../admins/useAccounts';
import { accountAccess } from '../admins/account-rules';
import { errorMessage } from '../admins/error-messages';
import { CreateAccountForm, EditAccountForm, DeleteAccountDialog, ResetPasswordDialog } from '../admins/components/AccountForms';
import type { AdminAccount, OperationState, PanelState } from '../admins/types';
import styles from '../admins/components/Accounts.module.css';
export function AdminsPage() {
  const { snapshot } = useSession();
  return snapshot.status === 'authenticated' ? <AccountsScreen key={`${snapshot.generation}:${snapshot.adminId}`} /> : null;
}
function AccountsScreen() {
  const accounts = useAccounts(); const [panel, setPanel] = useState<PanelState>({ kind: 'none' });
  const [detailMessage, setDetailMessage] = useState(''); const [dialog, setDialog] = useState<'delete' | 'reset' | null>(null);
  const [lastCreate, setLastCreate] = useState('');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const term = search.trim().toLocaleLowerCase('es');
  const visibleAccounts = accounts.list.accounts.filter(account =>
    (!term || `${account.username} ${account.email ?? ''}`.toLocaleLowerCase('es').includes(term)) &&
    (stateFilter === 'all' || account.isActive === (stateFilter === 'active')));
  const activeCount = accounts.list.accounts.filter(account => account.isActive).length;
  const panelRef = useRef(panel); panelRef.current = panel;
  const panelVersion = useRef(0); const renderedVersion = panelVersion.current;
  const alive = useRef(true);
  const focusAfterClose = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const heading = useRef<HTMLHeadingElement>(null); const panelHeading = useRef<HTMLHeadingElement>(null); const createButton = useRef<HTMLButtonElement>(null);
  const selected = panel.kind === 'account' ? panel.account : null;
  const key = selected ? `account:${selected.username}` : '$create'; const op = accounts.ops[key] ?? accounts.idle; const pending = op.kind === 'submitting';
  const stillSelected = (username: string) => alive.current && panelRef.current.kind === 'account' && panelRef.current.account.username === username;
  const choose = async (account: AdminAccount) => {
    ++panelVersion.current;
    accounts.cancelDetail(); setDialog(null); setPanel({ kind: 'account', account }); setDetailMessage('Consultando cuenta…');
    try { const result = await accounts.detail(account); if (result) { setPanel({ kind: 'account', account: result }); setDetailMessage(''); } }
    catch (error) {
      if (error instanceof ApiError && ['aborted', 'unauthorized'].includes(error.kind)) return;
      if (error instanceof ApiError && error.kind === 'notFound') { setPanel({ kind: 'none' }); void accounts.reload(); }
      setDetailMessage(errorMessage(error));
    }
  };
  useEffect(() => { if (panel.kind !== 'none') panelHeading.current?.focus(); }, [panel.kind, selected?.username]);
  useEffect(() => { if (panel.kind === 'none' && focusAfterClose.current) { focusAfterClose.current = false; heading.current?.focus(); } }, [panel.kind]);
  useEffect(() => {
    setPanel(previous => {
      if (previous.kind !== 'account') return previous;
      const updated = accounts.list.accounts.find(a => a.username === previous.account.username);
      return updated && updated !== previous.account ? { kind: 'account', account: updated } : previous;
    });
  }, [accounts.list.accounts]);
  useEffect(() => {
    if (accounts.list.error === 'No tenés permiso para ver esta sección') { setDialog(null); setPanel({ kind: 'none' }); }
  }, [accounts.list.error]);
  useEffect(() => {
    if (op.kind === 'error' && op.message === 'Esa cuenta ya no existe') { setDialog(null); setPanel({ kind: 'none' }); }
  }, [op]);
  const closePanel = () => { ++panelVersion.current; accounts.cancelDetail(); setPanel({ kind: 'none' }); setDetailMessage(''); };
  if (accounts.list.error === 'No tenés permiso para ver esta sección') return <section><PageHeader title="Administradores" /><p role="alert">{accounts.list.error}</p><Button variant="secondary" type="button" onClick={() => void accounts.reload()}>Reintentar</Button></section>;
  const status = (state: OperationState, opKey: string) => state.kind === 'idle' ? null : <div><Alert kind={state.kind === 'error' ? 'error' : state.kind === 'uncertain' ? 'warning' : state.kind === 'success' ? 'success' : 'info'}>{state.kind === 'submitting' ? 'Hay una operación en curso para esta cuenta' : state.message}</Alert>{state.kind === 'uncertain' && state.attempt && <Button variant="secondary" type="button" disabled={accounts.checking[opKey]} onClick={() => void accounts.check(opKey, state.attempt!, state.action)}>Comprobar</Button>}{accounts.verify[opKey] && <p role="status">{accounts.verify[opKey]}</p>}</div>;
  return <section className={styles.page}><PageHeader eyebrow="Control de acceso" title="Administradores" description="Administrá las cuentas y los permisos de acceso al panel." actions={<><Button ref={createButton} type="button" onClick={() => { ++panelVersion.current; accounts.cancelDetail(); setPanel({ kind: 'create' }); setDetailMessage(''); }}>Nueva cuenta</Button><Button variant="secondary" type="button" onClick={() => void accounts.reload()}>Actualizar</Button></>} />
    {accounts.list.loaded && <dl className={styles.overview}>
      <div><dt>Total de cuentas</dt><dd>{accounts.list.accounts.length}</dd></div>
      <div><dt>Cuentas activas</dt><dd>{activeCount}</dd></div>
      <div><dt>Cuentas inactivas</dt><dd>{accounts.list.accounts.length - activeCount}</dd></div>
    </dl>}
    {accounts.list.loading && <p role="status">Actualizando lista…</p>}{accounts.list.error && <div role="alert">{accounts.list.staleNotice ? 'No se pudo actualizar. Se conserva la última lista disponible.' : accounts.list.error}<Button variant="secondary" type="button" onClick={() => void accounts.reload()}>Reintentar</Button></div>}
    {panel.kind === 'none' && detailMessage && <p role="alert">{detailMessage}</p>}<div className={`${styles.columns} ${panel.kind !== 'none' ? styles.withPanel : ''}`}><section className={styles.list} aria-labelledby="accounts-list"><div className={styles.listHeading}><div><h2 ref={heading} tabIndex={-1} id="accounts-list">Cuentas</h2><p>Elegí una cuenta para editar sus datos o su acceso.</p></div><span className={styles.count}>{visibleAccounts.length} de {accounts.list.accounts.length}</span></div>
      <div className={styles.filters}>
        <label>Buscar cuenta<input type="search" placeholder="Usuario o email" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Estado de la cuenta<select value={stateFilter} onChange={event => setStateFilter(event.target.value)}><option value="all">Todos los estados</option><option value="active">Activas</option><option value="inactive">Inactivas</option></select></label>
      </div>
      {accounts.list.loaded && accounts.list.accounts.length > 0 && visibleAccounts.length === 0 && <div className={styles.empty}><h3>No encontramos cuentas con esos filtros</h3><p>Probá con otro usuario, email o estado.</p><Button variant="secondary" onClick={() => { setSearch(''); setStateFilter('all'); }}>Limpiar filtros</Button></div>}
      <p className={styles.mobileHint}>Deslizá la tabla para ver todas las columnas.</p>{accounts.list.loaded && !accounts.list.accounts.length && <p>No hay cuentas para mostrar</p>}<ScrollRegion label="Cuentas de administradores"><table className={styles.table}><caption className="visually-hidden">Cuentas de administradores</caption><thead><tr><th scope="col">Usuario</th><th scope="col">Email</th><th scope="col">Rol</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead><tbody>{visibleAccounts.map(account => { const access = accountAccess(account); return <tr key={account.username} data-selected={selected?.username === account.username || undefined}><th scope="row"><span className={styles.identity}><span className={styles.avatar} aria-hidden="true">{account.username.slice(0, 2).toUpperCase()}</span><span>{account.username}</span></span></th><td>{account.email ?? 'Sin email'}</td><td><Badge>{account.rol}</Badge></td><td><span className={`${styles.state} ${account.isActive ? styles.active : styles.inactive}`}>{account.isActive ? 'Activa' : 'Inactiva'}</span></td><td className={styles.actionsCell}>{access === 'manageable' ? <Button variant="secondary" type="button" onClick={() => void choose(account)} aria-label={`Gestionar ${account.username}`} aria-pressed={selected?.username === account.username}>Gestionar</Button> : <p>{access === 'protected' ? 'Cuenta protegida' : 'Esta cuenta no se puede gestionar desde el panel'}</p>}{status(accounts.ops[`account:${account.username}`] ?? accounts.idle, `account:${account.username}`)}</td></tr>; })}</tbody></table></ScrollRegion>{Object.entries(accounts.ops).filter(([opKey]) => opKey.startsWith('account:') && !accounts.list.accounts.some(a => `account:${a.username}` === opKey)).map(([opKey, state]) => <div key={opKey}>{status(state, opKey)}</div>)}{accounts.ops.$create && panel.kind !== 'create' && status(accounts.ops.$create, '$create')}</section>
    {panel.kind !== 'none' && <section className={styles.panel} aria-labelledby="account-panel"><div className={styles.panelHeading}><h2 id="account-panel" tabIndex={-1} ref={panelHeading}>{panel.kind === 'create' ? 'Nueva cuenta' : selected!.username}</h2><Button variant="secondary" type="button" onClick={closePanel}>Cerrar panel</Button></div><p className={styles.panelIntro}>{panel.kind === 'create' ? 'Completá los datos para dar acceso a un nuevo administrador.' : 'Actualizá el email, el estado o las credenciales de esta cuenta.'}</p>{panel.kind === 'create' ? <><CreateAccountForm pending={pending} submit={async body => { const submittedVersion = panelVersion.current; setLastCreate(body.username); const ok = await accounts.mutate('create', null, body); if (ok && alive.current && panelVersion.current === submittedVersion && panelRef.current.kind === 'create') { setPanel({ kind: 'none' }); createButton.current?.focus(); } return ok; }} />{status(op, '$create')}{op.kind === 'error' && op.message === 'El usuario o el email pueden estar en uso' && <p>Revisá el usuario o el email e intentá nuevamente.<Button variant="secondary" type="button" disabled={accounts.checking.$create} onClick={() => void accounts.check('$create', { username: lastCreate }, 'username')}>Comprobar usuario</Button></p>}</> : selected && <>{detailMessage && <div role="status">{detailMessage}{detailMessage !== 'Consultando cuenta…' && <Button variant="secondary" type="button" onClick={() => void choose(selected)}>Reintentar consulta</Button>}</div>}{accountAccess(selected) === 'manageable' ? <><EditAccountForm key={selected.username} account={selected} pending={pending} submit={body => accounts.mutate('edit', selected, body)} /><div className={styles.accountActions}><h3>Acciones de la cuenta</h3><p>Restablecé el acceso o eliminá esta cuenta cuando deje de ser necesaria.</p><div className={styles.toolbar}><Button variant="secondary" disabled={pending} type="button" onClick={() => setDialog('reset')}>Restablecer contraseña…</Button><Button variant="danger" disabled={pending} type="button" onClick={() => setDialog('delete')}>Eliminar…</Button></div></div>{pending && <p role="status">Esperá a que termine la operación en curso para modificar esta cuenta</p>}{dialog === 'delete' && <DeleteAccountDialog account={selected} pending={pending} close={() => setDialog(null)} confirm={() => { void accounts.mutate('delete', selected).then(ok => { if (stillSelected(selected.username) && panelVersion.current === renderedVersion) { setDialog(null); if (ok) { focusAfterClose.current = true; setPanel({ kind: 'none' }); } } }); }} />}{dialog === 'reset' && <ResetPasswordDialog account={selected} pending={pending} message={op.kind !== 'idle' && op.kind !== 'submitting' ? op.message : undefined} close={() => { if (stillSelected(selected.username) && panelVersion.current === renderedVersion) setDialog(null); }} submit={body => accounts.mutate('reset', selected, body)} />}</> : <p>Cuenta protegida o no gestionable</p>}</>}</section>}
    </div></section>;
}
