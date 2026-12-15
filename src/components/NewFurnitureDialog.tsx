import { useEffect, useMemo, useRef, useState } from 'react';
import { PRESETS, PRESET_GROUPS, createFromPreset, type PresetGroup } from '../lib/defaults';
import { applyPresetSize, matchesSearch, presetSize, sizeLabelCm, type PresetSize } from '../lib/gallery';
import { locale, tr } from '../lib/i18n';
import type { Material, ShelfUnit } from '../lib/types';
import { Dialog } from './Dialog';
import { IconBack, IconCart, IconClose, IconCube, IconCut, IconSearch, IconSteps } from './GalleryIcons';
import { Thumbnail } from './Thumbnail';
import './gallery.css';

export interface NewFurnitureDialogProps {
  open: boolean;
  onClose(): void;
  /** `size` es `null` si se dejaron las medidas del modelo. */
  onCreate(presetKey: string, size: PresetSize | null): void;
  /** Tableros con que se dibujan las miniaturas (los de los muebles nuevos). */
  material: Material;
  /** Primera visita: muestra la bienvenida arriba de los modelos. */
  welcome?: boolean;
}

type GroupFilter = PresetGroup | 'todos';

const MIN = 100;
const MAX = 6000;

/** Campo de medida con − y + (de 10 en 10 mm) y su equivalente en cm. */
function SizeField({ id, label, value, onChange, hint }: { id: string; label: string; value: number; onChange(v: number): void; hint?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = (raw: string) => {
    const v = Math.round(Number(raw.replace(',', '.')));
    if (Number.isFinite(v) && v >= MIN && v <= MAX) onChange(v);
    else setText(String(value));
  };
  const step = (d: number) => onChange(Math.min(MAX, Math.max(MIN, Math.round(value / 10) * 10 + d)));
  return (
    <div className="gal-field">
      <label htmlFor={id}>{label}</label>
      <div className="gal-stepper">
        <button type="button" onClick={() => step(-10)} aria-label={tr(`${label}: 10 mm menos`, `${label}: 10 mm less`)}>
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              step(10);
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              step(-10);
            }
          }}
          aria-describedby={`${id}-hint`}
        />
        <span className="gal-unit">mm</span>
        <button type="button" onClick={() => step(10)} aria-label={tr(`${label}: 10 mm más`, `${label}: 10 mm more`)}>
          +
        </button>
      </div>
      <small id={`${id}-hint`}>{hint ?? `${(value / 10).toLocaleString(locale(), { maximumFractionDigits: 1 })} cm`}</small>
    </div>
  );
}

/**
 * "Nuevo mueble": galería de modelos con miniaturas reales, búsqueda y grupos; al elegir uno
 * se ajustan las medidas viendo el dibujo al instante.
 */
export function NewFurnitureDialog({ open, onClose, onCreate, material, welcome }: NewFurnitureDialogProps) {
  const [group, setGroup] = useState<GroupFilter>('todos');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [size, setSize] = useState<PresetSize | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Lugar de la grilla al elegir un modelo, para volver al mismo punto.
  const gridScroll = useRef(0);
  const body = () => document.querySelector<HTMLElement>('dialog.dlg[open] .dlg-body');

  useEffect(() => {
    if (open) {
      setPicked(null);
      setSize(null);
      setQuery('');
      setGroup('todos');
    }
  }, [open]);

  useEffect(() => {
    const el = body();
    if (picked) {
      // El paso de medidas empieza arriba, con el dibujo a la vista.
      el?.scrollTo(0, 0);
      titleRef.current?.focus({ preventScroll: true });
    } else if (el) {
      el.scrollTo(0, gridScroll.current);
    }
  }, [picked]);

  // Un mueble de muestra por modelo, con los tableros elegidos.
  const previews = useMemo(() => new Map<string, ShelfUnit>(PRESETS.map((p) => [p.key, createFromPreset(p, material)])), [material]);
  const groupLabel = (g: PresetGroup) => PRESET_GROUPS.find((x) => x.key === g)?.label ?? '';

  const filtered = PRESETS.filter((p) => (group === 'todos' || p.group === group) && matchesSearch(query, p.label, p.description, groupLabel(p.group)));
  const sectioned = group === 'todos' && !query.trim();

  const pick = (key: string) => {
    gridScroll.current = body()?.scrollTop ?? 0;
    setPicked(key);
    setSize(presetSize(previews.get(key)!));
  };

  const preset = picked ? PRESETS.find((p) => p.key === picked) : undefined;
  const base = picked ? previews.get(picked) : undefined;
  const live = useMemo(() => (base && size ? applyPresetSize(base, size) : undefined), [base, size]);

  const create = () => {
    if (!preset || !base || !size) return;
    const original = presetSize(base);
    const changed = original.width !== size.width || original.height !== size.height || original.depth !== size.depth;
    onCreate(preset.key, changed ? size : null);
  };

  const card = (key: string) => {
    const p = PRESETS.find((x) => x.key === key)!;
    const unit = previews.get(key)!;
    return (
      <button key={key} type="button" className="gal-card" onClick={() => pick(key)}>
        <div className="gal-art">
          <Thumbnail unit={unit} />
        </div>
        <div className="gal-card-body">
          <strong>{p.label}</strong>
          <span>{p.description}</span>
          <em className="gal-size-chip">{sizeLabelCm(presetSize(unit))}</em>
        </div>
      </button>
    );
  };

  if (picked && preset && live && size) {
    const niche = live.niche.enabled;
    return (
      <Dialog
        open={open}
        onClose={onClose}
        size="lg"
        title={tr('Ajusta las medidas', 'Adjust the size')}
        subtitle={tr('Puedes cambiar todo después, en Medidas.', 'You can change everything later, in Dimensions.')}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setPicked(null)}>
              <IconBack />
              {tr('Volver a los modelos', 'Back to models')}
            </button>
            <button type="button" className="btn btn-primary" onClick={create}>
              {tr('Crear mueble', 'Create unit')}
            </button>
          </>
        }
      >
        <div className="gal-detail">
          <div className="gal-detail-art">
            <Thumbnail unit={live} label={tr(`Vista de frente: ${preset.label}`, `Front view: ${preset.label}`)} />
          </div>
          <form
            className="gal-detail-info"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <span className="gal-group-tag">{groupLabel(preset.group)}</span>
            <h3 ref={titleRef} tabIndex={-1}>
              {preset.label}
            </h3>
            <p>{preset.description}</p>
            <div className="gal-fields">
              <SizeField id="nf-w" label={niche ? tr('Ancho del hueco', 'Alcove width') : tr('Ancho', 'Width')} value={size.width} onChange={(width) => setSize({ ...size, width })} />
              <SizeField id="nf-h" label={niche ? tr('Alto del hueco', 'Alcove height') : tr('Alto', 'Height')} value={size.height} onChange={(height) => setSize({ ...size, height })} />
              <SizeField id="nf-d" label={niche ? tr('Profundidad del hueco', 'Alcove depth') : tr('Profundidad', 'Depth')} value={size.depth} onChange={(depth) => setSize({ ...size, depth })} />
            </div>
            {niche ? (
              <p className="gal-hint">
                {tr(
                  'Es un mueble empotrado: escribe las medidas del hueco de la pared y la app descuenta las holguras para que entre.',
                  'This is a built-in unit: enter the size of the wall alcove and the app subtracts the clearances so it fits.',
                )}
              </p>
            ) : (
              <p className="gal-size-total">{tr('Medidas exteriores del mueble terminado.', 'Outside size of the finished unit.')}</p>
            )}
            <button type="submit" hidden />
          </form>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={tr('Nuevo mueble', 'New unit')}
      subtitle={tr('Elige un modelo para empezar: después puedes cambiar todo.', 'Pick a model to start: you can change everything afterwards.')}
    >
      {welcome && (
        <section className="gal-hero" aria-label={tr('Bienvenida', 'Welcome')}>
          <h3>{tr('¿Qué vas a construir hoy?', 'What are you building today?')}</h3>
          <p>
            {tr(
              'Elige un mueble y ajusta las medidas: la app te da las medidas de cada corte, cómo entran en los tableros, la lista de compras, el mueble en 3D y el armado paso a paso.',
              'Pick a unit and set its size: the app gives you every cut, how they fit on the boards, the shopping list, a 3D view and step-by-step assembly.',
            )}
          </p>
          <ul>
            <li>
              <IconCut />
              {tr('Despiece y cortes', 'Cut list')}
            </li>
            <li>
              <IconCart />
              {tr('Tableros y compras', 'Boards and shopping')}
            </li>
            <li>
              <IconCube />
              {tr('Vista 3D', '3D view')}
            </li>
            <li>
              <IconSteps />
              {tr('Armado paso a paso', 'Step-by-step assembly')}
            </li>
          </ul>
        </section>
      )}

      <div className="gal-toolbar">
        <div className="gal-search">
          <IconSearch />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Buscar: escritorio, cajones, clóset…', 'Search: desk, drawers, wardrobe…')}
            aria-label={tr('Buscar modelos', 'Search models')}
          />
          {query && (
            <button type="button" className="gal-clear" onClick={() => setQuery('')} aria-label={tr('Borrar búsqueda', 'Clear search')}>
              <IconClose />
            </button>
          )}
        </div>
        <div className="gal-chips" role="group" aria-label={tr('Tipo de mueble', 'Type of unit')}>
          <button type="button" className="gal-chip" aria-pressed={group === 'todos'} onClick={() => setGroup('todos')}>
            {tr('Todos', 'All')}
          </button>
          {PRESET_GROUPS.map((g) => (
            <button key={g.key} type="button" className="gal-chip" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="gal-empty">
          <p>{tr('No hay modelos que coincidan con la búsqueda.', 'No models match your search.')}</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setQuery('');
              setGroup('todos');
            }}
          >
            {tr('Ver todos los modelos', 'Show all models')}
          </button>
        </div>
      ) : sectioned ? (
        PRESET_GROUPS.map((g) => {
          const list = filtered.filter((p) => p.group === g.key);
          if (!list.length) return null;
          return (
            <section key={g.key} className="gal-section" aria-label={g.label}>
              <h3>{g.label}</h3>
              <div className="gal-grid">{list.map((p) => card(p.key))}</div>
            </section>
          );
        })
      ) : (
        <div className="gal-grid">{filtered.map((p) => card(p.key))}</div>
      )}
    </Dialog>
  );
}
