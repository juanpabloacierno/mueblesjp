import { useEffect, useMemo, useRef, useState } from 'react';
import { mm } from '../lib/format';
import { kindLabel, matchesSearch, relativeTime } from '../lib/gallery';
import { locale, tr } from '../lib/i18n';
import { resolveUnit } from '../lib/resolve';
import type { ShelfUnit } from '../lib/types';
import { Dialog } from './Dialog';
import { IconClose, IconCopy, IconEdit, IconPlus, IconSearch, IconTrash } from './GalleryIcons';
import { Thumbnail } from './Thumbnail';
import './gallery.css';

export interface ProjectsDialogProps {
  open: boolean;
  onClose(): void;
  projects: ShelfUnit[];
  activeId: string;
  /** Abrir un mueble (la app cierra la ventana). */
  onOpen(id: string): void;
  onRename(id: string, name: string): void;
  onDuplicate(id: string): void;
  onDelete(id: string): void;
  /** Crear uno nuevo (abre la galería de modelos). */
  onNew(): void;
}

type Sort = 'recientes' | 'nombre';

function ProjectCard({
  unit,
  active,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
}: {
  unit: ShelfUnit;
  active: boolean;
  onOpen(): void;
  onRename(name: string): void;
  onDuplicate(): void;
  onDelete(): void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(unit.name);
  const [confirm, setConfirm] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const name = unit.name || tr('Sin nombre', 'Untitled');
  const b = resolveUnit(unit);

  useEffect(() => {
    if (editing) {
      setDraft(unit.name);
      inputRef.current?.select();
    }
  }, [editing, unit.name]);

  const save = () => {
    const v = draft.trim();
    if (v && v !== unit.name) onRename(v);
    setEditing(false);
  };

  return (
    <article className={`prj-card ${active ? 'is-active' : ''}`} aria-current={active ? 'true' : undefined}>
      <button type="button" className="prj-art" onClick={onOpen} aria-label={tr(`Abrir ${name}`, `Open ${name}`)}>
        <Thumbnail unit={unit} />
        {active && <span className="prj-badge">{tr('Abierto', 'Open')}</span>}
      </button>
      <div className="prj-body">
        {editing ? (
          <form
            className="prj-rename"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setEditing(false);
                }
              }}
              aria-label={tr('Nuevo nombre', 'New name')}
              autoFocus
            />
            <button type="submit" className="btn btn-sm btn-primary">
              {tr('Guardar', 'Save')}
            </button>
          </form>
        ) : (
          <h3>
            <button type="button" className="prj-name" onClick={onOpen}>
              {name}
            </button>
          </h3>
        )}
        <p className="prj-meta">
          {mm(b.width)} × {mm(b.height)} × {mm(b.depth)} mm
        </p>
        <p className="prj-meta2">
          <span className="prj-kind">{kindLabel(unit)}</span>
          <span>
            {tr('Editado', 'Edited')} {relativeTime(unit.updatedAt)}
          </span>
        </p>
        {confirm ? (
          <div className="prj-confirm" role="alert">
            <p>{tr(`¿Eliminar “${name}”? No se puede deshacer.`, `Delete “${name}”? This cannot be undone.`)}</p>
            <div>
              <button type="button" className="btn btn-sm" onClick={() => setConfirm(false)}>
                {tr('Cancelar', 'Cancel')}
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>
                {tr('Eliminar', 'Delete')}
              </button>
            </div>
          </div>
        ) : (
          <div className="prj-actions">
            {!active && (
              <button type="button" className="btn btn-sm" onClick={onOpen}>
                {tr('Abrir', 'Open')}
              </button>
            )}
            <span className="spacer" />
            <button type="button" className="gal-icon-btn" onClick={() => setEditing(true)} title={tr('Renombrar', 'Rename')} aria-label={tr(`Renombrar ${name}`, `Rename ${name}`)}>
              <IconEdit />
            </button>
            <button type="button" className="gal-icon-btn" onClick={onDuplicate} title={tr('Duplicar', 'Duplicate')} aria-label={tr(`Duplicar ${name}`, `Duplicate ${name}`)}>
              <IconCopy />
            </button>
            <button type="button" className="gal-icon-btn is-danger" onClick={() => setConfirm(true)} title={tr('Eliminar', 'Delete')} aria-label={tr(`Eliminar ${name}`, `Delete ${name}`)}>
              <IconTrash />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

/** "Mis muebles": todos los muebles guardados, con miniatura, búsqueda y acciones. */
export function ProjectsDialog({ open, onClose, projects, activeId, onOpen, onRename, onDuplicate, onDelete, onNew }: ProjectsDialogProps) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('recientes');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const list = useMemo(() => {
    const found = projects.filter((p) => matchesSearch(query, p.name, kindLabel(p)));
    return sort === 'nombre'
      ? [...found].sort((a, b) => (a.name || '').localeCompare(b.name || '', locale(), { sensitivity: 'base' }))
      : [...found].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [projects, query, sort]);

  const count = projects.length;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={tr('Mis muebles', 'My units')}
      subtitle={
        count === 1
          ? tr('1 mueble guardado en este navegador', '1 unit saved in this browser')
          : tr(`${count} muebles guardados en este navegador`, `${count} units saved in this browser`)
      }
    >
      <div className="gal-toolbar">
        <div className="gal-search">
          <IconSearch />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Buscar por nombre…', 'Search by name…')}
            aria-label={tr('Buscar muebles', 'Search units')}
          />
          {query && (
            <button type="button" className="gal-clear" onClick={() => setQuery('')} aria-label={tr('Borrar búsqueda', 'Clear search')}>
              <IconClose />
            </button>
          )}
        </div>
        <div className="gal-chips prj-sort" role="group" aria-label={tr('Ordenar', 'Sort')}>
          <button type="button" className="gal-chip" aria-pressed={sort === 'recientes'} onClick={() => setSort('recientes')}>
            {tr('Recientes', 'Recent')}
          </button>
          <button type="button" className="gal-chip" aria-pressed={sort === 'nombre'} onClick={() => setSort('nombre')}>
            {tr('A–Z', 'A–Z')}
          </button>
        </div>
      </div>

      <div className="prj-grid">
        {!query && (
          <button type="button" className="prj-new" onClick={onNew}>
            <span className="plus">
              <IconPlus />
            </span>
            {tr('Nuevo mueble', 'New unit')}
          </button>
        )}
        {list.map((p) => (
          <ProjectCard
            key={p.id}
            unit={p}
            active={p.id === activeId}
            onOpen={() => onOpen(p.id)}
            onRename={(name) => onRename(p.id, name)}
            onDuplicate={() => onDuplicate(p.id)}
            onDelete={() => onDelete(p.id)}
          />
        ))}
      </div>
      {query && list.length === 0 && <p className="gal-empty">{tr('Ningún mueble coincide con la búsqueda.', 'No units match your search.')}</p>}
    </Dialog>
  );
}
