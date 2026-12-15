import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { glossaryEntry, type GlossaryKey } from '../lib/glossary';
import { tr } from '../lib/i18n';
import { GlossaryArt } from './GlossaryArt';
import './help.css';

/** Evento que abre la ayuda en el glosario (lo escucha App). */
export const HELP_EVENT = 'mueblesjp:help';

export function openHelp(term?: GlossaryKey) {
  window.dispatchEvent(new CustomEvent(HELP_EVENT, { detail: { term } }));
}

const MARGIN = 12;
const WIDTH = 300;

/**
 * Botoncito "?" al lado de una etiqueta: abre una tarjeta con el dibujo y la definición del
 * término, y un enlace al glosario completo. Se cierra con Esc, tocando afuera o al hacer scroll.
 */
export function InfoTip({ term }: { term: GlossaryKey }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean; arrow: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const popId = useId();
  const entry = glossaryEntry(term);

  const place = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(WIDTH, vw - 2 * MARGIN);
    const popH = popRef.current?.offsetHeight ?? 260;
    const left = Math.min(Math.max(MARGIN, r.left + r.width / 2 - width / 2), vw - width - MARGIN);
    const below = r.bottom + 8;
    const above = below + popH > vh - MARGIN && r.top - 8 - popH > MARGIN;
    const top = above ? r.top - 8 - popH : below;
    setPos({ top, left, above, arrow: r.left + r.width / 2 - left });
  }, []);

  const close = useCallback((focusButton = false) => {
    setOpen(false);
    if (focusButton) btnRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    // Segunda pasada con el alto real de la tarjeta.
    const id = requestAnimationFrame(place);
    return () => cancelAnimationFrame(id);
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(true);
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      close();
    };
    const onScroll = (e: Event) => {
      if (popRef.current && e.target instanceof Node && popRef.current.contains(e.target)) return;
      close();
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', place);
    };
  }, [open, close, place]);

  // Dentro de un <dialog> modal, la tarjeta tiene que vivir dentro del diálogo para poder tocarse.
  const host = (btnRef.current?.closest('dialog[open]') as HTMLElement | null) ?? (typeof document !== 'undefined' ? document.body : null);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`infotip-btn ${open ? 'is-open' : ''}`}
        aria-label={tr(`Qué es: ${entry.term}`, `What is: ${entry.term}`)}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M6.1 6.1a2 2 0 1 1 2.6 1.9c-.5.2-.7.6-.7 1.1v.4" />
          <circle cx="8" cy="11.9" r=".9" className="infotip-dot" />
        </svg>
      </button>
      {open &&
        host &&
        createPortal(
          <div
            ref={popRef}
            id={popId}
            role="dialog"
            aria-label={entry.term}
            className={`infotip-pop ${pos?.above ? 'is-above' : ''}`}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: Math.min(WIDTH, window.innerWidth - 2 * MARGIN), ['--arrow' as string]: `${pos?.arrow ?? 20}px` }}
          >
            <div className="infotip-art">
              <GlossaryArt term={term} />
            </div>
            <div className="infotip-text">
              <strong>{entry.term}</strong>
              <p>{entry.short}</p>
              <button
                type="button"
                className="infotip-more"
                onClick={() => {
                  close();
                  openHelp(term);
                }}
              >
                {tr('Ver en el glosario', 'See in the glossary')}
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M6 3.5L10.5 8 6 12.5" />
                </svg>
              </button>
            </div>
          </div>,
          host,
        )}
    </>
  );
}
