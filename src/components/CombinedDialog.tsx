import { useEffect, useMemo, useState } from 'react';
import { analyzeProject, combineProjects, combinedCsv, combinedText, type CombinedMaterial } from '../lib/combined';
import { pieceLabel } from '../lib/cutlist';
import { mm, money } from '../lib/format';
import { getLang, tr } from '../lib/i18n';
import { CATEGORIES, formatQty, type PriceList } from '../lib/shopping';
import type { ShelfUnit } from '../lib/types';
import { SheetDrawing } from './BoardsView';
import { Dialog } from './Dialog';
import { CopyButton, downloadFile, slug } from './ui';
import './combined.css';

export interface CombinedDialogProps {
  open: boolean;
  onClose: () => void;
  projects: ShelfUnit[];
  activeId: string;
  priceList: PriceList;
  notify: (msg: string) => void;
}

/** Orden de "2B": primero el número de mueble y después la letra (A, B… Z, AA). */
function byRef(a: string, b: string): number {
  const [, na, la] = a.match(/^(\d+)(.*)$/) ?? ['', '0', a];
  const [, nb, lb] = b.match(/^(\d+)(.*)$/) ?? ['', '0', b];
  return Number(na) - Number(nb) || la.length - lb.length || la.localeCompare(lb);
}

function MaterialCard({ m }: { m: CombinedMaterial }) {
  const isBack = m.kind === 'fondo';
  const boardL = isBack ? m.material.backBoardLength : m.material.boardLength;
  const boardW = isBack ? m.material.backBoardWidth : m.material.boardWidth;
  const n = m.pack.sheets.length;
  const saved = m.separateSheets - n;
  return (
    <article className="cmb-material">
      <header className="cmb-material-head">
        <div>
          <h4>{m.label}</h4>
          <p>
            {tr(
              `${n} ${n === 1 ? 'tablero' : 'tableros'} de ${m.boardLabel} · aprovechamiento ${Math.round(m.pack.efficiency * 100)} %`,
              `${n} ${n === 1 ? 'board' : 'boards'} of ${m.boardLabel} · ${Math.round(m.pack.efficiency * 100)}% yield`,
            )}
          </p>
        </div>
        {saved > 0 ? (
          <span className="cmb-pill cmb-pill-good">{tr(`${saved} menos que por separado`, `${saved} fewer than separately`)}</span>
        ) : (
          <span className="cmb-pill">{tr(`por separado: ${m.separateSheets}`, `separately: ${m.separateSheets}`)}</span>
        )}
      </header>
      <div className="cmb-sheets">
        {m.pack.sheets.map((sheet, i) => {
          const counts = new Map<string, number>();
          for (const p of sheet.placements) counts.set(p.ref, (counts.get(p.ref) ?? 0) + 1);
          const pct = Math.round((sheet.usedArea / (boardL * boardW)) * 100);
          return (
            <figure key={i} className="cmb-sheet">
              <figcaption>
                <strong>{tr(`Tablero ${i + 1} de ${n}`, `Board ${i + 1} of ${n}`)}</strong>
                <span>{tr(`${sheet.placements.length} piezas · ${pct} % usado`, `${sheet.placements.length} pieces · ${pct}% used`)}</span>
              </figcaption>
              <SheetDrawing sheet={sheet} plan={m} boardL={boardL} boardW={boardW} trim={m.material.trim} grain={!isBack && m.material.hasGrain} id={`cmb-${m.key.replace(/[^a-z0-9]/gi, '')}-${i}`} />
              <ul className="cmb-legend">
                {[...counts.entries()].sort(([a], [b]) => byRef(a, b)).map(([code, qty]) => {
                  const p = m.pieces.find((x) => x.code === code);
                  return (
                    <li key={code}>
                      <span className="code">{code}</span>
                      <span>
                        {p ? pieceLabel(p) : ''} <span className="num muted">×{qty}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </figure>
          );
        })}
      </div>
    </article>
  );
}

/** Pedido combinado: elige varios muebles y córtalos y cómpralos juntos. */
export function CombinedDialog({ open, onClose, projects, activeId, priceList, notify }: CombinedDialogProps) {
  const [selected, setSelected] = useState<string[]>([activeId]);
  const lang = getLang();

  // Al abrir: si la selección quedó vacía o vieja, empieza por el mueble activo.
  useEffect(() => {
    if (!open) return;
    setSelected((s) => {
      const valid = s.filter((id) => projects.some((p) => p.id === id));
      return valid.length ? valid : [activeId];
    });
  }, [open, activeId, projects]);

  const alone = useMemo(() => (open ? new Map(projects.map((p) => [p.id, analyzeProject(p)])) : new Map()), [open, projects, lang]);
  const chosen = useMemo(() => projects.filter((p) => selected.includes(p.id) && alone.get(p.id)?.ok), [projects, selected, alone]);
  const result = useMemo(() => (open && chosen.length ? combineProjects(chosen, priceList) : null), [open, chosen, priceList, lang]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const usable = projects.filter((p) => alone.get(p.id)?.ok);
  const allOn = usable.length > 0 && usable.every((p) => selected.includes(p.id));
  const number = (id: string) => chosen.findIndex((p) => p.id === id) + 1;
  const many = chosen.length > 1;

  const footer = result ? (
    <>
      {!__SINGLE_FILE__ && (
        <button
          type="button"
          className="btn"
          onClick={() => {
            downloadFile(`${slug(tr('pedido-combinado', 'combined-order'))}.csv`, combinedCsv(result, priceList), 'text/csv;charset=utf-8');
            notify(tr('Lista descargada', 'List downloaded'));
          }}
        >
          <svg className="cmb-icon" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {tr('Descargar CSV', 'Download CSV')}
        </button>
      )}
      <CopyButton className="btn btn-primary" label={tr('Copiar para WhatsApp', 'Copy for WhatsApp')} text={() => combinedText(result, priceList)} onCopied={notify} />
    </>
  ) : undefined;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={tr('Pedido combinado', 'Combined order')}
      subtitle={tr('Corta y compra varios muebles juntos para aprovechar mejor los tableros.', 'Cut and buy several units together to make better use of the boards.')}
      footer={footer}
    >
      <section className="cmb-section" aria-labelledby="cmb-step1">
        <div className="cmb-step-head">
          <h3 id="cmb-step1">
            <span className="cmb-step">1</span>
            {tr('Elige los muebles', 'Pick the units')}
          </h3>
          <div className="cmb-step-actions">
            <span className="cmb-count">{tr(`${chosen.length} de ${usable.length}`, `${chosen.length} of ${usable.length}`)}</span>
            <button type="button" className="btn btn-sm" onClick={() => setSelected(allOn ? [] : usable.map((p) => p.id))}>
              {allOn ? tr('Ninguno', 'None') : tr('Todos', 'All')}
            </button>
          </div>
        </div>
        <ul className="cmb-units">
          {projects.map((p) => {
            const a = alone.get(p.id);
            const on = selected.includes(p.id) && !!a?.ok;
            const n = number(p.id);
            return (
              <li key={p.id}>
                <label className={`cmb-unit ${on ? 'is-on' : ''} ${a?.ok ? '' : 'is-bad'}`}>
                  <input type="checkbox" checked={on} disabled={!a?.ok} onChange={() => toggle(p.id)} />
                  <span className="cmb-badge" aria-hidden="true">
                    {on ? n : ''}
                  </span>
                  <span className="cmb-unit-text">
                    <strong>{p.name || tr('Sin nombre', 'Untitled')}</strong>
                    <span className="cmb-dims">
                      {mm(p.width)} × {mm(p.height)} × {mm(p.depth)} mm
                    </span>
                    <span className="cmb-alone">
                      {a?.ok
                        ? tr(`Solo: ${a.sheets} ${a.sheets === 1 ? 'tablero' : 'tableros'}`, `Alone: ${a.sheets} ${a.sheets === 1 ? 'board' : 'boards'}`)
                        : tr('Tiene errores: corrígelo antes de combinarlo', 'It has errors: fix it before combining')}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {projects.length < 2 && (
          <p className="cmb-hint">
            {tr(
              'Con un solo mueble no hay nada que combinar: crea o duplica otro mueble con + Nuevo y vuelve aquí.',
              'With only one unit there is nothing to combine: create or duplicate another unit with + New and come back.',
            )}
          </p>
        )}
      </section>

      {!result ? (
        <p className="cmb-empty">{tr('Elige al menos un mueble para ver los tableros y la lista de compras.', 'Pick at least one unit to see the boards and the shopping list.')}</p>
      ) : (
        <>
          <section className="cmb-section" aria-labelledby="cmb-step2">
            <div className="cmb-step-head">
              <h3 id="cmb-step2">
                <span className="cmb-step">2</span>
                {tr('Tableros', 'Boards')}
              </h3>
            </div>
            <div className="cmb-summary">
              <div className="cmb-hero">
                <span className="cmb-hero-value">{result.sheets}</span>
                <span className="cmb-hero-label">{result.sheets === 1 ? tr('tablero en total', 'board in total') : tr('tableros en total', 'boards in total')}</span>
              </div>
              <div className={`cmb-saving ${result.savedSheets > 0 ? 'is-good' : ''}`}>
                {!many ? (
                  <span>{tr('Elige dos o más muebles para ver cuánto ahorras.', 'Pick two or more units to see how much you save.')}</span>
                ) : result.savedSheets > 0 ? (
                  <>
                    <svg className="cmb-icon" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>
                      <strong>
                        {tr(
                          `Ahorras ${result.savedSheets} ${result.savedSheets === 1 ? 'tablero' : 'tableros'}`,
                          `You save ${result.savedSheets} ${result.savedSheets === 1 ? 'board' : 'boards'}`,
                        )}
                      </strong>{' '}
                      {tr(`(por separado serían ${result.separateSheets})`, `(${result.separateSheets} if bought separately)`)}
                      {result.totals.separateTotal > result.totals.total && result.totals.total > 0 && (
                        <> · {tr(`unos ${money(result.totals.separateTotal - result.totals.total)} menos`, `about ${money(result.totals.separateTotal - result.totals.total)} less`)}</>
                      )}
                    </span>
                  </>
                ) : (
                  <span>{tr('Juntos usan los mismos tableros que por separado: no se ahorra, pero sale un solo pedido.', 'Together they use the same boards as separately: no saving, but it is a single order.')}</span>
                )}
              </div>
              <ul className="cmb-key" aria-label={tr('Número de cada mueble en los tableros', 'Number of each unit on the boards')}>
                {chosen.map((p, i) => (
                  <li key={p.id}>
                    <span className="cmb-badge is-on">{i + 1}</span>
                    {p.name}
                  </li>
                ))}
              </ul>
            </div>
            {result.unplaced > 0 && (
              <p className="cmb-warn">
                {tr(
                  `${result.unplaced} ${result.unplaced === 1 ? 'pieza no entra' : 'piezas no entran'} en su tablero: revisa los avisos de ese mueble.`,
                  `${result.unplaced} ${result.unplaced === 1 ? 'piece does not fit' : 'pieces do not fit'} on its board: check that unit's warnings.`,
                )}
              </p>
            )}
            <p className="cmb-hint">
              {tr(
                'En los dibujos, cada pieza lleva el número de su mueble y la letra de su despiece (2B es la pieza B del mueble 2).',
                'In the drawings, each piece shows its unit number and its cut list letter (2B is piece B of unit 2).',
              )}
            </p>
            <div className="cmb-materials">
              {result.materials.map((m) => (
                <MaterialCard key={m.key} m={m} />
              ))}
            </div>
          </section>

          <section className="cmb-section" aria-labelledby="cmb-step3">
            <div className="cmb-step-head">
              <h3 id="cmb-step3">
                <span className="cmb-step">3</span>
                {tr('Lista de compras', 'Shopping list')}
              </h3>
              <span className="cmb-total">
                {result.totals.total > 0 ? (
                  <>
                    <span>{tr('Total estimado', 'Estimated total')}</span> <strong>{money(result.totals.total)}</strong>
                  </>
                ) : (
                  <span>{tr('Anota precios en la pestaña Compras para ver el total', 'Enter prices in the Shopping tab to see the total')}</span>
                )}
              </span>
            </div>
            <div className="cmb-shop">
              {CATEGORIES.map((cat) => {
                const list = result.shopping.filter((it) => it.category === cat.key && it.checked);
                if (!list.length) return null;
                const sub = result.totals.byCategory[cat.key];
                return (
                  <div key={cat.key} className="cmb-shop-group">
                    <h4>
                      {cat.label}
                      {sub > 0 && <span>{money(sub)}</span>}
                    </h4>
                    <ul>
                      {list.map((it) => {
                        const price = priceList[it.key];
                        return (
                          <li key={it.key}>
                            <span className="cmb-qty num">{formatQty(it.qty, it.unit)}</span>
                            <span className="cmb-item">
                              {it.name}
                              {it.note && <small>{it.note}</small>}
                            </span>
                            <span className="cmb-sub num">{price > 0 ? money(price * it.qty) : '—'}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="cmb-hint">
              {tr(
                'Incluye lo que está marcado en al menos uno de los muebles. Lo que se repite se suma, las herramientas van una sola vez y los tableros salen del pedido junto.',
                'It includes what is checked in at least one of the units. Repeated items add up, tools are counted once and the boards come from the combined order.',
              )}
              {result.totals.missingPrice > 0 &&
                ' ' +
                  tr(
                    `Faltan precios de ${result.totals.missingPrice} ${result.totals.missingPrice === 1 ? 'ítem' : 'ítems'}.`,
                    `${result.totals.missingPrice} ${result.totals.missingPrice === 1 ? 'item has' : 'items have'} no price yet.`,
                  )}
            </p>
          </section>
        </>
      )}
    </Dialog>
  );
}
