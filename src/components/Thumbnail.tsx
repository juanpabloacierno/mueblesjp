import { memo, useId, useMemo } from 'react';
import { finishFor } from '../lib/catalog';
import { backLook, decorLook } from '../lib/decor';
import { legType } from '../lib/legs';
import { resolveUnit } from '../lib/resolve';
import { computeShelfUnit } from '../lib/shelf';
import type { FrontPanel, Material, ShelfUnit, ShelfUnitResult } from '../lib/types';
import './gallery.css';

interface Props {
  unit: ShelfUnit;
  className?: string;
  /** Texto para lectores de pantalla; sin él, el dibujo es decorativo. */
  label?: string;
}

/** Mezcla dos colores #rrggbb (k = parte del segundo). */
function mix(a: string, b: string, k: number): string {
  const pa = /^#?([0-9a-f]{6})$/i.exec(a.trim());
  const pb = /^#?([0-9a-f]{6})$/i.exec(b.trim());
  if (!pa || !pb) return a;
  const na = parseInt(pa[1], 16);
  const nb = parseInt(pb[1], 16);
  const ch = [16, 8, 0].map((sh) => Math.round(((na >> sh) & 255) * (1 - k) + ((nb >> sh) & 255) * k));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Aclara (amount > 0) u oscurece (amount < 0) un color #rrggbb. */
function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = amount >= 0 ? c + (255 - c) * amount : c * (1 + amount);
    return Math.max(0, Math.min(255, Math.round(v)));
  });
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

interface Colors {
  exterior: string;
  interior: string;
  body: string;
  back: string | null;
  wood: boolean;
}

function colorsFor(m: Material, hasBack: boolean): Colors {
  const ext = decorLook(m.brand, m.color, m.boardType, m.hasGrain);
  const int = m.interior.enabled ? decorLook(m.interior.brand, m.interior.color, m.interior.boardType, m.interior.hasGrain) : ext;
  const body = finishFor(m, 'cuerpo') === 'interior' ? int.hex : ext.hex;
  // El fondo se ve un poco más oscuro, como si estuviera en sombra (mitad color del fondo, mitad interior).
  const back = hasBack ? shade(mix(int.hex, backLook(m.backType).hex, 0.5), -0.12) : null;
  return { exterior: ext.hex, interior: int.hex, body, back, wood: ext.wood };
}

const BODY_ROLES = new Set<FrontPanel['role']>(['lateral', 'techo', 'piso', 'zocalo', 'maletero', 'faldon']);

interface Drawing {
  r: ShelfUnitResult;
  colors: Colors;
}

function compute(unit: ShelfUnit): Drawing | null {
  try {
    const built = resolveUnit(unit);
    const r = computeShelfUnit(built);
    if (r.pieces.length === 0 || !(r.size.width > 0) || !(r.size.height > 0)) return null;
    return { r, colors: colorsFor(built.material, built.back.mode !== 'ninguno') };
  } catch {
    return null;
  }
}

/** Clave estable del dibujo: lo que cambia la forma o el color, no la fecha ni el nombre. */
function drawingKey(unit: ShelfUnit): string {
  const { id: _id, name: _name, updatedAt: _u, shopping: _s, progress: _p, ...rest } = unit;
  return JSON.stringify(rest);
}

/**
 * Vista de frente en miniatura, calculada con el mismo motor que el plano: caja, estantes,
 * divisores, puertas, cajones, barras, zapateros, patas y huecos para las piernas, con el
 * color de los tableros elegidos. Sirve de 48 px a 360 px.
 */
export const Thumbnail = memo(function Thumbnail({ unit, className = '', label }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const key = drawingKey(unit);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const drawing = useMemo(() => compute(unit), [key]);
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };

  if (!drawing) {
    const w = Math.max(1, unit.width || 800);
    const h = Math.max(1, unit.height || 800);
    const pad = Math.max(w, h) * 0.06;
    return (
      <svg className={`thumb ${className}`} viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`} preserveAspectRatio="xMidYMid meet" {...a11y}>
        <rect x={0} y={0} width={w} height={h} rx={pad * 0.15} className="thumb-fallback" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }

  const { r, colors } = drawing;
  const W = r.size.width;
  const H = r.size.height;
  const pad = Math.max(W, H) * 0.06;
  const Y = (y: number) => H - y;
  const rect = (x: number, y: number, w: number, h: number) => ({ x, y: Y(y + h), width: Math.max(0, w), height: Math.max(0, h) });
  const knees = new Set(r.knees.map((k) => k.column));
  const lift = r.legs?.height ?? 0;
  const frontFill = `url(#${uid}-front)`;
  const stroke = { vectorEffect: 'non-scaling-stroke' as const };

  // Fondo visible detrás de cada columna (no en los huecos para las piernas).
  const backs: { x: number; y: number; w: number; h: number }[] = [];
  if (colors.back) {
    for (const c of r.columns) {
      if (knees.has(c.index)) continue;
      backs.push({ x: c.x, y: r.interior.baseY, w: c.width, h: r.columnsTop - r.interior.baseY });
    }
    if (r.maletero) backs.push({ x: r.columns[0]?.x ?? 0, y: r.maletero.shelfTop, w: r.interior.width, h: r.maletero.height });
  }

  const panels = [...r.panels].sort((a, b) => Number(BODY_ROLES.has(a.role)) - Number(BODY_ROLES.has(b.role)));
  const legXs = r.legs ? [...new Set(r.legs.positions.map((p) => Math.round(p.x)))] : [];
  const legW = r.legs ? Math.max(28, legType(r.legs.model).diameter) : 0;

  return (
    <svg className={`thumb ${className}`} viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`} preserveAspectRatio="xMidYMid meet" {...a11y}>
      <defs>
        <linearGradient id={`${uid}-front`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(colors.exterior, 0.1)} />
          <stop offset="0.55" stopColor={colors.exterior} />
          <stop offset="1" stopColor={shade(colors.exterior, colors.wood ? -0.12 : -0.06)} />
        </linearGradient>
        {colors.wood && (
          <pattern id={`${uid}-grain`} width={W / 6} height={H} patternUnits="userSpaceOnUse">
            <path d={`M ${W / 24} 0 V ${H} M ${W / 9} 0 V ${H}`} stroke={shade(colors.exterior, -0.18)} strokeOpacity="0.35" strokeWidth={W / 400} />
          </pattern>
        )}
      </defs>

      {/* Sombra en el piso */}
      <ellipse cx={W / 2} cy={Y(0) + pad * 0.12} rx={W * 0.56} ry={pad * 0.22} className="thumb-shadow" />

      {backs.map((b, i) => (
        <rect key={`b${i}`} {...rect(b.x, b.y, b.w, b.h)} fill={colors.back!} />
      ))}

      {legXs.map((x) => (
        <rect key={`l${x}`} {...rect(x - legW / 2, 0, legW, lift)} className="thumb-leg" />
      ))}

      {panels.map((p, i) => {
        const fill = BODY_ROLES.has(p.role) ? colors.body : colors.interior;
        return (
          <rect
            key={`p${i}`}
            {...rect(p.x, p.y, p.w, p.h)}
            fill={p.recessed ? shade(fill, -0.1) : fill}
            className="thumb-line"
            {...stroke}
          />
        );
      })}

      {r.rods.map((rod, i) => {
        const c = r.columns[rod.column];
        if (!c) return null;
        return <line key={`r${i}`} x1={c.x + 4} x2={c.x + rod.length - 4} y1={Y(rod.y)} y2={Y(rod.y)} className="thumb-rod" {...stroke} />;
      })}

      {r.shoeRacks.flatMap((z, i) =>
        z.levels.map((l, j) => (
          <line key={`z${i}-${j}`} x1={z.x + 6} x2={z.x + z.width - 6} y1={Y(l.front)} y2={Y(l.front)} className="thumb-shoe" {...stroke} />
        )),
      )}

      {r.drawers.flatMap((d, i) =>
        d.fronts.map((f, j) => {
          const h = d.frontHs[j] ?? d.frontH;
          const hw = Math.min(120, d.frontW * 0.32);
          const hy = f + h - Math.min(45, h * 0.3);
          return (
            <g key={`d${i}-${j}`}>
              <rect {...rect(d.x, f, d.frontW, h)} fill={frontFill} className="thumb-line" {...stroke} />
              {colors.wood && <rect {...rect(d.x, f, d.frontW, h)} fill={`url(#${uid}-grain)`} />}
              <line x1={d.x + d.frontW / 2 - hw / 2} x2={d.x + d.frontW / 2 + hw / 2} y1={Y(hy)} y2={Y(hy)} className="thumb-handle" {...stroke} />
            </g>
          );
        }),
      )}

      {r.doors.doors.map((d, i) => {
        const sliding = d.track !== null;
        const handleH = Math.min(140, d.h * 0.22);
        const handleRight = sliding ? d.x + d.w / 2 < W / 2 : d.hingeSide !== 'derecha';
        const hx = handleRight ? d.x + d.w - Math.min(45, d.w * 0.12) : d.x + Math.min(45, d.w * 0.12);
        const hc = d.h > 1200 ? Math.min(d.y + d.h - handleH, Math.max(d.y + handleH, 1050)) : d.y + d.h / 2;
        return (
          <g key={`door${i}`} className={sliding ? 'thumb-door is-sliding' : 'thumb-door'}>
            <rect {...rect(d.x, d.y, d.w, d.h)} fill={frontFill} className="thumb-line" {...stroke} />
            {colors.wood && <rect {...rect(d.x, d.y, d.w, d.h)} fill={`url(#${uid}-grain)`} />}
            <line x1={hx} x2={hx} y1={Y(hc + handleH / 2)} y2={Y(hc - handleH / 2)} className="thumb-handle" {...stroke} />
          </g>
        );
      })}

      {/* Piso de la habitación */}
      <line x1={-pad * 0.7} x2={W + pad * 0.7} y1={Y(0)} y2={Y(0)} className="thumb-floor" {...stroke} />
    </svg>
  );
});
