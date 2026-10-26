import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './Dialog.module.css';
import { Button } from './form/Button';
export function Dialog({ title, description, children, onClose, pending = false, alert = false, initialFocusSelector = '[data-initial-focus]' }: { title: string; description: string; children: ReactNode; onClose: () => void; pending?: boolean; alert?: boolean; initialFocusSelector?: string }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose); close.current = onClose;
  const blocked = useRef(pending); blocked.current = pending;
  const initial = useRef(initialFocusSelector);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = box.current;
    const native = typeof dialog?.showModal === 'function';
    if (native) dialog?.showModal(); else dialog?.setAttribute('open', '');
    const backgrounds = Array.from(document.body.children).filter((element): element is HTMLElement => element instanceof HTMLElement && !element.contains(box.current));
    const previousInert = backgrounds.map(element => element.inert);
    backgrounds.forEach(element => { element.inert = true; });
    const focusable = () => Array.from(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]') ?? []);
    (box.current?.querySelector<HTMLElement>(initial.current) ?? focusable()[0] ?? box.current)?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); if (!blocked.current) close.current(); }
      if (event.key === 'Tab') {
        const items = focusable();
        const first = items[0]; const last = items[items.length - 1];
        if (!first) { event.preventDefault(); box.current?.focus(); }
        else if (event.shiftKey && (document.activeElement === first || !box.current?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !box.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    const focusin = (event: FocusEvent) => { if (event.target instanceof Node && !box.current?.contains(event.target)) (focusable()[0] ?? box.current)?.focus(); };
    document.addEventListener('keydown', keydown); document.addEventListener('focusin', focusin);
    return () => { document.removeEventListener('keydown', keydown); document.removeEventListener('focusin', focusin); if (native && dialog?.open) dialog.close(); backgrounds.forEach((element, index) => { element.inert = previousInert[index]; }); if (opener?.isConnected) opener.focus(); };
  }, []);
  return createPortal(<dialog ref={box} tabIndex={-1} className={styles.dialog} role={alert ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}><h2 id={`${id}-title`}>{title}</h2><p id={`${id}-description`}>{description}</p>{children}<Button variant="secondary" type="button" data-initial-focus disabled={pending} onClick={onClose}>Cancelar</Button></dialog>, document.body);
}
