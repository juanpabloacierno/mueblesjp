import { useEffect, useRef, useState } from 'react';
import { money } from '../lib/format';
import { getLang, tr } from '../lib/i18n';
import { CATEGORIES, formatQty, isChecked, shoppingText, shoppingTotals, unitLabel, type PriceList, type ShoppingItem } from '../lib/shopping';
import type { ShelfUnit } from '../lib/types';
import { CostBreakdown } from './CostBreakdown';
import { CopyButton } from './ui';

interface Props {
  unit: ShelfUnit;
  items: ShoppingItem[];
  prices: PriceList;
  setPrice: (key: string, value: number | null) => void;
  setChecked: (key: string, value: boolean) => void;
  resetChecks: () => void;
  notify: (msg: string) => void;
  /** Abre el pedido combinado (varios muebles juntos). Sin esta función el botón no aparece. */
  onCombine?: () => void;
}

const domId = (key: string) => key.replace(/[^a-z0-9-]/gi, '_');

function PriceInput({ id, value, unitName, onChange }: { id: string; value: number | undefined; unitName: string; onChange: (v: number | null) => void }) {
  // En español la coma es el decimal; en inglés, el punto.
  const en = getLang() === 'en';
  const show = (v: number | undefined) => (v && v > 0 ? (en ? String(v) : String(v).replace('.', ',')) : '');
  const [text, setText] = useState(show(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(show(value));
  }, [value]);
  return (
    <span className="price-input">
      <span aria-hidden="true">$</span>
      <input
        id={id}
        className="input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={tr(`por ${unitName}`, `per ${unitName}`)}
        aria-label={tr(`Precio por ${unitName}`, `Price per ${unitName}`)}
        value={text}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          setText(show(value));
        }}
        onChange={(e) => {
          setText(e.target.value);
          const raw = (en ? e.target.value.replace(/,/g, '') : e.target.value.replace(/\./g, '').replace(',', '.')).trim();
          if (raw === '') return onChange(null);
          const n = Number(raw);
          if (Number.isFinite(n) && n >= 0) onChange(n);
        }}
      />
    </span>
  );
}

export function ShoppingPanel({ unit, items, prices, setPrice, setChecked, resetChecks, notify, onCombine }: Props) {
  const jumpIndex = useRef(0);
  if (items.length === 0) return <p className="empty-note">{tr('Corrige los errores de arriba para ver la lista de compras.', 'Fix the errors above to see the shopping list.')}</p>;
  const totals = shoppingTotals(unit, items, prices);
  const customized = Object.keys(unit.shopping).length > 0;
  // Ítems marcados sin precio: el botón del gráfico lleva al siguiente.
  const missing = items.filter((it) => isChecked(unit, it) && !(prices[it.key] > 0));
  const jumpToMissing = () => {
    if (!missing.length) return;
    const it = missing[jumpIndex.current % missing.length];
    jumpIndex.current += 1;
    const id = domId(it.key);
    const input = document.getElementById(`price-${id}`) as HTMLInputElement | null;
    const row = document.getElementById(`row-${id}`);
    if (!input) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    input.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    input.focus({ preventScroll: true });
    if (row) {
      row.classList.remove('is-flash');
      void row.offsetWidth;
      row.classList.add('is-flash');
    }
  };

  return (
    <div className="panel-body">
      <div className="card">
        <div className="card-title">
          <h3>{tr('Lista de compras', 'Shopping list')}</h3>
          <p>
            {tr(
              'Todo lo que puede hacer falta. Marca lo que vas a comprar y anota tus precios para estimar el costo.',
              'Everything you may need. Check what you are going to buy and enter your prices to estimate the cost.',
            )}
          </p>
        </div>
        <div className="stats" style={{ marginBottom: 14 }}>
          <div className="stat">
            <span className="stat-value">{totals.total > 0 ? money(totals.total) : '—'}</span>
            <span className="stat-label">{tr('total estimado', 'estimated total')}</span>
          </div>
          <div className="stat">
            <span className="stat-value">
              {totals.checked}
              <small>{tr(`de ${items.length}`, `of ${items.length}`)}</small>
            </span>
            <span className="stat-label">{tr('ítems para comprar', 'items to buy')}</span>
          </div>
          <div className="stat">
            <span className="stat-value">{totals.missingPrice}</span>
            <span className="stat-label">{totals.missingPrice === 1 ? tr('ítem sin precio', 'item without a price') : tr('ítems sin precio', 'items without a price')}</span>
          </div>
        </div>
        <div className="toolbar no-print">
          <CopyButton className="btn btn-primary" label={tr('Copiar lista para WhatsApp', 'Copy list for WhatsApp')} text={() => shoppingText(unit, items, prices)} onCopied={notify} />
          {customized && (
            <button type="button" className="btn" onClick={resetChecks}>
              {tr('Volver a lo recomendado', 'Back to the recommended items')}
            </button>
          )}
          {onCombine && (
            <button type="button" className="btn" onClick={onCombine}>
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                <rect x="2.5" y="4" width="8" height="12" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <rect x="9.5" y="7" width="8" height="9" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
              {tr('Pedido combinado', 'Combined order')}
            </button>
          )}
        </div>
      </div>

      <CostBreakdown totals={totals} missing={missing.length} onJump={jumpToMissing} />

      {CATEGORIES.map((cat) => {
        const list = items.filter((i) => i.category === cat.key);
        if (list.length === 0) return null;
        const sub = totals.byCategory[cat.key];
        return (
          <div className="card" key={cat.key}>
            <div className="card-title">
              <h3>{cat.label}</h3>
              <p>
                {cat.hint ? `${cat.hint} · ` : ''}
                {sub > 0
                  ? money(sub)
                  : tr(`${list.filter((i) => isChecked(unit, i)).length} de ${list.length} marcados`, `${list.filter((i) => isChecked(unit, i)).length} of ${list.length} checked`)}
              </p>
            </div>
            <ul className="shop-list">
              {list.map((it) => {
                const on = isChecked(unit, it);
                const price = prices[it.key];
                const id = domId(it.key);
                return (
                  <li key={it.key} id={`row-${id}`} className={`shop-row ${on ? '' : 'off'}`}>
                    <input id={`buy-${id}`} type="checkbox" checked={on} onChange={(e) => setChecked(it.key, e.target.checked)} />
                    <label htmlFor={`buy-${id}`} className="shop-name">
                      <span>
                        {it.name}
                        {it.optional && it.category !== 'herramientas' && <span className="tag">{tr('Opcional', 'Optional')}</span>}
                      </span>
                      {it.note && <span className="piece-notes">{it.note}</span>}
                    </label>
                    <span className="shop-qty num">{formatQty(it.qty, it.unit)}</span>
                    <PriceInput id={`price-${id}`} value={price} unitName={unitLabel(it.unit)} onChange={(v) => setPrice(it.key, v)} />
                    <span className="shop-sub num">{price > 0 ? money(price * it.qty) : '—'}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      <p className="footer-note" style={{ margin: 0 }}>
        {tr(
          'Los precios se guardan para todos tus muebles: anótalos una sola vez. Las cantidades de tornillos y clavos son estimadas; conviene comprar algunos de más.',
          'Prices are saved for all your units: enter them just once. Screw and nail counts are estimates; it is worth buying a few extra.',
        )}
      </p>
    </div>
  );
}
