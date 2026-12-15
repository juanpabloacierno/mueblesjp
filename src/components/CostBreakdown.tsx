import { useState } from 'react';
import { money } from '../lib/format';
import { tr } from '../lib/i18n';
import { CATEGORIES, type ShoppingCategory, type ShoppingTotals } from '../lib/shopping';
import './cost.css';

/** Color de cada rubro: siempre el mismo (sigue al rubro, no a su tamaño). */
const SLOT: Record<ShoppingCategory, number> = { placas: 1, herrajes: 2, fijaciones: 3, insumos: 4, herramientas: 5 };

function pct(part: number, total: number): string {
  const v = (part / total) * 100;
  return v > 0 && v < 1 ? '<1 %' : `${Math.round(v)} %`;
}

/**
 * En qué se va el dinero: una barra fina partida por rubro y, debajo, cada rubro con su
 * color, su importe y su porcentaje (la lista es también la vista en tabla del gráfico).
 */
export function CostBreakdown({ totals, missing, onJump }: { totals: ShoppingTotals; missing: number; onJump: () => void }) {
  const [hover, setHover] = useState<ShoppingCategory | null>(null);
  const total = totals.total;
  if (total <= 0) return null;
  const parts = CATEGORIES.map((c) => ({ key: c.key, label: c.label, value: totals.byCategory[c.key] })).filter((p) => p.value > 0);
  const described = parts.map((p) => `${p.label} ${money(p.value)} (${pct(p.value, total)})`).join(', ');
  let acc = 0;
  const hovered = parts.find((p) => p.key === hover);
  const hoverStart = hovered ? parts.slice(0, parts.indexOf(hovered)).reduce((s, p) => s + p.value, 0) : 0;

  return (
    <section className="card cost-viz" aria-labelledby="cost-title">
      <div className="card-title">
        <h3 id="cost-title">{tr('En qué se va el dinero', 'Where the money goes')}</h3>
        <p className="cost-total">
          {tr('Total estimado', 'Estimated total')} <strong>{money(total)}</strong>
        </p>
      </div>

      <div className="cost-bar-wrap" onMouseLeave={() => setHover(null)}>
        <div className="cost-bar" role="img" aria-label={tr(`Reparto del total: ${described}`, `Split of the total: ${described}`)}>
          {parts.map((p) => {
            const start = acc;
            acc += p.value;
            return (
              <span
                key={p.key}
                className={`cost-seg ${hover && hover !== p.key ? 'is-dim' : ''}`}
                style={{ flexGrow: p.value, ['--seg' as string]: `var(--cost-${SLOT[p.key]})`, ['--start' as string]: start / total }}
                onMouseEnter={() => setHover(p.key)}
              >
                <span className="cost-seg-mark" />
              </span>
            );
          })}
        </div>
        {hovered && (
          <div className="cost-tip" style={{ left: `${((hoverStart + hovered.value / 2) / total) * 100}%` }} role="presentation">
            <span className="cost-swatch" style={{ background: `var(--cost-${SLOT[hovered.key]})` }} />
            <strong>{hovered.label}</strong>
            <span>
              {money(hovered.value)} · {pct(hovered.value, total)}
            </span>
          </div>
        )}
      </div>

      <table className="cost-table">
        <caption className="sr-only">{tr('Importe por rubro', 'Amount by category')}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">{tr('Rubro', 'Category')}</th>
            <th scope="col">{tr('Importe', 'Amount')}</th>
            <th scope="col">{tr('Parte del total', 'Share of total')}</th>
          </tr>
        </thead>
        <tbody>
          {parts.map((p) => (
            <tr key={p.key} className={hover === p.key ? 'is-hover' : ''} onMouseEnter={() => setHover(p.key)} onMouseLeave={() => setHover(null)}>
              <th scope="row">
                <span className="cost-name">
                  <span className="cost-swatch" style={{ background: `var(--cost-${SLOT[p.key]})` }} aria-hidden="true" />
                  {p.label}
                </span>
              </th>
              <td className="num">{money(p.value)}</td>
              <td className="num cost-pct">{pct(p.value, total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {missing > 0 && (
        <div className="cost-missing">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M10 6v5M10 13.6v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span>
            {missing === 1
              ? tr('Falta el precio de 1 ítem marcado: el total es menor de lo real.', '1 checked item has no price: the real total is higher.')
              : tr(`Falta el precio de ${missing} ítems marcados: el total es menor de lo real.`, `${missing} checked items have no price: the real total is higher.`)}
          </span>
          <button type="button" className="btn btn-sm" onClick={onJump}>
            {tr('Ir al que falta', 'Go to the missing one')}
          </button>
        </div>
      )}
    </section>
  );
}
