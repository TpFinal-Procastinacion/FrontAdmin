import { Alert } from '../../components/form/Alert';
import { profileCopy as copy } from '../copy';
import type { OperationState } from '../types';
export function OperationNotice({ state, password = false }: { state: OperationState; password?: boolean }) {
  if (state.kind === 'success') return <Alert kind="success">{copy.emailUpdated}</Alert>;
  if (state.kind === 'uncertain') return <Alert kind="warning">{state.cause === 'network' ? copy.networkCause : state.cause === 'server' ? copy.serverCause : copy.invalidCause} {password ? copy.passwordUncertain : copy.emailUncertain}</Alert>;
  if (state.kind === 'error') return <Alert kind="error">{state.error === 'accountNotEditable' ? password ? copy.passwordNotEditable : copy.emailNotEditable : password ? copy.passwordFailed : copy.emailFailed}</Alert>;
  return null;
}
