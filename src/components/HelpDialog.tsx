import { useEffect, useMemo, useRef, useState } from 'react';
import { glossary, isGlossaryKey, searchGlossary, type GlossaryKey } from '../lib/glossary';
import { tr } from '../lib/i18n';
import { Dialog } from './Dialog';
import { GlossaryArt, StepIcon, type StepIconName } from './GlossaryArt';
import './help.css';

type HelpTab = 'uso' | 'glosario' | 'consejos' | 'atajos';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Término del glosario a mostrar al abrir (abre la pestaña Glosario). */
  initialTerm?: string;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function steps(): { icon: StepIconName; title: string; text: string }[] {
  return [
    {
      icon: 'elegir',
      title: tr('Elige un mueble', 'Pick a unit'),
      text: tr(
        'Toca «+ Nuevo» y elige un modelo parecido al que quieres: clóset, librero, escritorio, cómoda… Es un punto de partida: todo se puede cambiar.',
        'Tap “+ New” and pick a model close to what you want: wardrobe, bookcase, desk, chest of drawers… It is just a starting point: everything can be changed.',
      ),
    },
    {
      icon: 'medir',
      title: tr('Ajusta las medidas', 'Adjust the dimensions'),
      text: tr(
        'En «Medidas» pon el ancho, el alto y la profundidad, y después las columnas, estantes, cajones y puertas. Si va en un hueco de la pared, activa «empotrado» y carga las medidas del hueco.',
        'In “Dimensions” enter the width, height and depth, then the columns, shelves, drawers and doors. If it goes into a wall alcove, turn on “built-in” and enter the alcove size.',
      ),
    },
    {
      icon: 'ver',
      title: tr('Revisa el plano y el 3D', 'Check the plan and the 3D view'),
      text: tr(
        'El plano muestra cada espacio libre en milímetros y dónde marcar los estantes. En 3D lo giras, abres las puertas y ves los colores elegidos. Lee los avisos: te dicen si algo no conviene.',
        'The plan shows every clear space in millimeters and where to mark the shelves. In 3D you can rotate it, open the doors and see the chosen colors. Read the warnings: they tell you when something is not a good idea.',
      ),
    },
    {
      icon: 'cortar',
      title: tr('Pide los cortes', 'Order the cuts'),
      text: tr(
        'En «Despiece» está la lista de piezas con su letra, medida y cantos con tapacanto; en «Tableros», cómo se acomodan en cada tablero. Copia la lista o descárgala y llévala al centro de corte.',
        'The “Cut list” has every piece with its letter, size and edges to band; “Boards” shows how they fit on each board. Copy or download the list and take it to the cutting service.',
      ),
    },
    {
      icon: 'comprar',
      title: tr('Compra los materiales', 'Buy the materials'),
      text: tr(
        'En «Compras» están los tableros, el tapacanto, los herrajes y los tornillos que hacen falta. Carga tus precios para ver el total y marca lo que ya tienes.',
        '“Shopping” lists the boards, edge banding, hardware and screws you need. Enter your prices to see the total and check off what you already have.',
      ),
    },
    {
      icon: 'armar',
      title: tr('Arma paso a paso', 'Assemble step by step'),
      text: tr(
        'En «Armado» cada paso tiene un dibujo con las piezas que entran y los tornillos que llevan. El modo taller lo muestra en grande, de a un paso por pantalla, ideal para el celular en el taller.',
        '“Assembly” has a drawing for each step with the pieces that go in and the screws they take. Workshop mode shows it full-screen, one step per screen: ideal for your phone in the workshop.',
      ),
    },
  ];
}

function tips(): { title: string; text: string }[] {
  return [
    {
      title: tr('Mide el hueco en tres alturas', 'Measure the alcove at three heights'),
      text: tr(
        'Las paredes casi nunca están derechas. Mide el ancho arriba, al medio y abajo, y la profundidad en tres puntos; usa la medida más chica.',
        'Walls are almost never straight. Measure the width at the top, middle and bottom, and the depth at three points; use the smallest figure.',
      ),
    },
    {
      title: tr('Pide el corte con el tapacanto pegado', 'Have the edge banding applied at the cutting service'),
      text: tr(
        'Los centros de corte pegan el tapacanto con máquina: queda mejor y más firme que a mano. Lleva la lista del despiece con los cantos marcados.',
        'Cutting services apply edge banding by machine: it looks better and lasts longer than doing it by hand. Bring the cut list with the edges marked.',
      ),
    },
    {
      title: tr('Rotula cada pieza con su letra', 'Label each piece with its letter'),
      text: tr(
        'Apenas recibas las piezas, escribe en una cinta de papel la letra del despiece (A, B, C…). Las instrucciones de armado usan las mismas letras.',
        'As soon as you get the pieces, write the cut list letter (A, B, C…) on a strip of masking tape. The assembly instructions use the same letters.',
      ),
    },
    {
      title: tr('Marca y perfora con las piezas acostadas', 'Mark and drill with the pieces lying flat'),
      text: tr(
        'Marca las alturas de estantes y correderas con la tabla de espacios del plano, y haz los agujeros guía antes de armar. Es mucho más fácil que con el mueble parado.',
        'Mark the shelf and slide heights with the spaces table in the plan, and drill the pilot holes before assembly. Much easier than with the unit standing.',
      ),
    },
    {
      title: tr('Comprueba la escuadra midiendo las diagonales', 'Check it is square by measuring the diagonals'),
      text: tr(
        'Antes de clavar el fondo, mide de esquina a esquina en cruz: si las dos diagonales miden lo mismo, la caja está a escuadra.',
        'Before nailing the back panel, measure corner to corner both ways: if the two diagonals match, the box is square.',
      ),
    },
    {
      title: tr('Agujero guía para cada tornillo', 'A pilot hole for every screw'),
      text: tr(
        'En el canto de la melamina, un tornillo sin agujero guía de 3 mm la puede rajar. Atornilla derecho y sin apretar de más.',
        'Driving a screw into a melamine edge without a 3 mm pilot hole can split it. Screw in straight and do not overtighten.',
      ),
    },
    {
      title: tr('Fija los muebles altos a la pared', 'Fix tall units to the wall'),
      text: tr(
        'Un librero o clóset alto puede volcarse. Atorníllalo a la pared con escuadras y tacos adecuados para tu pared, sobre todo si hay chicos en casa.',
        'A tall bookcase or wardrobe can tip over. Screw it to the wall with angle brackets and wall plugs suited to your wall, especially if there are children at home.',
      ),
    },
    {
      title: tr('Arma cerca de donde va el mueble', 'Assemble close to where it goes'),
      text: tr(
        'Un clóset armado pesa mucho y a veces no pasa por la puerta ni se puede levantar dentro del hueco. La app avisa cuando la diagonal no entra.',
        'An assembled wardrobe is heavy and sometimes does not fit through the door or cannot be stood up in the alcove. The app warns you when the diagonal does not fit.',
      ),
    },
  ];
}

function shortcuts(): { keys: string[]; text: string }[] {
  const mod = isMac ? '⌘' : 'Ctrl';
  return [
    { keys: [mod, 'Z'], text: tr('Deshacer', 'Undo') },
    { keys: [mod, 'Shift', 'Z'], text: tr('Rehacer', 'Redo') },
    { keys: ['N'], text: tr('Nuevo mueble', 'New unit') },
    { keys: ['T'], text: tr('Modo taller', 'Workshop mode') },
    { keys: ['?'], text: tr('Abrir esta ayuda', 'Open this help') },
    { keys: ['Esc'], text: tr('Cerrar una ventana', 'Close a window') },
  ];
}

export function HelpDialog({ open, onClose, initialTerm }: Props) {
  const startTerm = isGlossaryKey(initialTerm) ? initialTerm : undefined;
  const [tab, setTab] = useState<HelpTab>(startTerm ? 'glosario' : 'uso');
  const [query, setQuery] = useState('');
  const [focusTerm, setFocusTerm] = useState<GlossaryKey | undefined>(startTerm);
  const listRef = useRef<HTMLDivElement>(null);

  // Al abrir (o cambiar el término pedido) va a la pestaña que corresponde.
  useEffect(() => {
    if (!open) return;
    setQuery('');
    if (startTerm) {
      setTab('glosario');
      setFocusTerm(startTerm);
    } else {
      setFocusTerm(undefined);
    }
  }, [open, startTerm]);

  useEffect(() => {
    if (!open || tab !== 'glosario' || !focusTerm) return;
    const id = requestAnimationFrame(() => {
      const card = listRef.current?.querySelector<HTMLElement>(`[data-term="${focusTerm}"]`);
      card?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [open, tab, focusTerm]);

  const results = useMemo(() => (query.trim() ? searchGlossary(query) : glossary()), [query, open]);

  const tabs: { key: HelpTab; label: string }[] = [
    { key: 'uso', label: tr('Cómo se usa', 'How it works') },
    { key: 'glosario', label: tr('Glosario', 'Glossary') },
    { key: 'consejos', label: tr('Consejos', 'Tips') },
    { key: 'atajos', label: tr('Atajos', 'Shortcuts') },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      className="help-dlg"
      title={tr('Ayuda', 'Help')}
      subtitle={tr('Cómo usar la app y qué significa cada término del oficio.', 'How to use the app and what each trade term means.')}
    >
      <div className="help-tabs" role="tablist" aria-label={tr('Secciones de la ayuda', 'Help sections')}>
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'uso' && (
        <ol className="help-steps">
          {steps().map((s, i) => (
            <li key={s.icon} className="help-step">
              <span className="help-step-icon">
                <StepIcon name={s.icon} />
                <span className="help-step-num">{i + 1}</span>
              </span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {tab === 'glosario' && (
        <div className="help-glossary">
          <label className="help-search">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.5" />
              <path d="M13 13l4.5 4.5" />
            </svg>
            <input
              type="search"
              className="input"
              placeholder={tr('Buscar: zócalo, bisagra, tapacanto…', 'Search: plinth, hinge, edge banding…')}
              aria-label={tr('Buscar en el glosario', 'Search the glossary')}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setFocusTerm(undefined);
              }}
            />
          </label>
          <div className="help-cards" ref={listRef}>
            {results.map((e) => (
              <article key={e.key} data-term={e.key} className={`help-card ${focusTerm === e.key ? 'is-focus' : ''}`}>
                <div className="help-card-art">
                  <GlossaryArt term={e.key} />
                </div>
                <h3>{e.term}</h3>
                <p className="help-card-short">{e.short}</p>
                <p className="help-card-long">{e.long}</p>
              </article>
            ))}
            {results.length === 0 && (
              <p className="help-empty">{tr('No hay términos con esas palabras.', 'No terms match those words.')}</p>
            )}
          </div>
        </div>
      )}

      {tab === 'consejos' && (
        <ul className="help-tips">
          {tips().map((t) => (
            <li key={t.title}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M10 2.5a5.5 5.5 0 0 0-3.2 10c.6.4.9 1 .9 1.6v.4h4.6v-.4c0-.6.3-1.2.9-1.6A5.5 5.5 0 0 0 10 2.5z" />
                <path d="M8 17.5h4" />
              </svg>
              <div>
                <h3>{t.title}</h3>
                <p>{t.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {tab === 'atajos' && (
        <div className="help-keys">
          <p className="help-keys-note">
            {tr('Con un teclado puedes hacer lo más común sin el mouse:', 'With a keyboard you can do the most common things without the mouse:')}
          </p>
          <dl>
            {shortcuts().map((s) => (
              <div key={s.text} className="help-key-row">
                <dt>
                  {s.keys.map((k, i) => (
                    <span key={k}>
                      {i > 0 && <span className="help-plus">+</span>}
                      <kbd>{k}</kbd>
                    </span>
                  ))}
                </dt>
                <dd>{s.text}</dd>
              </div>
            ))}
          </dl>
          <p className="help-keys-note">
            {tr('Las letras sueltas (N, T, ?) no hacen nada mientras escribes en un campo.', 'Single letters (N, T, ?) do nothing while you are typing in a field.')}
          </p>
        </div>
      )}
    </Dialog>
  );
}
