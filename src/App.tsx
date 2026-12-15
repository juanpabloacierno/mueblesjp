import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BoardsView } from './components/BoardsView';
import { CutList } from './components/CutList';
import { PlanPanel } from './components/PlanPanel';
import { ShelfForm, type Updater } from './components/ShelfForm';
import { ShoppingPanel } from './components/ShoppingPanel';
import { StepsPanel } from './components/StepsPanel';
import { WorkshopMode } from './components/WorkshopMode';
import { NewFurnitureDialog } from './components/NewFurnitureDialog';
import { ProjectsDialog } from './components/ProjectsDialog';
import { CombinedDialog } from './components/CombinedDialog';
import { HelpDialog } from './components/HelpDialog';
import { HELP_EVENT } from './components/InfoTip';
import { Thumbnail } from './components/Thumbnail';
import { applyPresetSize } from './lib/gallery';

// La vista 3D (three.js) se carga recién cuando se abre la pestaña.
const Furniture3D = lazy(() => import('./components/Furniture3D'));
import type { CatalogBoard } from './lib/catalog';
import { resolveUnit } from './lib/resolve';
import { buildAssembly } from './lib/assembly';
import { downloadFile } from './components/ui';
import { applyPieceEdits, summarize } from './lib/cutlist';
import { buildShoppingList, shoppingTotals } from './lib/shopping';
import { PRESETS, createFromPreset } from './lib/defaults';
import { mm, money, newId, num } from './lib/format';
import { computeShelfUnit } from './lib/shelf';
import { loadState, parseState, saveState, type AppState } from './lib/storage';
import type { Warning } from './lib/types';
import { LANGS, loadLang, saveLang, setLang, tr, type Lang } from './lib/i18n';
import { applyTheme, loadTheme, saveTheme, type Theme } from './lib/theme';
import { registerVisit, visitsEnabled } from './lib/visits';
import { useUndoableState } from './lib/history';
import { readSharedHash, shareLink } from './lib/share';
import { applyUpdate, isStandalone, promptInstall, registerServiceWorker, useInstallAvailable } from './lib/pwa';

type Tab = 'medidas' | 'plano' | '3d' | 'despiece' | 'placas' | 'compras' | 'armado';

const resultTabs = (): { key: Exclude<Tab, 'medidas'>; label: string }[] => [
  { key: 'plano', label: tr('Plano y espacios', 'Plan & spaces') },
  { key: '3d', label: '3D' },
  { key: 'despiece', label: tr('Despiece', 'Cut list') },
  { key: 'placas', label: tr('Tableros', 'Boards') },
  { key: 'compras', label: tr('Compras', 'Shopping') },
  { key: 'armado', label: tr('Armado', 'Assembly') },
];

function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

const useIsWide = () => useMediaQuery('(min-width: 960px)');

function ThemeIcon({ theme }: { theme: Theme }) {
  // Muestra el modo al que se pasa: luna en modo claro, sol en modo oscuro.
  return theme === 'light' ? (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5a6.5 6.5 0 1 0 8.1 8.1Z" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="3.6" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M10 1.8v2.1M10 16.1v2.1M1.8 10h2.1M16.1 10h2.1M4.2 4.2l1.5 1.5M14.3 14.3l1.5 1.5M4.2 15.8l1.5-1.5M14.3 5.7l1.5-1.5" />
      </g>
    </svg>
  );
}

/** "3 tableros de melamina", "1 board interior (Blanco)"… sin el número. */
function boardStatLabel(sheets: number, finish: 'interior' | 'exterior' | null, color: string, boardType: string): string {
  const one = sheets === 1;
  if (finish) {
    const es = `${one ? 'tablero' : 'tableros'} ${finish} (${color})`;
    const en = `${finish} ${one ? 'board' : 'boards'} (${color})`;
    return tr(es, en);
  }
  const kind = boardType === 'mdf' ? ['de MDF', 'MDF'] : boardType === 'aglomerado' ? ['de aglomerado', 'particleboard'] : ['de melamina', 'melamine'];
  return tr(`${one ? 'tablero' : 'tableros'} ${kind[0]}`, `${kind[1]} ${one ? 'board' : 'boards'}`);
}

/** Íconos de la barra (trazo de 1,8, color del texto). */
function Icon({ name }: { name: 'undo' | 'redo' | 'share' | 'help' | 'install' | 'combine' | 'workshop' | 'grid' | 'chevron' }) {
  const paths: Record<typeof name, string> = {
    undo: 'M8 5 4 9l4 4M4.5 9H12a4.5 4.5 0 0 1 0 9h-2',
    redo: 'M12 5l4 4-4 4M15.5 9H8a4.5 4.5 0 0 0 0 9h2',
    share: 'M10 3v10M6.5 6.5 10 3l3.5 3.5M5 11v5.5h10V11',
    help: 'M7.6 7.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8v.6M10 15.2v.1',
    install: 'M10 3v9M6.5 8.5 10 12l3.5-3.5M4 15.5h12',
    combine: 'M3 4h6v6H3zM11 4h6v6h-6zM3 12h14v4H3z',
    workshop: 'M4 16 12.5 7.5M11 4l5 5-2 2-5-5zM4.2 15.8 3 17',
    grid: 'M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z',
    chevron: 'M6 8l4 4 4-4',
  };
  return (
    <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      {name === 'help' && <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />}
    </svg>
  );
}

interface ToastState {
  msg: string;
  action?: { label: string; run: () => void };
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="4" fill="var(--accent)" />
      <path d="M9 7v18M23 7v18M9 12.5h14M9 18.5h14" stroke="var(--accent-ink)" strokeWidth="2.6" fill="none" />
    </svg>
  );
}

export default function App() {
  const [lang, setLangState] = useState<Lang>(loadLang);
  // El idioma se fija antes de calcular y dibujar: todo lo de abajo lo lee.
  setLang(lang);
  // Todo lo que cambia el usuario se puede deshacer (los cambios seguidos de un mismo campo cuentan como uno).
  const [state, setState, history] = useUndoableState<AppState>(loadState);
  // Modo claro u oscuro: el elegido, o el del sistema si nunca se eligió.
  const [themePref, setThemePref] = useState<Theme | null>(loadTheme);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const theme: Theme = themePref ?? (systemDark ? 'dark' : 'light');
  const [tab, setTab] = useState<Tab>('plano');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [updateReady, setUpdateReady] = useState(false);
  // Modo taller (pantalla completa): cortar o armar.
  const [workshop, setWorkshop] = useState<null | 'cortar' | 'armar'>(null);
  const canInstall = useInstallAvailable() && !isStandalone();
  const [menu, setMenu] = useState<null | 'mas'>(null);
  // Ventanas: galería de muebles nuevos y "Mis muebles".
  const [dialog, setDialog] = useState<null | 'nuevo' | 'muebles' | 'combinado'>(null);
  // Primera visita (sin muebles guardados ni bienvenida vista): se abre la galería con una bienvenida.
  const [firstVisit] = useState(() => {
    try {
      return !localStorage.getItem('mueblesjp:v1') && !localStorage.getItem('mueblesjp:bienvenida') && !location.hash.startsWith('#m=');
    } catch {
      return false;
    }
  });
  const [welcome, setWelcome] = useState(firstVisit);
  // Ayuda: se abre con el botón, con «?» o desde un «Ver en el glosario» de las fichas.
  const [help, setHelp] = useState<{ open: boolean; term?: string }>({ open: false });
  const openHelpDialog = (term?: string) => setHelp({ open: true, term });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const wide = useIsWide();
  const topbarRef = useRef<HTMLElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => saveState(state), [state]);

  // Cuenta la visita (anónima) si el sitio tiene una planilla configurada.
  useEffect(() => registerVisit(), []);

  // Antes que los efectos de los hijos: la vista 3D lee los colores de la página al repintarse.
  useLayoutEffect(() => {
    applyTheme(themePref);
    saveTheme(themePref);
  }, [themePref]);

  useEffect(() => {
    saveLang(lang);
    document.documentElement.lang = lang;
    document.title = tr('MueblesJP · Despiece de melamina', 'MueblesJP · Melamine cut list');
  }, [lang]);

  // Altura real de la barra superior para las piezas pegajosas.
  useLayoutEffect(() => {
    const el = topbarRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--topbar-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 6000 : 2400);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (firstVisit) setDialog('nuevo');
  }, [firstVisit]);

  useEffect(() => {
    const onHelp = (e: Event) => setHelp({ open: true, term: (e as CustomEvent<{ term?: string }>).detail?.term });
    window.addEventListener(HELP_EVENT, onHelp);
    return () => window.removeEventListener(HELP_EVENT, onHelp);
  }, []);

  const closeWelcome = () => {
    setWelcome(false);
    try {
      localStorage.setItem('mueblesjp:bienvenida', '1');
    } catch {
      // Sin almacenamiento: la bienvenida puede volver a aparecer.
    }
  };

  // App instalable y sin conexión: avisa cuando hay una versión nueva.
  useEffect(() => registerServiceWorker(() => setUpdateReady(true)), []);

  // Mueble compartido por enlace (#m=…): se agrega a tus muebles y se abre.
  useEffect(() => {
    const open = () =>
      void readSharedHash().then((shared) => {
        if (!shared) return;
        setState((s) => ({ ...s, projects: [...s.projects, shared], activeId: shared.id }));
        setToast({ msg: tr(`Abriste “${shared.name}” desde un enlace`, `Opened “${shared.name}” from a link`) });
      });
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [setState]);

  // Atajos: deshacer y rehacer (fuera de los campos de texto, que tienen el suyo).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !typing && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      } else if (mod && !typing && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        history.redo();
      } else if (!mod && !e.altKey && !typing && !document.querySelector('dialog[open]')) {
        if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setDialog('nuevo');
        } else if (e.key === 't' || e.key === 'T') {
          e.preventDefault();
          setWorkshop('armar');
        } else if (e.key === '?') {
          e.preventDefault();
          setHelp({ open: true });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history]);

  const unit = state.projects.find((p) => p.id === state.activeId) ?? state.projects[0];
  // Medidas reales (en empotrados, el hueco menos las holguras) para todo lo que se calcula y dibuja.
  const built = useMemo(() => resolveUnit(unit), [unit]);
  // `lang` en las dependencias: los avisos, la lista de compras y los pasos se escriben en el idioma activo.
  const result = useMemo(() => computeShelfUnit(built), [built, lang]);
  // Despiece con los cambios a mano (cantidad y nombre): de ahí salen tableros, tapacanto y compras.
  const edits = useMemo(() => applyPieceEdits(result.pieces, unit.pieceEdits), [result, unit.pieceEdits]);
  const summary = useMemo(() => summarize(built, edits.pieces), [built, edits]);
  // El armado usa las cantidades del diseño, con los nombres editados.
  const assemblyPieces = useMemo(() => result.pieces.map((p, i) => (edits.pieces[i].label ? { ...p, label: edits.pieces[i].label } : p)), [result, edits]);
  const shopping = useMemo(() => buildShoppingList(built, result, summary), [built, result, summary]);
  const assembly = useMemo(() => buildAssembly(built, result, summary), [built, result, summary]);
  const RESULT_TABS = resultTabs();
  const total = shoppingTotals(built, shopping, state.priceList).total;

  const update: Updater = useCallback(
    (fn) =>
      setState((s) => ({
        ...s,
        projects: s.projects.map((p) => {
          if (p.id !== s.activeId) return p;
          const draft = structuredClone(p);
          fn(draft);
          draft.updatedAt = Date.now();
          return draft;
        }),
      })),
    [],
  );

  const notify = useCallback((msg: string) => setToast({ msg }), []);

  const shareUnit = async () => {
    try {
      const url = await shareLink(unit);
      const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
      if (nav.share && matchMedia('(pointer: coarse)').matches) {
        await nav.share({ title: unit.name, text: tr('Mira este mueble en MueblesJP', 'Check out this unit on MueblesJP'), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      notify(tr('Enlace copiado: quien lo abra ve este mueble', 'Link copied: whoever opens it sees this unit'));
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') notify(tr('No se pudo copiar el enlace', 'Could not copy the link'));
    }
  };

  const addFromPreset = (key: string, size: { width: number; height: number; depth: number } | null) => {
    const preset = PRESETS.find((p) => p.key === key)!;
    let created = createFromPreset(preset, state.defaults.material);
    if (size) created = applyPresetSize(created, size);
    setState((s) => ({ ...s, projects: [...s.projects, created], activeId: created.id }));
    setDialog(null);
    closeWelcome();
    setTab(wide ? 'plano' : 'medidas');
    notify(tr(`Nuevo mueble: ${preset.label}`, `New unit: ${preset.label}`));
  };

  const renameProject = (id: string, name: string) =>
    setState((s) => ({ ...s, projects: s.projects.map((p) => (p.id === id ? { ...p, name, updatedAt: Date.now() } : p)) }));

  const duplicateProject = (id: string) => {
    const src = state.projects.find((p) => p.id === id);
    if (!src) return;
    const copy = { ...structuredClone(src), id: newId(), name: `${src.name} ${tr('(copia)', '(copy)')}`, updatedAt: Date.now() };
    setState((s) => ({ ...s, projects: [...s.projects, copy] }));
    notify(tr('Mueble duplicado', 'Unit duplicated'));
  };

  const deleteProject = (id: string) => {
    setState((s) => {
      const rest = s.projects.filter((p) => p.id !== id);
      if (rest.length === 0) {
        const fresh = createFromPreset(PRESETS.find((p) => p.key === 'biblioteca')!, s.defaults.material);
        return { ...s, projects: [fresh], activeId: fresh.id };
      }
      return { ...s, projects: rest, activeId: s.activeId === id ? rest[rest.length - 1].id : s.activeId };
    });
    notify(tr('Mueble eliminado. Puedes deshacerlo con Ctrl+Z', 'Unit deleted. You can undo it with Ctrl+Z'));
  };

  const duplicate = () => {
    const copy = { ...structuredClone(unit), id: newId(), name: `${unit.name} ${tr('(copia)', '(copy)')}`, updatedAt: Date.now() };
    setState((s) => ({ ...s, projects: [...s.projects, copy], activeId: copy.id }));
    setMenu(null);
    notify(tr('Mueble duplicado', 'Unit duplicated'));
  };

  const remove = () => {
    setState((s) => {
      const rest = s.projects.filter((p) => p.id !== s.activeId);
      if (rest.length === 0) {
        const fresh = createFromPreset(PRESETS.find((p) => p.key === 'biblioteca')!, s.defaults.material);
        return { ...s, projects: [fresh], activeId: fresh.id };
      }
      return { ...s, projects: rest, activeId: rest[rest.length - 1].id };
    });
    setConfirmDelete(false);
    setMenu(null);
    notify(tr('Mueble eliminado', 'Unit deleted'));
  };

  const importFile = async (file: File) => {
    try {
      const imported = parseState(JSON.parse(await file.text()));
      setState((s) => {
        const ids = new Set(s.projects.map((p) => p.id));
        const incoming = imported.projects.map((p) => (ids.has(p.id) ? { ...p, id: newId() } : p));
        return { ...s, projects: [...s.projects, ...incoming], activeId: incoming[0].id };
      });
      notify(tr(`Se importaron ${imported.projects.length} muebles`, `Imported ${imported.projects.length} units`));
    } catch {
      notify(tr('No se pudo leer el archivo: debe ser un respaldo de esta app (.json)', 'Could not read the file: it must be a backup from this app (.json)'));
    }
  };

  const allWarnings: Warning[] = [...result.warnings, ...summary.warnings];
  const order = { error: 0, aviso: 1, info: 2 } as const;
  allWarnings.sort((a, b) => order[a.level] - order[b.level]);
  const hasPieces = result.pieces.length > 0;
  const totalPieces = edits.pieces.reduce((s, p) => s + p.qty, 0);
  const activeResultTab: Exclude<Tab, 'medidas'> = tab === 'medidas' ? 'plano' : tab;

  return (
    <>
      <header className="topbar" ref={topbarRef}>
        <div className="topbar-inner">
          <div className="brand">
            <BrandMark />
            <div>
              <h1>MueblesJP</h1>
              <p>{tr('Despiece de melamina', 'Melamine cut list')}</p>
            </div>
          </div>
          <div className="topbar-tools">
            <div className="history-btns">
              <button type="button" className="btn icon-btn" onClick={history.undo} disabled={!history.canUndo} aria-label={tr('Deshacer', 'Undo')} title={tr('Deshacer (Ctrl+Z)', 'Undo (Ctrl+Z)')}>
                <Icon name="undo" />
              </button>
              <button type="button" className="btn icon-btn" onClick={history.redo} disabled={!history.canRedo} aria-label={tr('Rehacer', 'Redo')} title={tr('Rehacer (Ctrl+Shift+Z)', 'Redo (Ctrl+Shift+Z)')}>
                <Icon name="redo" />
              </button>
            </div>
            <button type="button" className="btn icon-btn" onClick={() => openHelpDialog()} aria-label={tr('Ayuda y glosario', 'Help and glossary')} title={tr('Ayuda (?)', 'Help (?)')}>
              <Icon name="help" />
            </button>
            <button
              type="button"
              className="btn theme-toggle"
              aria-label={theme === 'light' ? tr('Cambiar a modo oscuro', 'Switch to dark mode') : tr('Cambiar a modo claro', 'Switch to light mode')}
              title={theme === 'light' ? tr('Modo oscuro', 'Dark mode') : tr('Modo claro', 'Light mode')}
              onClick={() => setThemePref(theme === 'light' ? 'dark' : 'light')}
            >
              <ThemeIcon theme={theme} />
            </button>
            <div className="segmented lang-switch" role="radiogroup" aria-label={tr('Idioma', 'Language')}>
              {LANGS.map((l) => (
                <button key={l.key} type="button" role="radio" aria-checked={lang === l.key} lang={l.key} title={l.name} onClick={() => setLangState(l.key)}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <div className="projectbar">
            <button type="button" className="project-switch" onClick={() => setDialog('muebles')} aria-haspopup="dialog" title={tr('Mis muebles', 'My units')}>
              <span className="project-thumb">
                <Thumbnail unit={unit} />
              </span>
              <span className="project-text">
                <small>
                  {tr('Mis muebles', 'My units')} · {state.projects.length}
                </small>
                <strong>{unit.name || tr('Sin nombre', 'Untitled')}</strong>
              </span>
              <Icon name="chevron" />
            </button>
            <button type="button" className="btn btn-primary new-btn" onClick={() => setDialog('nuevo')} title={tr('Nuevo mueble (N)', 'New unit (N)')}>
              {tr('+ Nuevo', '+ New')}
            </button>
            <div>
              <button
                type="button"
                className="btn"
                aria-expanded={menu === 'mas'}
                aria-label={tr('Más acciones', 'More actions')}
                onClick={() => {
                  setConfirmDelete(false);
                  setMenu((m) => (m === 'mas' ? null : 'mas'));
                }}
              >
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <circle cx="3" cy="8" r="1.5" />
                  <circle cx="8" cy="8" r="1.5" />
                  <circle cx="13" cy="8" r="1.5" />
                </svg>
                <span className="menu-label">{tr('Más', 'More')}</span>
              </button>
              {menu === 'mas' && (
                <div className="popover" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenu(null);
                      setDialog('combinado');
                    }}
                  >
                    <strong>{tr('Pedido combinado', 'Combined order')}</strong>
                    <span>{tr('Corta y compra varios muebles juntos: menos tableros', 'Cut and buy several units together: fewer boards')}</span>
                  </button>
                  <button type="button" role="menuitem" onClick={duplicate}>
                    <strong>{tr('Duplicar', 'Duplicate')}</strong>
                    <span>{tr(`Copia de “${unit.name}” para hacer una variante`, `Copy of “${unit.name}” to make a variant`)}</span>
                  </button>
                  {!__SINGLE_FILE__ && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          downloadFile(`mueblesjp-respaldo.json`, JSON.stringify(state, null, 2), 'application/json');
                          setMenu(null);
                        }}
                      >
                        <strong>{tr('Descargar respaldo', 'Download backup')}</strong>
                        <span>{tr('Todos tus muebles en un archivo .json', 'All your units in a .json file')}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          fileRef.current?.click();
                          setMenu(null);
                        }}
                      >
                        <strong>{tr('Importar respaldo', 'Import backup')}</strong>
                        <span>{tr('Agrega los muebles de un archivo .json', 'Adds the units from a .json file')}</span>
                      </button>
                    </>
                  )}
                  {canInstall && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenu(null);
                        void promptInstall();
                      }}
                    >
                      <strong>{tr('Instalar la app', 'Install the app')}</strong>
                      <span>{tr('Como una app en tu celular o computadora; funciona sin internet', 'Like an app on your phone or computer; works offline')}</span>
                    </button>
                  )}
                  <hr />
                  {confirmDelete ? (
                    <button type="button" role="menuitem" className="danger" onClick={remove}>
                      <strong>{tr(`Sí, eliminar “${unit.name}”`, `Yes, delete “${unit.name}”`)}</strong>
                      <span>{tr('No se puede deshacer', 'This cannot be undone')}</span>
                    </button>
                  ) : (
                    <button type="button" role="menuitem" className="danger" onClick={() => setConfirmDelete(true)}>
                      <strong>{tr('Eliminar este mueble', 'Delete this unit')}</strong>
                      <span>{tr('Te pide confirmación', 'Asks for confirmation')}</span>
                    </button>
                  )}
                  {visitsEnabled && (
                    <p className="popover-note">
                      {tr(
                        'Este sitio cuenta las visitas de forma anónima (dispositivo, idioma y zona horaria), sin guardar datos personales.',
                        'This site counts visits anonymously (device, language and time zone), without storing personal data.',
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
            {!__SINGLE_FILE__ && (
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importFile(f);
                  e.target.value = '';
                }}
              />
            )}
          </div>
        </div>
      </header>

      <nav className="tabs mobile-tabs" role="tablist" aria-label={tr('Secciones', 'Sections')}>
        {[{ key: 'medidas' as Tab, label: tr('Medidas', 'Dimensions') }, ...RESULT_TABS.map((t) => ({ ...t, label: t.key === 'plano' ? tr('Plano', 'Plan') : t.label }))].map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </nav>

      <main className="workspace" key={lang}>
        <aside className={`editor ${!wide && tab !== 'medidas' ? 'is-inactive' : ''}`} aria-label={tr('Medidas del mueble', 'Unit dimensions')}>
          <ShelfForm
            unit={unit}
            result={result}
            update={update}
            onSaveDefaults={() => {
              setState((s) => ({ ...s, defaults: { material: { ...unit.material } } }));
              notify(tr('Guardado: los muebles nuevos usan estos tableros', 'Saved: new units will use these boards'));
            }}
            customBoards={state.customBoards}
            onSaveBoard={(board) => {
              setState((s) => {
                const same = (b: CatalogBoard) => b.brand === board.brand && b.type === board.type && b.length === board.length && b.width === board.width;
                const existing = s.customBoards.find(same);
                const customBoards = existing
                  ? s.customBoards.map((b) => (same(b) ? { ...b, thicknesses: [...new Set([...b.thicknesses, ...board.thicknesses])].sort((x, y) => x - y) } : b))
                  : [...s.customBoards, board];
                return { ...s, customBoards };
              });
              notify(tr(`Guardado en tus tableros: ${board.brand}`, `Saved to your boards: ${board.brand}`));
            }}
            onRemoveBoard={(board) => {
              setState((s) => ({
                ...s,
                customBoards: s.customBoards.filter((b) => !(b.brand === board.brand && b.type === board.type && b.length === board.length && b.width === board.width)),
              }));
              notify(tr(`Quitado de tus tableros: ${board.brand}`, `Removed from your boards: ${board.brand}`));
            }}
          />
        </aside>

        <section className={`results ${!wide && tab === 'medidas' ? 'is-inactive' : ''}`} aria-label={tr('Resultados', 'Results')}>
          <div className="results-head">
            <div className="results-title">
              <h2>{unit.name || tr('Sin nombre', 'Untitled')}</h2>
              <span className="dims">
                {mm(result.size.width)} × {mm(result.size.height)} × {mm(result.size.depth + result.doors.extraDepth)} mm
              </span>
            </div>
            <div className="results-actions no-print">
              {hasPieces && (
                <button type="button" className="btn btn-sm" onClick={() => setWorkshop('armar')}>
                  <Icon name="workshop" />
                  {tr('Modo taller', 'Workshop mode')}
                </button>
              )}
              {!__SINGLE_FILE__ && (
                <button type="button" className="btn btn-sm" onClick={() => void shareUnit()}>
                  <Icon name="share" />
                  {tr('Compartir', 'Share')}
                </button>
              )}
            </div>
          </div>

          {hasPieces && (
            <div className="stats">
              {summary.boards.map((b) => (
                <div className="stat" key={b.label}>
                  <span className="stat-value">{b.pack.sheets.length}</span>
                  <span className="stat-label">
                    {boardStatLabel(b.pack.sheets.length, summary.interior ? (b.finish === 'interior' ? 'interior' : 'exterior') : null, b.material.color, b.material.boardType)}
                  </span>
                </div>
              ))}
              {summary.fondo && (
                <div className="stat">
                  <span className="stat-value">{summary.fondo.pack.sheets.length}</span>
                  <span className="stat-label">{summary.fondo.pack.sheets.length === 1 ? tr('tablero de fondo', 'back panel board') : tr('tableros de fondo', 'back panel boards')}</span>
                </div>
              )}
              <div className="stat">
                <span className="stat-value">
                  {num(summary.edgeMeters, 1)}
                  <small>m</small>
                </span>
                <span className="stat-label">{tr('de tapacanto', 'of edge banding')}</span>
              </div>
              <div className="stat">
                <span className="stat-value">{totalPieces}</span>
                <span className="stat-label">{tr('piezas a cortar', 'pieces to cut')}</span>
              </div>
              {result.doors.doors.length > 0 && (
                <div className="stat">
                  <span className="stat-value">{result.doors.doors.length}</span>
                  <span className="stat-label">
                    {unit.doors.type === 'corrediza'
                      ? tr('hojas corredizas', 'sliding door panels')
                      : result.doors.doors.length === 1
                        ? tr('puerta con bisagras', 'hinged door')
                        : tr('puertas con bisagras', 'hinged doors')}
                  </span>
                </div>
              )}
              {total > 0 && (
                <div className="stat">
                  <span className="stat-value">{money(total)}</span>
                  <span className="stat-label">{tr('materiales marcados', 'checked materials')}</span>
                </div>
              )}
            </div>
          )}

          {allWarnings.length > 0 && (
            <ul className="warnings">
              {allWarnings.map((w, i) => (
                <li key={i} className={`warning ${w.level}`}>
                  <span className="warning-tag">{w.level === 'error' ? 'Error' : w.level === 'aviso' ? tr('Atención', 'Warning') : tr('Consejo', 'Tip')}</span>
                  <span>{w.text}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="tabs desktop-tabs" role="tablist" aria-label={tr('Resultados', 'Results')}>
            {RESULT_TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={activeResultTab === t.key} onClick={() => setTab(t.key)}>
                {t.label}
              </button>
            ))}
          </div>

          <div className={`tab-panel ${activeResultTab === 'plano' ? '' : 'is-inactive'}`} role="tabpanel">
            {hasPieces ? <PlanPanel unit={built} result={result} /> : <p className="empty-note">{tr('Corrige los errores de arriba para ver el plano.', 'Fix the errors above to see the plan.')}</p>}
          </div>
          <div className={`tab-panel no-print ${activeResultTab === '3d' ? '' : 'is-inactive'}`} role="tabpanel">
            {activeResultTab === '3d' &&
              (hasPieces ? (
                <Suspense fallback={<p className="empty-note">{tr('Cargando la vista 3D…', 'Loading the 3D view…')}</p>}>
                  <Furniture3D unit={built} result={result} theme={theme} />
                </Suspense>
              ) : (
                <p className="empty-note">{tr('Corrige los errores de arriba para ver el mueble en 3D.', 'Fix the errors above to see the unit in 3D.')}</p>
              ))}
          </div>
          <div className={`tab-panel ${activeResultTab === 'despiece' ? '' : 'is-inactive'}`} role="tabpanel">
            <CutList unit={built} summary={summary} edits={edits} update={update} notify={notify} onWorkshop={setWorkshop} />
          </div>
          <div className={`tab-panel ${activeResultTab === 'placas' ? '' : 'is-inactive'}`} role="tabpanel">
            <BoardsView unit={built} summary={summary} />
          </div>
          <div className={`tab-panel ${activeResultTab === 'compras' ? '' : 'is-inactive'}`} role="tabpanel">
            <ShoppingPanel
              unit={built}
              items={shopping}
              prices={state.priceList}
              notify={notify}
              setPrice={(key, value) =>
                setState((s) => {
                  const priceList = { ...s.priceList };
                  if (value && value > 0) priceList[key] = value;
                  else delete priceList[key];
                  return { ...s, priceList };
                })
              }
              setChecked={(key, value) => update((d) => void (d.shopping[key] = value))}
              onCombine={state.projects.length > 1 ? () => setDialog('combinado') : undefined}
              resetChecks={() => update((d) => void (d.shopping = {}))}
            />
          </div>
          <div className={`tab-panel ${activeResultTab === 'armado' ? '' : 'is-inactive'}`} role="tabpanel">
            <StepsPanel
              unit={built}
              plan={assembly}
              pieces={assemblyPieces}
              notify={notify}
              setDone={(key, value) => update((d) => void (d.progress[key] = value))}
              reset={() => update((d) => void (d.progress = {}))}
              onWorkshop={setWorkshop}
            />
          </div>
        </section>
      </main>

      <NewFurnitureDialog
        open={dialog === 'nuevo'}
        welcome={welcome}
        material={state.defaults.material}
        onClose={() => {
          setDialog(null);
          closeWelcome();
        }}
        onCreate={addFromPreset}
      />
      <ProjectsDialog
        open={dialog === 'muebles'}
        onClose={() => setDialog(null)}
        projects={state.projects}
        activeId={state.activeId}
        onOpen={(id) => {
          setState((s) => ({ ...s, activeId: id }));
          setDialog(null);
        }}
        onRename={renameProject}
        onDuplicate={duplicateProject}
        onDelete={deleteProject}
        onNew={() => setDialog('nuevo')}
      />
      <HelpDialog open={help.open} initialTerm={help.term} onClose={() => setHelp({ open: false })} />
      <CombinedDialog
        open={dialog === 'combinado'}
        onClose={() => setDialog(null)}
        projects={state.projects}
        activeId={unit.id}
        priceList={state.priceList}
        notify={notify}
      />
      {hasPieces && (
        <WorkshopMode
          open={workshop !== null}
          initialView={workshop ?? 'armar'}
          onClose={() => setWorkshop(null)}
          unit={built}
          plan={assembly}
          pieces={assemblyPieces}
          cutPieces={edits.pieces}
          setDone={(key, value) => update((d) => void (d.progress[key] = value))}
        />
      )}

      {menu && <div style={{ position: 'fixed', inset: 0, zIndex: 19 }} onClick={() => setMenu(null)} aria-hidden="true" />}
      {(toast || updateReady) && (
        <div className="toast" role="status">
          {toast ? toast.msg : tr('Hay una versión nueva de la app', 'A new version of the app is available')}
          {(toast?.action || (!toast && updateReady)) && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                if (toast?.action) toast.action.run();
                else applyUpdate();
                setToast(null);
              }}
            >
              {toast?.action ? toast.action.label : tr('Actualizar', 'Update')}
            </button>
          )}
        </div>
      )}
    </>
  );
}
