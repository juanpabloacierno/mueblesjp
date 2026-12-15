import { useEffect, useMemo, useState } from 'react';
import type { AssemblyPlan } from '../lib/assembly';
import type { Piece } from '../lib/types';

/** Clave de lo que cambia el dibujo: si solo se marca un paso, no se vuelve a dibujar. */
function drawingKey(plan: AssemblyPlan, pieces: Piece[]): string {
  return JSON.stringify([plan.scene, plan.steps.map((s) => [s.add, s.explode, s.view]), pieces.map((p) => [p.code, p.name, p.length, p.width])]);
}

/** Dibujos ya hechos (los últimos dos muebles): la pestaña Armado y el modo taller los comparten. */
const cache = new Map<string, { images: (string | undefined)[]; complete: boolean; failed: boolean }>();
function remember(key: string, entry: { images: (string | undefined)[]; complete: boolean; failed: boolean }) {
  cache.delete(key);
  cache.set(key, entry);
  while (cache.size > 2) cache.delete(cache.keys().next().value!);
}

/**
 * Dibujos de cada paso del armado (data URLs), de a uno para no trabar la página.
 * `failed` es verdadero si el navegador no puede dibujar (sin WebGL).
 */
export function useAssemblyImages(plan: AssemblyPlan, pieces: Piece[]): { images: (string | undefined)[]; failed: boolean } {
  const key = useMemo(() => drawingKey(plan, pieces), [plan, pieces]);
  const cached = cache.get(key);
  const [images, setImages] = useState<(string | undefined)[]>(() => (cached?.complete ? cached.images : []));
  const [failed, setFailed] = useState(() => !!cached?.failed);

  useEffect(() => {
    const hit = cache.get(key);
    if (hit?.complete) {
      setImages(hit.images);
      setFailed(hit.failed);
      return;
    }
    let cancelled = false;
    let drawn: (string | undefined)[] = [];
    setImages([]);
    setFailed(false);
    // El dibujante usa three.js: se carga aparte.
    import('./assemblyRender')
      .then(({ renderAssembly }) =>
        renderAssembly(
          plan,
          pieces,
          (i, url) => {
            if (cancelled) return;
            drawn = Object.assign([...drawn], { [i]: url });
            setImages(drawn);
          },
          () => cancelled,
        ),
      )
      .then((ok) => {
        if (cancelled) return;
        if (ok === false) {
          setFailed(true);
          remember(key, { images: [], complete: true, failed: true });
        } else {
          remember(key, { images: drawn, complete: true, failed: false });
        }
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // Solo se vuelve a dibujar si cambia la geometría (no al marcar un paso).
  }, [key]);

  return { images, failed };
}
