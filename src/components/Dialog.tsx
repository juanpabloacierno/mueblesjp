import { useEffect, useId, useRef, type ReactNode } from 'react';
import { tr } from '../lib/i18n';
import './dialog.css';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Línea chica debajo del título. */
  subtitle?: ReactNode;
  /** Botones u otra cosa a la derecha del título. */
  actions?: ReactNode;
  /** Pie fijo (botones principales). */
  footer?: ReactNode;
  /** Ancho máximo: md 560, lg 920, xl 1200; full ocupa toda la pantalla (modo taller). */
  size?: 'md' | 'lg' | 'xl' | 'full';
  /** Clase extra para el contenedor. */
  className?: string;
  children: ReactNode;
}

/**
 * Ventana modal accesible sobre <dialog>: atrapa el foco, cierra con Esc o tocando afuera,
 * bloquea el scroll de atrás y en el celular se abre como hoja de pantalla completa.
 */
export function Dialog({ open, onClose, title, subtitle, actions, footer, size = 'lg', className = '', children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      // showModal no existe en algunos entornos de prueba: se abre igual sin modal.
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      document.documentElement.classList.add('has-dialog');
    } else if (!open && el.open) {
      el.close();
    }
    return () => {
      if (!document.querySelector('dialog.dlg[open]')) document.documentElement.classList.remove('has-dialog');
    };
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      closeRef.current();
    };
    const onClick = (e: MouseEvent) => {
      // Clic en el fondo (fuera de la caja): cierra.
      if (e.target === el) closeRef.current();
    };
    el.addEventListener('cancel', onCancel);
    el.addEventListener('click', onClick);
    return () => {
      el.removeEventListener('cancel', onCancel);
      el.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <dialog ref={ref} className={`dlg dlg-${size} ${className}`} aria-labelledby={titleId}>
      {open && (
        <div className="dlg-box">
          <header className="dlg-head">
            <div className="dlg-titles">
              <h2 id={titleId}>{title}</h2>
              {subtitle && <p>{subtitle}</p>}
            </div>
            {actions && <div className="dlg-actions">{actions}</div>}
            <button type="button" className="dlg-close" onClick={onClose} aria-label={tr('Cerrar', 'Close')}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </header>
          <div className="dlg-body">{children}</div>
          {footer && <footer className="dlg-foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
