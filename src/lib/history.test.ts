import { describe, expect, it } from 'vitest';
import { createHistory, push, redo, undo } from './history';

describe('deshacer y rehacer', () => {
  it('deshace y rehace de a un paso', () => {
    let h = createHistory(1);
    h = push(h, 2, 1000);
    h = push(h, 3, 3000);
    expect(h.present).toBe(3);
    h = undo(h);
    expect(h.present).toBe(2);
    h = undo(h);
    expect(h.present).toBe(1);
    // No hay más pasos atrás.
    expect(undo(h)).toBe(h);
    h = redo(h);
    expect(h.present).toBe(2);
    h = redo(h);
    expect(h.present).toBe(3);
    expect(redo(h)).toBe(h);
  });

  it('junta los cambios seguidos en un solo paso', () => {
    let h = createHistory('');
    // Escribir "450" tecla por tecla.
    h = push(h, '4', 1000, 600);
    h = push(h, '45', 1200, 600);
    h = push(h, '450', 1500, 600);
    expect(h.past).toEqual(['']);
    expect(undo(h).present).toBe('');
    // Un cambio más tarde es otro paso.
    h = push(h, '4500', 3000, 600);
    expect(h.past).toEqual(['', '450']);
  });

  it('un cambio nuevo borra lo que se podía rehacer', () => {
    let h = createHistory(1);
    h = push(h, 2, 1000);
    h = undo(h);
    expect(h.future).toEqual([2]);
    h = push(h, 5, 1100);
    expect(h.future).toEqual([]);
    expect(h.past).toEqual([1]);
  });

  it('después de deshacer, el próximo cambio no se junta con el anterior', () => {
    let h = createHistory(1);
    h = push(h, 2, 1000);
    h = undo(h);
    h = push(h, 3, 1100);
    h = push(h, 4, 5000);
    expect(h.past).toEqual([1, 3]);
  });

  it('guarda como mucho `limit` pasos', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 10; i++) h = push(h, i, i * 1000, 600, 4);
    expect(h.past).toEqual([6, 7, 8, 9]);
    expect(h.present).toBe(10);
  });

  it('ignora un cambio que deja el mismo estado', () => {
    const state = { a: 1 };
    const h = createHistory(state);
    expect(push(h, state, 1000)).toBe(h);
  });
});
