export type IconName = 'info' | 'warning' | 'error' | 'success' | 'lock' | 'menu';
const paths: Record<IconName, string> = {
  info: 'M12 16v-4m0-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  warning: 'm12 3 10 18H2L12 3Zm0 6v5m0 3h.01',
  error: 'm9 9 6 6m0-6-6 6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  success: 'm8 12 3 3 5-6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10Zm7 5v2',
  menu: 'M4 6h16M4 12h16M4 18h16',
};
export function Icon({ name }: { name: IconName }) { return <svg className="icon" data-icon={name} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={paths[name]} /></svg>; }
