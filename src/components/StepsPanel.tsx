import type { AssemblyPlan } from '../lib/assembly';
import { pieceLabel } from '../lib/cutlist';
import { pieceName, tr } from '../lib/i18n';
import type { Piece, ShelfUnit } from '../lib/types';
import { HardwareChip, PieceCard } from './ManualParts';
import { CopyButton } from './ui';
import { useAssemblyImages } from './useAssemblyImages';

interface Props {
  unit: ShelfUnit;
  plan: AssemblyPlan;
  pieces: Piece[];
  setDone: (key: string, done: boolean) => void;
  reset: () => void;
  notify: (msg: string) => void;
  /** Abre el modo taller (pantalla completa, un paso por pantalla). */
  onWorkshop?: (view: 'cortar' | 'armar') => void;
}

function manualText(unit: ShelfUnit, plan: AssemblyPlan): string {
  const lines = [tr(`*Armado: ${unit.name}*`, `*Assembly: ${unit.name}*`)];
  if (plan.prep.length) {
    lines.push('', tr('_Antes de armar_', '_Before you start_'));
    plan.prep.forEach((s) => lines.push(`• *${s.title}*: ${s.detail}`));
  }
  plan.steps.forEach((s, i) => {
    lines.push('', `*${i + 1}. ${s.title}*`);
    const need = [...s.pieces.map((p) => `${p.code} ×${p.qty}`), ...s.hardware.map((h) => `${h.label} ×${h.qty}`)];
    if (need.length) lines.push(tr(`Necesitas: ${need.join(', ')}`, `You need: ${need.join(', ')}`));
    if (s.detail) lines.push(s.detail);
  });
  return lines.join('\n');
}

/** Llave inglesa: botón del modo taller. */
export function WorkshopIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3.6 17.1a1.9 1.9 0 0 0 2.7 2.7l5.7-5.7a4 4 0 0 0 5.1-5.4l-2.5 2.5-2.2-.6-.6-2.2z" />
    </svg>
  );
}

export function StepsPanel({ unit, plan, pieces, setDone, reset, notify, onWorkshop }: Props) {
  const { images, failed } = useAssemblyImages(plan, pieces);
  // Nombre de cada letra (el escrito a mano en el despiece, si lo hay).
  const nameOf = (code: string, name: string) => {
    const p = pieces.find((x) => x.code === code);
    return p ? pieceLabel(p) : pieceName(name);
  };

  if (plan.steps.length === 0) return <p className="empty-note">{tr('Corrige los errores de arriba para ver las instrucciones de armado.', 'Fix the errors above to see the assembly instructions.')}</p>;

  const all = [...plan.prep.map((s) => s.key), ...plan.steps.map((s) => s.key)];
  const done = all.filter((k) => unit.progress[k]).length;
  const groups: { title: string; list: Piece[] }[] = unit.material.interior.enabled
    ? [
        { title: tr('Melamina exterior', 'Exterior melamine'), list: pieces.filter((p) => p.material === 'melamina' && p.finish !== 'interior') },
        { title: tr('Melamina interior', 'Interior melamine'), list: pieces.filter((p) => p.finish === 'interior') },
        { title: tr('Fondo', 'Back panel'), list: pieces.filter((p) => p.material === 'fondo') },
      ]
    : [
        { title: tr('Melamina', 'Melamine'), list: pieces.filter((p) => p.material === 'melamina') },
        { title: tr('Fondo', 'Back panel'), list: pieces.filter((p) => p.material === 'fondo') },
      ];

  return (
    <div className="panel-body manual">
      <div className="card">
        <div className="card-title">
          <h3>{tr('Instrucciones de armado', 'Assembly instructions')}</h3>
          <p>
            {tr(`${done} de ${all.length} pasos hechos`, `${done} of ${all.length} steps done`)}
          </p>
        </div>
        <div className="progress-bar" aria-hidden="true" style={{ marginBottom: 12 }}>
          <span style={{ width: `${(done / all.length) * 100}%` }} />
        </div>
        <div className="toolbar no-print">
          {onWorkshop && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onWorkshop('armar')} title={tr('Pantalla completa, un paso por pantalla y letra grande', 'Full screen, one step per screen, large type')}>
              <WorkshopIcon />
              {tr('Modo taller', 'Workshop mode')}
            </button>
          )}
          <CopyButton className="btn btn-sm" label={tr('Copiar instrucciones', 'Copy instructions')} text={() => manualText(unit, plan)} onCopied={notify} />
          {done > 0 && (
            <button type="button" className="btn btn-sm" onClick={reset}>
              {tr('Empezar de nuevo', 'Start over')}
            </button>
          )}
        </div>
      </div>

      <section className="card">
        <div className="card-title">
          <h3>{tr('Piezas', 'Pieces')}</h3>
          <p>{tr('Las letras son las mismas del despiece. En naranja, los cantos con tapacanto.', 'The letters match the cut list. Edges with edge banding are shown in orange.')}</p>
        </div>
        {groups
          .filter((g) => g.list.length)
          .map((g) => (
            <div key={g.title} className="piece-group">
              {groups.filter((x) => x.list.length).length > 1 && <h4 className="piece-group-title">{g.title}</h4>}
              <div className="piece-grid">
                {g.list.map((p) => (
                  <PieceCard key={p.code} piece={p} />
                ))}
              </div>
            </div>
          ))}
        {plan.hardware.length > 0 && (
          <>
            <h4 className="piece-group-title">{tr('Herrajes', 'Hardware')}</h4>
            <div className="hw-grid">
              {plan.hardware.map((h) => (
                <HardwareChip key={h.label} h={h} />
              ))}
            </div>
          </>
        )}
      </section>

      {plan.prep.length > 0 && (
        <section className="card">
          <div className="card-title">
            <h3>{tr('Antes de armar', 'Before you start')}</h3>
          </div>
          <ul className="prep-list">
            {plan.prep.map((s) => (
              <li key={s.key} className={unit.progress[s.key] ? 'done' : ''}>
                <label className="step-check" htmlFor={`step-${s.key}`}>
                  <input id={`step-${s.key}`} type="checkbox" checked={!!unit.progress[s.key]} onChange={(e) => setDone(s.key, e.target.checked)} />
                </label>
                <div>
                  <h4>{s.title}</h4>
                  <p>{s.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ol className="manual-steps">
        {plan.steps.map((s, i) => {
          const isDone = !!unit.progress[s.key];
          const img = images[i];
          return (
            <li key={s.key} className={`manual-step card ${isDone ? 'done' : ''}`}>
              <div className="manual-step-head">
                <span className="manual-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h4>{s.title}</h4>
                <label className="step-check no-print" htmlFor={`step-${s.key}`}>
                  <input id={`step-${s.key}`} type="checkbox" checked={isDone} onChange={(e) => setDone(s.key, e.target.checked)} />
                  {tr('Hecho', 'Done')}
                </label>
              </div>
              <div className="manual-figure">
                {img ? (
                  <img src={img} alt={tr(`Paso ${i + 1}: ${s.title}`, `Step ${i + 1}: ${s.title}`)} width={960} height={720} />
                ) : (
                  <div className="manual-placeholder">{failed
                      ? tr('Este navegador no puede dibujar los pasos (WebGL desactivado).', 'This browser cannot draw the steps (WebGL is disabled).')
                      : tr('Dibujando…', 'Drawing…')}</div>
                )}
              </div>
              {(s.pieces.length > 0 || s.hardware.length > 0) && (
                <div className="manual-need">
                  {s.pieces.map((p) => (
                    <span key={p.code} className="need-piece" title={nameOf(p.code, p.name)}>
                      <span className="code">{p.code}</span>
                      <span className="num">{p.qty}×</span>
                      <span className="need-name">{nameOf(p.code, p.name)}</span>
                    </span>
                  ))}
                  {s.hardware.map((h) => (
                    <HardwareChip key={h.label} h={h} />
                  ))}
                </div>
              )}
              {s.detail && <p className="manual-text">{s.detail}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
