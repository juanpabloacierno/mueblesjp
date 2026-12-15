import { useEffect, useRef, useState } from 'react';
import { cutListCsv, cutListText, cutSize, edgeLabel, pieceKey, pieceLabel, type EditedPieces, type MaterialPlan, type Summary } from '../lib/cutlist';
import { mm, num } from '../lib/format';
import { pieceName, tr } from '../lib/i18n';
import type { Piece, PieceEdit, ShelfUnit } from '../lib/types';
import type { Updater } from './ShelfForm';
import { CopyButton, downloadFile, slug } from './ui';

/** Dibujito de la pieza con los lados que llevan tapacanto marcados. */
export function EdgeIcon({ piece, size = 34 }: { piece: Piece; size?: number }) {
  const ratio = Math.min(Math.max(piece.width / piece.length, 0.25), 1);
  const w = size;
  const h = Math.max(8, Math.round(size * ratio * 0.75));
  const pad = 3;
  const { long, short } = piece.edges;
  const stroke = 3;
  return (
    <svg width={w + pad * 2} height={h + pad * 2} viewBox={`${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`} aria-hidden="true">
      <rect x={0} y={0} width={w} height={h} fill="var(--panel)" stroke="var(--panel-stroke)" strokeWidth={1} />
      {long >= 1 && <line x1={0} y1={h} x2={w} y2={h} stroke="var(--edge)" strokeWidth={stroke} />}
      {long >= 2 && <line x1={0} y1={0} x2={w} y2={0} stroke="var(--edge)" strokeWidth={stroke} />}
      {short >= 1 && <line x1={w} y1={0} x2={w} y2={h} stroke="var(--edge)" strokeWidth={stroke} />}
      {short >= 2 && <line x1={0} y1={0} x2={0} y2={h} stroke="var(--edge)" strokeWidth={stroke} />}
    </svg>
  );
}

/** Cambio a mano de una pieza: `null` vuelve a lo calculado. */
type EditPiece = (piece: Piece, change: Partial<PieceEdit> | null) => void;

/** Lo calculado, cuando la pieza se cambió a mano: "Calculado: 4 × Estante móvil". */
function calculatedNote(p: Piece): string | null {
  const qty = p.calcQty;
  const name = p.label ? pieceName(p.name) : null;
  if (qty === undefined && !name) return null;
  if (qty !== undefined && name) return tr(`Calculado: ${qty} × ${name}`, `Calculated: ${qty} × ${name}`);
  if (qty !== undefined) return tr(`Calculado: ${qty} u.`, `Calculated: ${qty} pcs`);
  return tr(`Calculado: ${name}`, `Calculated: ${name}`);
}

function NameInput({ piece, onChange }: { piece: Piece; onChange: (name: string) => void }) {
  const calc = pieceName(piece.name);
  const shown = piece.label ?? calc;
  const [text, setText] = useState(shown);
  const focused = useRef(false);
  // Si cambia desde afuera (volver a lo calculado, otro idioma), se refleja salvo mientras se escribe.
  useEffect(() => {
    if (!focused.current) setText(shown);
  }, [shown]);
  return (
    <input
      className="input piece-name-input"
      type="text"
      value={text}
      placeholder={calc}
      aria-label={tr(`Nombre de la pieza ${piece.code}`, `Name of piece ${piece.code}`)}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        setText(shown);
      }}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value);
      }}
    />
  );
}

const MAX_QTY = 999;

function QtyInput({ piece, onChange }: { piece: Piece; onChange: (qty: number) => void }) {
  const [text, setText] = useState(String(piece.qty));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(piece.qty));
  }, [piece.qty]);
  const step = (v: number) => {
    const q = Math.max(0, Math.min(MAX_QTY, v));
    setText(String(q));
    onChange(q);
  };
  return (
    <div className="stepper qty-edit" role="group" aria-label={tr(`Cantidad de la pieza ${piece.code}`, `Quantity of piece ${piece.code}`)}>
      <button type="button" aria-label={tr('Una menos', 'One fewer')} disabled={piece.qty <= 0} onClick={() => step(piece.qty - 1)}>
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={text}
        aria-label={tr(`Cantidad de la pieza ${piece.code}`, `Quantity of piece ${piece.code}`)}
        onFocus={(e) => {
          focused.current = true;
          e.target.select();
        }}
        onBlur={() => {
          focused.current = false;
          setText(String(piece.qty));
        }}
        onChange={(e) => {
          const v = e.target.value;
          setText(v);
          const n = Number(v.trim());
          if (v.trim() !== '' && Number.isInteger(n) && n >= 0) onChange(Math.min(MAX_QTY, n));
        }}
      />
      <button type="button" aria-label={tr('Una más', 'One more')} disabled={piece.qty >= MAX_QTY} onClick={() => step(piece.qty + 1)}>
        +
      </button>
    </div>
  );
}

function PieceTable({ plan, editing, edit }: { plan: MaterialPlan; editing: boolean; edit: EditPiece }) {
  const isMel = plan.pieces[0]?.material === 'melamina';
  return (
    <>
      <div className="mat-heading">
        <h4>{plan.label}</h4>
        <span>
          {tr(`Tablero ${plan.boardLabel} · ${num(plan.area)} m² de piezas`, `Board ${plan.boardLabel} · ${num(plan.area)} m² of pieces`)}
        </span>
      </div>
      <div className="table-wrap">
        <table className={`cut-table ${editing ? 'is-editing' : ''}`}>
          <colgroup>
            <col className="c-code" />
            <col />
            <col className="c-qty" />
            <col className="c-dim" />
            <col className="c-dim" />
            <col className="c-edge" />
          </colgroup>
          <thead>
            <tr>
              <th />
              <th>{tr('Pieza', 'Piece')}</th>
              <th className="n">{tr('Cant.', 'Qty')}</th>
              <th className="n">{tr('Largo', 'Length')}</th>
              <th className="n">{tr('Ancho', 'Width')}</th>
              <th>{isMel ? tr('Tapacanto', 'Edge banding') : ''}</th>
            </tr>
          </thead>
          <tbody>
            {plan.pieces.map((p) => {
              const size = cutSize(p, plan.material);
              const adjusted = size.length !== p.length || size.width !== p.width;
              const calc = calculatedNote(p);
              const notes = [
                ...(p.qty === 0 ? [tr('No se corta', 'Not cut')] : []),
                ...(calc ? [calc] : []),
                ...p.notes,
                ...(adjusted ? [tr(`Terminada: ${mm(p.length)} × ${mm(p.width)}`, `Finished: ${mm(p.length)} × ${mm(p.width)}`)] : []),
              ];
              return (
                <tr key={p.code} className={`${p.qty === 0 ? 'is-skipped' : ''} ${calc ? 'is-edited' : ''}`.trim() || undefined}>
                  <td>
                    <span className="code">{p.code}</span>
                  </td>
                  <td>
                    {editing ? (
                      <span className="name-edit">
                        <NameInput piece={p} onChange={(name) => edit(p, { name })} />
                        {calc && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            title={tr('Volver a lo calculado', 'Back to the calculated values')}
                            aria-label={tr(`Volver a lo calculado en la pieza ${p.code}`, `Back to the calculated values for piece ${p.code}`)}
                            onClick={() => edit(p, null)}
                          >
                            ↺
                          </button>
                        )}
                      </span>
                    ) : (
                      <span className="piece-name">{pieceLabel(p)}</span>
                    )}
                    {notes.length > 0 && <span className="piece-notes">{notes.join(' · ')}</span>}
                  </td>
                  <td className="n">{editing ? <QtyInput piece={p} onChange={(qty) => edit(p, { qty })} /> : p.qty}</td>
                  <td className="n">{mm(size.length)}</td>
                  <td className="n">{mm(size.width)}</td>
                  <td>
                    {isMel ? (
                      <span className="edge-cell">
                        <EdgeIcon piece={p} />
                        <span className={p.edges.long || p.edges.short ? 'num' : 'muted'}>{edgeLabel(p)}</span>
                      </span>
                    ) : (
                      <span className="muted">{tr(`${mm(p.thickness)} mm, sin tapacanto`, `${mm(p.thickness)} mm, no edge banding`)}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

interface Props {
  unit: ShelfUnit;
  summary: Summary;
  /** Piezas calculadas con los cambios a mano. */
  edits: EditedPieces;
  update: Updater;
  notify: (msg: string) => void;
  /** Abre el modo taller en la lista de cortes (para ir marcando lo cortado). */
  onWorkshop?: (view: 'cortar' | 'armar') => void;
}

export function CutList({ unit, summary, edits, update, notify, onWorkshop }: Props) {
  const m = unit.material;
  const [editing, setEditing] = useState(false);
  const pieces = edits.pieces;
  if (pieces.length === 0) return <p className="empty-note">{tr('Corrige los errores de arriba para ver el despiece.', 'Fix the errors above to see the cut list.')}</p>;

  // Guarda solo lo que difiere de lo calculado; si no queda nada, la pieza vuelve a lo calculado.
  const edit: EditPiece = (piece, change) => {
    const key = pieceKey(piece);
    const calcQty = piece.calcQty ?? piece.qty;
    const calcName = pieceName(piece.name);
    update((d) => {
      d.pieceEdits ??= {};
      if (change === null) {
        delete d.pieceEdits[key];
        return;
      }
      const next: PieceEdit = { ...d.pieceEdits[key], ...change };
      if (next.qty === undefined || next.qty === calcQty) delete next.qty;
      if (!next.name?.trim() || next.name.trim() === calcName) delete next.name;
      if (next.qty === undefined && next.name === undefined) delete d.pieceEdits[key];
      else d.pieceEdits[key] = next;
    });
  };
  const resetAll = () => {
    update((d) => {
      // Los cambios que ya no corresponden a ninguna pieza se conservan: se descartan aparte.
      const stale = new Set(edits.stale);
      d.pieceEdits = Object.fromEntries(Object.entries(d.pieceEdits ?? {}).filter(([k]) => stale.has(k)));
    });
    notify(tr('El despiece volvió a lo calculado', 'The cut list is back to the calculated values'));
  };
  const dropStale = () => {
    update((d) => {
      for (const k of edits.stale) delete d.pieceEdits?.[k];
    });
    notify(tr('Cambios descartados', 'Changes discarded'));
  };

  return (
    <div className="card">
      <div className="card-title">
        <h3>{tr('Lista de cortes', 'Cut list')}</h3>
        <p>
          {m.subtractEdge
            ? tr(`Medidas de corte, ya descontado el tapacanto de ${num(m.edgeThickness)} mm.`, `Cutting sizes, with the ${num(m.edgeThickness)} mm edge banding already subtracted.`)
            : tr('Medidas en mm.', 'Sizes in mm.')}{' '}
          {tr('Largo = sentido de la veta.', 'Length = grain direction.')}
        </p>
      </div>
      <div className="toolbar no-print" style={{ marginBottom: 14 }}>
        <CopyButton className="btn btn-primary" label={tr('Copiar para WhatsApp', 'Copy for WhatsApp')} text={() => cutListText(unit, summary)} onCopied={notify} />
        {onWorkshop && (
          <button type="button" className="btn" onClick={() => onWorkshop('cortar')} title={tr('Lista para ir marcando lo cortado, con letra grande', 'Checklist to tick off what is cut, in large type')}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7h16M4 12h10M4 17h7" />
              <path d="M15 16.5l2.2 2.2L21 14.5" />
            </svg>
            {tr('Modo corte', 'Cutting mode')}
          </button>
        )}
        {!__SINGLE_FILE__ && (
          <>
            <button type="button" className="btn" onClick={() => downloadFile(`${tr('despiece', 'cut-list')}-${slug(unit.name)}.csv`, '﻿' + cutListCsv(unit, pieces), 'text/csv;charset=utf-8')}>
              {tr('Descargar CSV', 'Download CSV')}
            </button>
            <button type="button" className="btn" onClick={() => window.print()}>
              {tr('Imprimir', 'Print')}
            </button>
          </>
        )}
        <button type="button" className={`btn ${editing ? 'btn-primary' : ''}`} aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
          {editing ? (
            tr('Listo', 'Done')
          ) : (
            <>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                <path d="M10.5 2.5l3 3L5.5 13.5H2.5v-3z M9 4l3 3" />
              </svg>
              {tr('Editar piezas', 'Edit pieces')}
            </>
          )}
        </button>
      </div>
      {(editing || edits.edited > 0 || edits.stale.length > 0) && (
        <div className="edit-banner no-print" role="status">
          {editing && (
            <p>
              {tr(
                'Cambia la cantidad o el nombre de cualquier pieza. Los tableros, el tapacanto y la lista de compras se recalculan con estas cantidades. Con 0 la pieza no se corta.',
                'Change the quantity or the name of any piece. The boards, edge banding and shopping list are recalculated with these quantities. With 0 the piece is not cut.',
              )}
            </p>
          )}
          {edits.edited > 0 && (
            <p>
              <span>
                {edits.edited === 1
                  ? tr('1 pieza cambiada a mano: los tableros ya usan la cantidad nueva.', '1 piece changed by hand: the boards already use the new quantity.')
                  : tr(
                      `${edits.edited} piezas cambiadas a mano: los tableros ya usan las cantidades nuevas.`,
                      `${edits.edited} pieces changed by hand: the boards already use the new quantities.`,
                    )}
              </span>
              <button type="button" className="btn btn-sm" onClick={resetAll}>
                {tr('Volver a lo calculado', 'Back to calculated')}
              </button>
            </p>
          )}
          {edits.stale.length > 0 && (
            <p>
              <span>
                {edits.stale.length === 1
                  ? tr(
                      'Un cambio guardado ya no coincide con ninguna pieza: cambiaron las medidas del mueble. Si las vuelves a poner, se aplica de nuevo.',
                      'One saved change no longer matches any piece: the unit dimensions changed. If you set them back, it applies again.',
                    )
                  : tr(
                      `${edits.stale.length} cambios guardados ya no coinciden con ninguna pieza: cambiaron las medidas del mueble. Si las vuelves a poner, se aplican de nuevo.`,
                      `${edits.stale.length} saved changes no longer match any piece: the unit dimensions changed. If you set them back, they apply again.`,
                    )}
              </span>
              <button type="button" className="btn btn-sm" onClick={dropStale}>
                {tr('Descartar', 'Discard')}
              </button>
            </p>
          )}
        </div>
      )}
      {summary.boards.map((b) => (
        <PieceTable key={b.label} plan={b} editing={editing} edit={edit} />
      ))}
      {summary.fondo && <PieceTable plan={summary.fondo} editing={editing} edit={edit} />}
      {summary.edgeMeters > 0 && (
        <p className="field-hint" style={{ margin: '14px 0 0' }}>
          {tr(
            `El tapacanto naranja del dibujo marca qué lados van cubiertos. Total: ${num(summary.edgeMeters, 1)} m de tapacanto de ${mm(m.edgeWidth)} mm.`,
            `The orange edges in the small drawing show which sides get edge banding. Total: ${num(summary.edgeMeters, 1)} m of ${mm(m.edgeWidth)} mm edge banding.`,
          )}
        </p>
      )}
    </div>
  );
}
