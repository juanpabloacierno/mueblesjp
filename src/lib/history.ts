import { useCallback, useRef, useState } from 'react';

/**
 * Deshacer / rehacer. El núcleo es puro (para probarlo sin React); el hook lo envuelve con
 * la misma firma que useState. Los cambios seguidos (escribir un número, mover un contador)
 * dentro de `coalesceMs` se juntan en un solo paso.
 */

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Momento del último cambio guardado (para juntar cambios seguidos). */
  lastAt: number;
}

export const DEFAULT_LIMIT = 100;
export const DEFAULT_COALESCE_MS = 600;

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], lastAt: -Infinity };
}

/** Agrega un estado nuevo. Si llega pegado al anterior, reemplaza el presente sin sumar un paso. */
export function push<T>(h: History<T>, next: T, now: number, coalesceMs = DEFAULT_COALESCE_MS, limit = DEFAULT_LIMIT): History<T> {
  if (Object.is(next, h.present)) return h;
  const coalesce = h.past.length > 0 && now - h.lastAt < coalesceMs;
  if (coalesce) return { past: h.past, present: next, future: [], lastAt: now };
  const past = [...h.past, h.present];
  if (past.length > limit) past.splice(0, past.length - limit);
  return { past, present: next, future: [], lastAt: now };
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  const previous = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future], lastAt: -Infinity };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest, lastAt: -Infinity };
}

export interface UndoControls<T> {
  undo(): void;
  redo(): void;
  canUndo: boolean;
  canRedo: boolean;
  /** Empieza de nuevo con este estado, sin historial. */
  reset(state: T): void;
}

/** Como useState, pero con deshacer / rehacer. */
export function useUndoableState<T>(
  init: () => T,
  opts?: { limit?: number; coalesceMs?: number },
): [T, (next: T | ((prev: T) => T)) => void, UndoControls<T>] {
  const limit = opts?.limit ?? DEFAULT_LIMIT;
  const coalesceMs = opts?.coalesceMs ?? DEFAULT_COALESCE_MS;
  const [history, setHistory] = useState<History<T>>(() => createHistory(init()));
  // Los valores de configuración se leen en el momento del cambio.
  const cfg = useRef({ limit, coalesceMs });
  cfg.current = { limit, coalesceMs };

  const setState = useCallback((next: T | ((prev: T) => T)) => {
    setHistory((h) => {
      const value = typeof next === 'function' ? (next as (prev: T) => T)(h.present) : next;
      return push(h, value, Date.now(), cfg.current.coalesceMs, cfg.current.limit);
    });
  }, []);

  const controls: UndoControls<T> = {
    undo: useCallback(() => setHistory((h) => undo(h)), []),
    redo: useCallback(() => setHistory((h) => redo(h)), []),
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    reset: useCallback((state: T) => setHistory(createHistory(state)), []),
  };

  return [history.present, setState, controls];
}
