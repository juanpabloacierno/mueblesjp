import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { AssemblyPlan } from '../lib/assembly';
import { backLabel } from '../lib/catalog';
import { cutSize, edgeLabel, pieceLabel } from '../lib/cutlist';
import { decorLook } from '../lib/decor';
import { mm } from '../lib/format';
import { getLang, pieceName, tr } from '../lib/i18n';
import type { Piece, ShelfUnit } from '../lib/types';
import {
  assemblyProgress,
  clampPage,
  cutKey,
  cutProgress,
  filterCuts,
  firstPendingPage,
  pageDone,
  pageKeys,
  workshopPages,
  type CutFilter,
} from '../lib/workshop';
import { EdgeIcon } from './CutList';
import { Dialog } from './Dialog';
import { HardwareChip } from './ManualParts';
import { useAssemblyImages } from './useAssemblyImages';
import './workshop.css';

export type WorkshopView = 'cortar' | 'armar';

export interface WorkshopModeProps {
  open: boolean;
  onClose: () => void;
  unit: ShelfUnit;
  plan: AssemblyPlan;
  /** Piezas del armado (las letras y nombres de los dibujos). */
  pieces: Piece[];
  /** Piezas para la lista de cortes, con las cantidades cambiadas a mano. Si falta, se usan `pieces`. */
  cutPieces?: Piece[];
  setDone: (key: string, done: boolean) => void;
  initialView?: WorkshopView;
}

/**
 * Modo taller: pantalla completa, letra grande y botones grandes para usar con las manos ocupadas.
 * "Cortar" es la lista de cortes para ir marcando; "Armar", un paso por pantalla.
 */
export function WorkshopMode(props: WorkshopModeProps) {
  const { open, onClose, unit, plan, pieces, cutPieces } = props;
  const cuts = cutProgress(cutPieces ?? pieces, unit.progress);
  const steps = assemblyProgress(plan, unit.progress);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="full"
      className="ws-dialog"
      title={
        <span className="ws-title">
          <span className="ws-title-kicker">{tr('Modo taller', 'Workshop mode')}</span>
          <span className="ws-title-name">{unit.name || tr('Sin nombre', 'Untitled')}</span>
        </span>
      }
      subtitle={tr(
        `Cortes ${cuts.done} de ${cuts.total} · Armado ${steps.done} de ${steps.total}`,
        `Cuts ${cuts.done} of ${cuts.total} · Assembly ${steps.done} of ${steps.total}`,
      )}
      actions={<WakeLockToggle />}
    >
      {open && <WorkshopBody {...props} />}
    </Dialog>
  );
}

/* ---------- Pantalla siempre encendida ---------- */

type WakeLockSentinelLike = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } };

function WakeLockToggle() {
  const supported = typeof navigator !== 'undefined' && !!(navigator as WakeLockNavigator).wakeLock;
  const [on, setOn] = useState(true);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!supported || !on) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let stopped = false;
    const acquire = async () => {
      try {
        const s = await (navigator as WakeLockNavigator).wakeLock!.request('screen');
        if (stopped) {
          void s.release().catch(() => undefined);
          return;
        }
        sentinel = s;
        setActive(true);
      } catch {
        setActive(false);
      }
    };
    void acquire();
    // El navegador la suelta al cambiar de pestaña: se vuelve a pedir al volver.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisible);
      setActive(false);
      void sentinel?.release().catch(() => undefined);
    };
  }, [supported, on]);

  if (!supported) return null;
  return (
    <button
      type="button"
      className={`ws-chip-btn ${on ? 'is-on' : ''}`}
      aria-pressed={on}
      onClick={() => setOn((v) => !v)}
      title={tr('Mantiene la pantalla encendida mientras trabajas', 'Keeps the screen on while you work')}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </svg>
      <span className="ws-chip-label">{tr('Pantalla siempre encendida', 'Keep screen on')}</span>
      <span className={`ws-dot ${on && active ? 'is-live' : ''}`} aria-hidden="true" />
    </button>
  );
}

/* ---------- Cuerpo ---------- */

function WorkshopBody({ unit, plan, pieces, cutPieces, setDone, initialView = 'armar' }: WorkshopModeProps) {
  const [view, setView] = useState<WorkshopView>(initialView);
  return (
    // Al abrir, el foco va al contenedor (sin anillo) y no al primer botón del encabezado.
    <div className="ws" tabIndex={-1} ref={(el) => el?.setAttribute('autofocus', '')}>
      <div className="ws-switch" role="tablist" aria-label={tr('Qué estás haciendo', 'What you are doing')}>
        {(['cortar', 'armar'] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'is-active' : ''} onClick={() => setView(v)}>
            {v === 'cortar' ? <CutIcon /> : <BuildIcon />}
            {v === 'cortar' ? tr('Cortar', 'Cut') : tr('Armar', 'Assemble')}
          </button>
        ))}
      </div>
      {view === 'cortar' ? (
        <CutView unit={unit} pieces={cutPieces ?? pieces} setDone={setDone} onAssemble={() => setView('armar')} />
      ) : (
        <BuildView unit={unit} plan={plan} pieces={pieces} setDone={setDone} />
      )}
    </div>
  );
}

function CutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="6" cy="17" r="2.5" />
      <path d="M8.2 8.4L20 16M8.2 15.6L20 8" />
    </svg>
  );
}

function BuildIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20V9l8-5 8 5v11" />
      <path d="M4 13h16M9 20v-7M15 20v-7" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/* ---------- Cortar ---------- */

function CutView({ unit, pieces, setDone, onAssemble }: { unit: ShelfUnit; pieces: Piece[]; setDone: WorkshopModeProps['setDone']; onAssemble: () => void }) {
  const [filter, setFilter] = useState<CutFilter>('todo');
  const progress = unit.progress;
  const count = cutProgress(pieces, progress);
  const shown = filterCuts(pieces, progress, filter);
  const m = unit.material;
  const pct = count.total ? (count.done / count.total) * 100 : 0;
  const counts: Record<CutFilter, number> = { todo: count.total, falta: count.total - count.done, hecho: count.done };
  const groups = [
    { key: 'exterior', title: m.interior.enabled ? tr('Melamina exterior', 'Exterior melamine') : tr('Melamina', 'Melamine'), list: shown.filter((p) => p.material === 'melamina' && p.finish !== 'interior') },
    { key: 'interior', title: tr('Melamina interior', 'Interior melamine'), list: shown.filter((p) => p.finish === 'interior') },
    { key: 'fondo', title: tr('Fondo', 'Back panel'), list: shown.filter((p) => p.material === 'fondo') },
  ].filter((g) => g.list.length);

  return (
    <div className="ws-cut">
      <div className="ws-progress-row">
        <div className="ws-progress" role="progressbar" aria-valuemin={0} aria-valuemax={count.total} aria-valuenow={count.done} aria-label={tr('Piezas cortadas', 'Pieces cut')}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="ws-progress-text">
          {tr(`${count.doneQty} de ${count.totalQty} piezas cortadas`, `${count.doneQty} of ${count.totalQty} pieces cut`)}
        </span>
      </div>
      <div className="ws-filters" role="group" aria-label={tr('Mostrar', 'Show')}>
        {(['todo', 'falta', 'hecho'] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
            {f === 'todo' ? tr('Todo', 'All') : f === 'falta' ? tr('Falta', 'To do') : tr('Hecho', 'Done')}
            <span className="ws-count">{counts[f]}</span>
          </button>
        ))}
      </div>

      {count.total > 0 && count.done === count.total && (
        <div className="ws-banner">
          <CheckIcon />
          <div>
            <strong>{tr('¡Todo cortado!', 'Everything is cut!')}</strong>
            <span>{tr('Separa las piezas por letra y pasa al armado.', 'Sort the pieces by letter and move on to assembly.')}</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={onAssemble}>
            {tr('Ir a armar', 'Go to assembly')}
          </button>
        </div>
      )}

      {shown.length === 0 && (
        <p className="ws-empty">{filter === 'hecho' ? tr('Todavía no marcaste ninguna pieza.', 'You have not ticked any piece yet.') : tr('No falta cortar nada.', 'Nothing left to cut.')}</p>
      )}

      {groups.map((g) => (
        <section key={g.key} className="ws-group">
          {groups.length > 1 && <h3 className="ws-group-title">{g.title}</h3>}
          <ul className="ws-cards">
            {g.list.map((p) => {
              const key = cutKey(p);
              const done = !!progress[key];
              const cut = cutSize(p, m);
              const differs = cut.length !== p.length || cut.width !== p.width;
              const finishName = p.material === 'fondo' ? backLabel(m) : p.finish === 'interior' ? m.interior.color : m.color;
              const look =
                p.material === 'fondo'
                  ? null
                  : p.finish === 'interior'
                    ? decorLook(m.interior.brand, m.interior.color, m.interior.boardType, m.interior.hasGrain)
                    : decorLook(m.brand, m.color, m.boardType, m.hasGrain);
              return (
                <li key={key}>
                  <button type="button" className={`ws-card ${done ? 'is-done' : ''}`} aria-pressed={done} onClick={() => setDone(key, !done)}>
                    <span className="ws-card-top">
                      <span className="ws-code" aria-hidden="true">
                        {p.code}
                      </span>
                      <span className="ws-qty">{p.qty}×</span>
                      <span className="ws-tick" aria-hidden="true">
                        <CheckIcon />
                      </span>
                    </span>
                    <span className="ws-card-name">{pieceLabel(p)}</span>
                    <span className="ws-dims">
                      {mm(p.length)} × {mm(p.width)}
                      <small> × {mm(p.thickness)}</small>
                    </span>
                    {differs && (
                      <span className="ws-cutsize">
                        {tr('Corte', 'Cut')}: {mm(cut.length)} × {mm(cut.width)}
                      </span>
                    )}
                    <span className="ws-card-meta">
                      {p.material === 'melamina' && (
                        <span className="ws-edges" title={tr('Tapacanto', 'Edge banding')}>
                          <EdgeIcon piece={p} size={30} />
                          <span>{edgeLabel(p)}</span>
                        </span>
                      )}
                      <span className="ws-finish">
                        {look && <span className="ws-swatch" style={{ background: look.hex }} aria-hidden="true" />}
                        {finishName}
                      </span>
                    </span>
                    {p.notes.length > 0 && <span className="ws-notes">{p.notes.join(' · ')}</span>}
                    <span className="ws-sr">{done ? tr('Cortada', 'Cut') : tr('Sin cortar', 'Not cut yet')}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---------- Armar ---------- */

function speechText(plan: AssemblyPlan, page: ReturnType<typeof workshopPages>[number], number: number, nameOf: (code: string, name: string) => string): string {
  if (page.kind === 'prep') {
    return [tr('Antes de armar.', 'Before you start.'), ...plan.prep.map((s) => `${s.title}. ${s.detail}`)].join(' ');
  }
  const s = plan.steps[page.index];
  const need = [
    ...s.pieces.map((p) => `${p.qty} ${nameOf(p.code, p.name)}`),
    ...s.hardware.map((h) => `${h.qty} ${h.label}`),
  ];
  return [
    tr(`Paso ${number}. ${s.title}.`, `Step ${number}. ${s.title}.`),
    need.length ? tr(`Necesitas: ${need.join(', ')}.`, `You need: ${need.join(', ')}.`) : '',
    s.detail,
  ]
    .filter(Boolean)
    .join(' ');
}

function BuildView({ unit, plan, pieces, setDone }: { unit: ShelfUnit; plan: AssemblyPlan; pieces: Piece[]; setDone: WorkshopModeProps['setDone'] }) {
  const pages = useMemo(() => workshopPages(plan), [plan]);
  const [index, setIndex] = useState(() => firstPendingPage(plan, unit.progress));
  const { images, failed } = useAssemblyImages(plan, pieces);
  const progress = unit.progress;
  const total = assemblyProgress(plan, progress);
  const allDone = total.total > 0 && total.done === total.total;
  const [celebrate, setCelebrate] = useState(false);
  const prevDone = useRef(allDone);
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const stageRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);

  const page = pages[clampPage(index, pages.length)];
  const i = clampPage(index, pages.length);
  const stepNumber = page?.kind === 'step' ? page.index + 1 : 0;
  const done = page ? pageDone(plan, page, progress) : false;
  const nameOf = (code: string, name: string) => {
    const p = pieces.find((x) => x.code === code);
    return p ? pieceLabel(p) : pieceName(name);
  };

  // Fiesta solo cuando se termina el último paso, no al abrir algo ya terminado.
  useEffect(() => {
    if (allDone && !prevDone.current) setCelebrate(true);
    prevDone.current = allDone;
  }, [allDone]);

  const go = (next: number) => {
    setIndex(clampPage(next, pages.length));
    stageRef.current?.scrollTo?.({ top: 0 });
  };

  // Al cambiar de paso o cerrar, se corta la lectura en voz alta.
  useEffect(() => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [i, canSpeak]);
  useEffect(() => () => void (canSpeak && window.speechSynthesis.cancel()), [canSpeak]);

  const toggleDone = () => {
    if (!page) return;
    const next = !done;
    for (const k of pageKeys(plan, page)) setDone(k, next);
    // Al marcar un paso, pasa al siguiente (un respiro para ver la tilde).
    if (next && i < pages.length - 1) window.setTimeout(() => go(i + 1), 350);
  };

  const speak = () => {
    if (!canSpeak || !page) return;
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(speechText(plan, page, stepNumber, nameOf));
    const lang = getLang() === 'en' ? 'en' : 'es';
    u.lang = lang === 'en' ? 'en-US' : 'es-ES';
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  };

  // Flechas y espacio, salvo cuando se escribe o hay un botón con foco.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select') || (e.key === ' ' && t.closest('button')))) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        go(i + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        go(i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse') return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? i + 1 : i - 1);
  };

  if (!page) return <p className="ws-empty">{tr('Corrige los errores para ver los pasos de armado.', 'Fix the errors to see the assembly steps.')}</p>;

  const step = page.kind === 'step' ? plan.steps[page.index] : null;
  const img = step ? images[page.kind === 'step' ? page.index : 0] : undefined;
  const pct = total.total ? (total.done / total.total) * 100 : 0;

  return (
    <div className="ws-build">
      <div className="ws-progress-row">
        <div className="ws-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total.total} aria-valuenow={total.done} aria-label={tr('Armado', 'Assembly')}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="ws-progress-text">{tr(`${total.done} de ${total.total} hechos`, `${total.done} of ${total.total} done`)}</span>
      </div>

      <nav className="ws-dots" aria-label={tr('Pasos', 'Steps')}>
        {pages.map((p, k) => {
          const d = pageDone(plan, p, progress);
          const label = p.kind === 'prep' ? tr('Antes de armar', 'Before you start') : tr(`Paso ${p.index + 1}`, `Step ${p.index + 1}`);
          return (
            <button
              key={k}
              type="button"
              className={`ws-dotbtn ${k === i ? 'is-current' : ''} ${d ? 'is-done' : ''}`}
              aria-label={label + (d ? tr(' (hecho)', ' (done)') : '')}
              aria-current={k === i ? 'step' : undefined}
              onClick={() => go(k)}
            >
              {p.kind === 'prep' ? '0' : p.index + 1}
            </button>
          );
        })}
      </nav>

      <div className="ws-stage" ref={stageRef} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipe.current = null)}>
        <div className="ws-step-head">
          <span className="ws-step-kicker">
            {page.kind === 'prep' ? tr('Antes de empezar', 'Before you begin') : tr(`Paso ${stepNumber} de ${plan.steps.length}`, `Step ${stepNumber} of ${plan.steps.length}`)}
          </span>
          <h3 className="ws-step-title">{page.kind === 'prep' ? tr('Antes de armar', 'Before you start') : step!.title}</h3>
          {canSpeak && (
            <button type="button" className={`ws-chip-btn ${speaking ? 'is-on' : ''}`} onClick={speak} aria-pressed={speaking}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
                {speaking ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />}
              </svg>
              <span className="ws-chip-label">{speaking ? tr('Detener', 'Stop') : tr('Leer en voz alta', 'Read aloud')}</span>
            </button>
          )}
        </div>

        {page.kind === 'prep' ? (
          <ol className="ws-prep">
            {plan.prep.map((s) => {
              const d = !!progress[s.key];
              return (
                <li key={s.key}>
                  <button type="button" className={`ws-prep-item ${d ? 'is-done' : ''}`} aria-pressed={d} onClick={() => setDone(s.key, !d)}>
                    <span className="ws-box" aria-hidden="true">
                      <CheckIcon />
                    </span>
                    <span className="ws-prep-text">
                      <strong>{s.title}</strong>
                      <span>{s.detail}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="ws-step">
            <figure className="ws-figure">
              {img ? (
                <img src={img} alt={tr(`Paso ${stepNumber}: ${step!.title}`, `Step ${stepNumber}: ${step!.title}`)} width={960} height={720} />
              ) : (
                <div className="ws-figure-placeholder">
                  {failed ? tr('Este navegador no puede dibujar los pasos.', 'This browser cannot draw the steps.') : tr('Dibujando…', 'Drawing…')}
                </div>
              )}
              {done && (
                <span className="ws-figure-done" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
            </figure>
            <div className="ws-step-info">
              {(step!.pieces.length > 0 || step!.hardware.length > 0) && (
                <div className="ws-need">
                  <span className="ws-need-title">{tr('Necesitas', 'You need')}</span>
                  <div className="ws-need-list">
                    {step!.pieces.map((p) => (
                      <span key={p.code} className="need-piece" title={nameOf(p.code, p.name)}>
                        <span className="code">{p.code}</span>
                        <span className="num">{p.qty}×</span>
                        <span className="need-name">{nameOf(p.code, p.name)}</span>
                      </span>
                    ))}
                    {step!.hardware.map((h) => (
                      <HardwareChip key={h.label} h={h} />
                    ))}
                  </div>
                </div>
              )}
              {step!.detail && <p className="ws-detail">{step!.detail}</p>}
            </div>
          </div>
        )}
      </div>

      <div className="ws-nav">
        <button type="button" className="ws-navbtn" onClick={() => go(i - 1)} disabled={i === 0}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span>{tr('Anterior', 'Previous')}</span>
        </button>
        <button type="button" className={`ws-donebtn ${done ? 'is-done' : ''}`} aria-pressed={done} onClick={toggleDone}>
          <span className="ws-box" aria-hidden="true">
            <CheckIcon />
          </span>
          {done ? tr('Hecho', 'Done') : page.kind === 'prep' ? tr('Listo, a armar', 'Ready, let’s build') : tr('Marcar hecho', 'Mark done')}
        </button>
        <button type="button" className="ws-navbtn" onClick={() => go(i + 1)} disabled={i === pages.length - 1}>
          <span>{tr('Siguiente', 'Next')}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {celebrate && (
        <div className="ws-celebrate" role="status">
          <div className="ws-confetti" aria-hidden="true">
            {Array.from({ length: 36 }, (_, k) => (
              // Posición y demora "al azar" pero fijas (sin Math.random en el render).
              <span key={k} style={{ ['--k' as string]: k, ['--x' as string]: `${(k * 37) % 100}%`, ['--d' as string]: `${((k * 7) % 12) * 0.07}s` }} />
            ))}
          </div>
          <div className="ws-celebrate-card">
            <span className="ws-celebrate-icon" aria-hidden="true">
              <CheckIcon />
            </span>
            <strong>{tr('¡Listo! Tu mueble está armado', 'Done! Your unit is assembled')}</strong>
            <span>{tr('Revisa que esté a escuadra, ajusta las puertas y disfrútalo.', 'Check it is square, adjust the doors and enjoy it.')}</span>
            <button type="button" className="btn btn-primary" onClick={() => setCelebrate(false)}>
              {tr('Seguir', 'Continue')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
