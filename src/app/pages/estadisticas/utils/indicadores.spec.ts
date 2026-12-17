import { describe, expect, it } from 'vitest';
import { aCsv, contarPor, enRango, grupoEdad, proporcion, rangoPeriodo } from './indicadores';

describe('proporcion', () => {
  it('calcula el porcentaje con un decimal', () => {
    const i = proporcion('Bajo peso', 3, 40, 'n/N×100', 'registro');
    expect(i.porcentaje).toBe(7.5);
    expect(i.numerador).toBe(3);
    expect(i.denominador).toBe(40);
  });
  it('no divide entre cero', () => {
    expect(proporcion('x', 0, 0, '', '').porcentaje).toBeNull();
  });
});

describe('rangoPeriodo', () => {
  it('año completo en hora de Lima', () => {
    const r = rangoPeriodo(2026, 'anio');
    expect(r.ini.toISOString()).toBe('2026-01-01T05:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2027-01-01T05:00:00.000Z');
  });
  it('trimestre 4 termina el 1 de enero siguiente', () => {
    const r = rangoPeriodo(2026, 'T4');
    expect(r.ini.toISOString()).toBe('2026-10-01T05:00:00.000Z');
    expect(r.fin.toISOString()).toBe('2027-01-01T05:00:00.000Z');
  });
  it('mes de diciembre', () => {
    const r = rangoPeriodo(2026, '12');
    expect(enRango(new Date('2026-12-31T23:59:00-05:00'), r)).toBe(true);
    expect(enRango(new Date('2027-01-01T00:00:00-05:00'), r)).toBe(false);
  });
  it('rechaza periodos inválidos', () => {
    expect(() => rangoPeriodo(2026, '13')).toThrow();
  });
});

describe('contarPor', () => {
  it('respeta el orden dado e incluye ceros', () => {
    expect(contarPor(['a', 'a', 'c'], (x) => x, ['a', 'b', 'c'])).toEqual([
      { etiqueta: 'a', valor: 2 }, { etiqueta: 'b', valor: 0 }, { etiqueta: 'c', valor: 1 },
    ]);
  });
  it('agrupa los vacíos como "Sin dato"', () => {
    expect(contarPor([{ c: '' }, { c: 'X' }], (x) => x.c)).toEqual([
      { etiqueta: 'Sin dato', valor: 1 }, { etiqueta: 'X', valor: 1 },
    ]);
  });
});

describe('grupoEdad', () => {
  it('asigna los límites correctamente', () => {
    expect(grupoEdad(5)).toBe('0–5 meses');
    expect(grupoEdad(6)).toBe('6–11 meses');
    expect(grupoEdad(23)).toBe('12–23 meses');
    expect(grupoEdad(60)).toBe('60 meses o más');
    expect(grupoEdad(null)).toBe('Sin dato');
  });
});

describe('aCsv', () => {
  it('escapa separadores y comillas, con BOM', () => {
    const csv = aCsv([['a;b', 'dijo "hola"', 3]]);
    expect(csv).toBe('﻿"a;b";"dijo ""hola""";3');
  });
});
