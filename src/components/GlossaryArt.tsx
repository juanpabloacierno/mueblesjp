import { useId, type ReactElement } from 'react';
import type { GlossaryKey } from '../lib/glossary';

/**
 * Dibujos chicos del glosario (viewBox 120 × 80). Usan clases de help.css que leen los colores
 * del tema, así se ven bien en modo claro y oscuro:
 *   p = tablero, hl = pieza destacada, zone = zona marcada, ln = línea, ac = línea de acento,
 *   mt = metal, core = aglomerado / madera, edge = tapacanto, fl = suelo.
 */

type Cls = 'p' | 'hl' | 'zone' | 'ln' | 'mt' | 'core' | 'edge' | 'cut' | 'bg';

function R({ x, y, w, h, c = 'p', rx }: { x: number; y: number; w: number; h: number; c?: Cls; rx?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={rx} className={`ga-${c}`} />;
}

function Floor({ y = 72, x1 = 4, x2 = 116 }: { y?: number; x1?: number; x2?: number }) {
  return <line x1={x1} y1={y} x2={x2} y2={y} className="ga-fl" />;
}

/** Flecha de acento (con punta en una o en las dos puntas). */
function Arrow({ x1, y1, x2, y2, both }: { x1: number; y1: number; x2: number; y2: number; both?: boolean }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = (x: number, y: number, ang: number) => {
    const s = 3.6;
    const p1 = [x - s * Math.cos(ang - 0.45), y - s * Math.sin(ang - 0.45)];
    const p2 = [x - s * Math.cos(ang + 0.45), y - s * Math.sin(ang + 0.45)];
    return <polygon points={`${x},${y} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`} className="ga-acf" />;
  };
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} className="ga-ac" />
      {head(x2, y2, a)}
      {both && head(x1, y1, a + Math.PI)}
    </g>
  );
}

/** Caja de escritorio: tapa, lateral izquierdo (pata) y cajonera a la derecha. */
function Desk({ knee = 'p', modesty, inner = 'p' }: { knee?: 'p' | 'zone'; modesty?: boolean; inner?: Cls }) {
  return (
    <>
      <Floor />
      {knee === 'zone' && <R x={15} y={21} w={57} h={51} c="zone" />}
      <R x={10} y={16} w={100} h={5} />
      <R x={10} y={21} w={5} h={51} />
      <R x={105} y={21} w={5} h={51} />
      <R x={72} y={21} w={5} h={51} c={inner} />
      <R x={77} y={64} w={28} h={4} />
      <R x={78.5} y={23} w={25} h={12} c="ln" />
      <R x={78.5} y={37} w={25} h={12} c="ln" />
      <R x={78.5} y={51} w={25} h={11} c="ln" />
      {[29, 43, 56.5].map((y) => (
        <line key={y} x1={87} y1={y} x2={95} y2={y} className="ga-handle" />
      ))}
      {modesty && <R x={15} y={21} w={57} h={17} c="hl" />}
    </>
  );
}

/** Rayado de pared dentro de un rectángulo (con clipPath propio). */
function Hatch({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const id = `ga-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const lines: ReactElement[] = [];
  for (let i = -h; i < w; i += 5) lines.push(<line key={i} x1={x + i} y1={y + h} x2={x + i + h} y2={y} className="ga-hatch" />);
  return (
    <g>
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height={h} />
      </clipPath>
      <rect x={x} y={y} width={w} height={h} className="ga-wall" />
      <g clipPath={`url(#${id})`}>{lines}</g>
    </g>
  );
}

const ART: Record<GlossaryKey, () => ReactElement> = {
  techo: () => (
    <>
      <Floor />
      <R x={10} y={12} w={4} h={60} />
      <R x={46} y={12} w={4} h={60} />
      <R x={14} y={12} w={32} h={4} c="hl" />
      <R x={14} y={64} w={32} h={4} />
      <R x={66} y={12} w={44} h={4} c="hl" />
      <R x={66} y={16} w={4} h={56} />
      <R x={106} y={16} w={4} h={56} />
      <R x={70} y={64} w={36} h={4} />
    </>
  ),
  zocalo: () => (
    <>
      <Floor />
      <R x={28} y={8} w={5} h={64} />
      <R x={87} y={8} w={5} h={64} />
      <R x={33} y={8} w={54} h={5} />
      <R x={33} y={31} w={54} h={4} />
      <R x={33} y={53} w={54} h={5} />
      <R x={36} y={58} w={48} h={14} c="hl" />
      <Arrow x1={102} y1={58} x2={102} y2={72} both />
    </>
  ),
  patas: () => (
    <>
      <Floor />
      <R x={30} y={8} w={5} h={50} />
      <R x={85} y={8} w={5} h={50} />
      <R x={35} y={8} w={50} h={5} />
      <R x={35} y={53} w={50} h={5} />
      <R x={36} y={58} w={6} h={10} c="hl" />
      <R x={33.5} y={67.5} w={11} h={4.5} rx={1.5} c="hl" />
      <R x={78} y={58} w={6} h={10} c="hl" />
      <R x={75.5} y={67.5} w={11} h={4.5} rx={1.5} c="hl" />
      <Arrow x1={100} y1={56} x2={100} y2={72} both />
    </>
  ),
  fondo: () => (
    <>
      {/* Vistas desde arriba: esquina trasera de un lateral. */}
      <R x={16} y={10} w={7} h={50} />
      <R x={16} y={60} w={38} h={3.5} c="hl" />
      {[19.5].map((x) => (
        <circle key={x} cx={x} cy={61.75} r={1.1} className="ga-acf" />
      ))}
      <R x={70} y={10} w={7} h={50} />
      <R x={74} y={49.5} w={3} h={4} c="cut" />
      <R x={74.5} y={50} w={36} h={3} c="hl" />
      <line x1={8} y1={70} x2={112} y2={70} className="ga-fl" strokeDasharray="2 3" />
    </>
  ),
  maletero: () => (
    <>
      <Floor />
      <R x={20} y={6} w={5} h={66} />
      <R x={95} y={6} w={5} h={66} />
      <R x={25} y={6} w={70} h={4} />
      <R x={25} y={26} w={70} h={4} c="hl" />
      <R x={25} y={64} w={70} h={4} />
      <R x={34} y={15} w={24} h={11} rx={2} c="ln" />
      <path d="M41 15 v-2.5 h10 v2.5" className="ga-ln" />
      <R x={62} y={18} w={22} h={8} rx={1.5} c="ln" />
      <line x1={28} y1={36} x2={92} y2={36} className="ga-rod" />
      <path d="M44 36 l-7 9 h14 z M64 36 l-7 9 h14 z" className="ga-ln" />
    </>
  ),
  divisor: () => (
    <>
      <Floor />
      <R x={18} y={8} w={5} h={64} />
      <R x={97} y={8} w={5} h={64} />
      <R x={23} y={8} w={74} h={4} />
      <R x={23} y={64} w={74} h={4} />
      <R x={57.5} y={12} w={5} h={52} c="hl" />
      <R x={23} y={32} w={34.5} h={3} />
      <R x={62.5} y={42} w={34.5} h={3} />
    </>
  ),
  'lateral-interior': () => <Desk inner="hl" />,
  'hueco-piernas': () => (
    <>
      <Desk knee="zone" />
      <Arrow x1={17} y1={46} x2={70} y2={46} both />
    </>
  ),
  faldon: () => <Desk modesty />,
  'estante-fijo-movil': () => (
    <>
      <Floor />
      <R x={20} y={8} w={5} h={64} />
      <R x={95} y={8} w={5} h={64} />
      <R x={25} y={8} w={70} h={4} />
      <R x={25} y={64} w={70} h={4} />
      {Array.from({ length: 8 }, (_, i) => 16 + i * 6).map((y) => (
        <g key={y}>
          <circle cx={27.5} cy={y} r={0.8} className="ga-dot" />
          <circle cx={92.5} cy={y} r={0.8} className="ga-dot" />
        </g>
      ))}
      <R x={25} y={26} w={70} h={4} c="hl" />
      <circle cx={22.5} cy={28} r={1.2} className="ga-acf" />
      <circle cx={97.5} cy={28} r={1.2} className="ga-acf" />
      <R x={27} y={46} w={66} h={4} c="hl" />
      <R x={26.5} y={50} w={3} h={2} c="mt" />
      <R x={90.5} y={50} w={3} h={2} c="mt" />
    </>
  ),
  'estante-doble': () => (
    <>
      <R x={14} y={18} w={6} h={44} />
      <R x={100} y={18} w={6} h={44} />
      <R x={20} y={34} w={80} h={5} c="hl" />
      <R x={20} y={39} w={80} h={5} c="hl" />
      {[36, 60, 84].map((x) => (
        <line key={x} x1={x} y1={33} x2={x} y2={43} className="ga-screw" />
      ))}
      <Arrow x1={112} y1={34} x2={112} y2={44} both />
    </>
  ),
  'montaje-puerta': () => (
    <>
      {/* Vistas desde arriba: superpuesta (izquierda) y embutida (derecha). */}
      <R x={14} y={12} w={6} h={46} />
      <R x={14} y={58} w={40} h={5} c="hl" />
      <R x={68} y={12} w={6} h={46} />
      <R x={74.5} y={53} w={36} h={5} c="hl" />
      <line x1={8} y1={70} x2={112} y2={70} className="ga-fl" strokeDasharray="2 3" />
    </>
  ),
  bisagra: () => (
    <>
      {/* Cara de adentro de la puerta y el lateral. */}
      <R x={14} y={8} w={50} h={64} />
      <R x={84} y={8} w={8} h={64} />
      {[22, 58].map((y) => (
        <g key={y}>
          <R x={30} y={y - 3} w={56} h={6} c="mt" />
          <circle cx={26} cy={y} r={6.5} className="ga-hl" />
          <circle cx={26} cy={y} r={2.2} className="ga-acf" />
          <R x={80} y={y - 6} w={4} h={12} c="mt" />
        </g>
      ))}
      <Arrow x1={14} y1={40} x2={26} y2={40} both />
    </>
  ),
  'puerta-corrediza': () => (
    <>
      {/* Desde arriba: dos rieles y dos hojas que se solapan. */}
      <R x={10} y={22} w={5} h={40} />
      <R x={105} y={22} w={5} h={40} />
      <line x1={15} y1={46} x2={105} y2={46} className="ga-ln" />
      <line x1={15} y1={54} x2={105} y2={54} className="ga-ln" />
      <R x={15} y={44} w={50} h={4} c="hl" />
      <R x={55} y={52} w={50} h={4} c="hl" />
      <Arrow x1={52} y1={34} x2={28} y2={34} />
      <Arrow x1={68} y1={66} x2={92} y2={66} />
    </>
  ),
  corredera: () => (
    <>
      <R x={8} y={10} w={60} h={60} c="ln" />
      <R x={10} y={52} w={56} h={4} c="mt" />
      <R x={36} y={49} w={62} h={3} c="mt" />
      <R x={44} y={26} w={54} h={22} />
      <R x={98} y={20} w={6} h={34} c="hl" />
      <line x1={106} y1={32} x2={106} y2={42} className="ga-handle" />
      <Arrow x1={74} y1={14} x2={108} y2={14} />
    </>
  ),
  'ranura-cajon': () => (
    <>
      {/* Corte de la caja del cajón: el fondo entra en la ranura de los costados. */}
      <R x={20} y={20} w={8} h={44} />
      <R x={92} y={20} w={8} h={44} />
      <R x={25} y={53.5} w={3} h={3.5} c="cut" />
      <R x={92} y={53.5} w={3} h={3.5} c="cut" />
      <R x={25.5} y={54} w={69} h={2.5} c="hl" />
      <Arrow x1={108} y1={57} x2={108} y2={64} both />
      <line x1={100} y1={64} x2={112} y2={64} className="ga-ln" strokeDasharray="2 2" />
    </>
  ),
  'frente-cajon': () => (
    <>
      {/* Embutidos (izquierda) y superpuestos (derecha). */}
      <R x={8} y={14} w={5} h={52} />
      <R x={51} y={14} w={5} h={52} />
      <R x={13} y={14} w={38} h={4} />
      <R x={13} y={62} w={38} h={4} />
      <R x={15.5} y={20.5} w={33} h={19} c="hl" />
      <R x={15.5} y={41.5} w={33} h={18.5} c="hl" />
      <R x={64} y={14} w={5} h={52} />
      <R x={107} y={14} w={5} h={52} />
      <R x={69} y={14} w={38} h={4} />
      <R x={69} y={62} w={38} h={4} />
      <R x={64.5} y={14.5} w={47} h={24} c="hl" />
      <R x={64.5} y={40.5} w={47} h={25} c="hl" />
      {[
        [27, 30],
        [27, 50.5],
        [83, 26.5],
        [83, 53],
      ].map(([x, y]) => (
        <line key={`${x}-${y}`} x1={x} y1={y} x2={x + 10} y2={y} className="ga-handle" />
      ))}
    </>
  ),
  'tope-zapatero': () => (
    <>
      {/* Corte de costado: estante inclinado, el frente a la izquierda. */}
      <R x={12} y={8} w={96} h={64} c="ln" />
      <path d="M24 58 L100 38 L100 42 L24 62 Z" className="ga-p" />
      <R x={19} y={48} w={5} h={15} c="hl" />
      <path d="M27 54 q3 -9 13 -9 l22 -6 q7 -1 7 5 l-38 11 z" className="ga-ln" />
    </>
  ),
  veta: () => (
    <>
      <R x={12} y={16} w={96} h={44} c="core" />
      {[24, 31, 38, 45, 52].map((y, i) => (
        <path key={y} d={`M14 ${y} C 40 ${y - 3 + (i % 2) * 5}, 70 ${y + 4}, 106 ${y - 1}`} className="ga-grain" />
      ))}
      <Arrow x1={20} y1={68} x2={100} y2={68} both />
    </>
  ),
  kerf: () => (
    <>
      <circle cx={60} cy={18} r={13} className="ga-blade" />
      <R x={10} y={26} w={47} h={32} />
      <R x={63} y={26} w={47} h={32} />
      <R x={57} y={26} w={6} h={32} c="zone" />
      <Arrow x1={44} y1={68} x2={56} y2={68} />
      <Arrow x1={76} y1={68} x2={64} y2={68} />
    </>
  ),
  refilado: () => (
    <>
      <R x={12} y={10} w={96} h={60} />
      <R x={12} y={10} w={96} h={6} c="zone" />
      <R x={12} y={64} w={96} h={6} c="zone" />
      <R x={12} y={16} w={6} h={48} c="zone" />
      <R x={102} y={16} w={6} h={48} c="zone" />
      <R x={21} y={19} w={38} h={20} c="ln" />
      <R x={62} y={19} w={37} h={20} c="ln" />
      <R x={21} y={42} w={52} h={19} c="ln" />
    </>
  ),
  tapacanto: () => (
    <>
      <path d="M18 34 L78 34 L100 20 L40 20 Z" className="ga-p" />
      <path d="M78 34 L100 20 L100 27 L78 41 Z" className="ga-core" />
      <R x={18} y={34} w={60} h={7} c="core" />
      <R x={18} y={34} w={40} h={7} c="edge" />
      <path d="M58 37.5 C 70 44, 84 50, 92 56" className="ga-edge-line" />
      <circle cx={96} cy={60} r={9} className="ga-edge-roll" />
      <circle cx={96} cy={60} r={3.5} className="ga-ln" />
    </>
  ),
  holgura: () => (
    <>
      <R x={16} y={14} w={6} h={52} />
      <R x={98} y={14} w={6} h={52} />
      <R x={24} y={38} w={72} h={5} c="hl" />
      <R x={22} y={36} w={2} h={9} c="edge" />
      <R x={96} y={36} w={2} h={9} c="edge" />
      <Arrow x1={23} y1={26} x2={23} y2={34} />
      <Arrow x1={97} y1={26} x2={97} y2={34} />
    </>
  ),
  nicho: () => (
    <>
      <Hatch x={4} y={4} w={112} h={72} />
      <R x={22} y={14} w={76} h={62} c="bg" />
      <R x={26} y={18} w={4} h={58} c="hl" />
      <R x={90} y={18} w={4} h={58} c="hl" />
      <R x={30} y={18} w={60} h={4} c="hl" />
      <R x={30} y={66} w={60} h={4} c="hl" />
      <Arrow x1={60} y1={30} x2={60} y2={15} />
      <Arrow x1={44} y1={45} x2={23} y2={45} />
      <Arrow x1={76} y1={45} x2={97} y2={45} />
    </>
  ),
};

/** Claves que tienen dibujo (para los tests). */
export const ART_KEYS = Object.keys(ART) as GlossaryKey[];

export function GlossaryArt({ term, className = '' }: { term: GlossaryKey; className?: string }) {
  const Draw = ART[term];
  return (
    <svg viewBox="0 0 120 80" className={`ga ${className}`} aria-hidden="true" focusable="false">
      <Draw />
    </svg>
  );
}

/** Íconos de los pasos de "Cómo se usa" (48 × 48, trazo). */
const STEP_ICONS: Record<string, () => ReactElement> = {
  elegir: () => (
    <>
      <rect x="6" y="6" width="15" height="15" rx="2" />
      <rect x="27" y="6" width="15" height="15" rx="2" />
      <rect x="6" y="27" width="15" height="15" rx="2" />
      <rect x="27" y="27" width="15" height="15" rx="2" className="hi-fill" />
      <path d="M31 34.5l3 3 5-6" />
    </>
  ),
  medir: () => (
    <>
      <rect x="4" y="17" width="40" height="14" rx="2" transform="rotate(-20 24 24)" />
      <path d="M12 26.5l-1.5-4M18 24.3l-2.4-6.6M24 22.1l-1.5-4M30 19.9l-2.4-6.6M36 17.7l-1.5-4" />
    </>
  ),
  ver: () => (
    <>
      <path d="M24 6l16 9v18l-16 9-16-9V15z" />
      <path d="M8 15l16 9 16-9M24 24v18" />
    </>
  ),
  cortar: () => (
    <>
      <rect x="5" y="8" width="38" height="32" rx="2" />
      <path d="M5 22h22M27 8v32M27 26h16" />
      <rect x="8" y="11" width="16" height="8" className="hi-fill" />
    </>
  ),
  comprar: () => (
    <>
      <path d="M5 8h6l5 22h22l4-15H14" />
      <circle cx="19" cy="38" r="3" />
      <circle cx="35" cy="38" r="3" />
    </>
  ),
  armar: () => (
    <>
      <path d="M30 8l10 10-4 4-10-10z" />
      <path d="M26 12L10 28l-3 10 10-3 16-16" />
      <path d="M8 40h14" />
    </>
  ),
};

export function StepIcon({ name }: { name: keyof typeof STEP_ICONS }) {
  const Draw = STEP_ICONS[name];
  return (
    <svg viewBox="0 0 48 48" className="hi" aria-hidden="true" focusable="false">
      <Draw />
    </svg>
  );
}

export type StepIconName = keyof typeof STEP_ICONS;
