import { describe, expect, it } from 'vitest';
import { construirPrefijo, fechaClave, formatearCodigo, normalizarApellido } from './codigo';
import { alertasNacimiento } from './alertas-nacimiento';

describe('normalizarApellido', () => {
  it('quita tildes, convierte Ñ y usa el primer apellido', () => {
    expect(normalizarApellido('Huamán')).toBe('HUAMAN');
    expect(normalizarApellido('  peña  rojas ')).toBe('PENA');
    expect(normalizarApellido("D'Ávila")).toBe('DAVILA');
    expect(normalizarApellido('')).toBe('');
    expect(normalizarApellido(null)).toBe('');
  });
});

describe('construirPrefijo', () => {
  it('madre primero y padre después', () => {
    expect(construirPrefijo('Quispe', 'Huamán')).toBe('QUISPE-HUAMAN');
  });
  it('usa marcador NR si no hay padre', () => {
    expect(construirPrefijo('Quispe', null)).toBe('QUISPE-NR');
  });
  it('usa marcador SM en la excepción sin madre', () => {
    expect(construirPrefijo('', 'Huamán')).toBe('SM-HUAMAN');
  });
});

describe('fechaClave', () => {
  it('usa la hora de Lima (UTC-5)', () => {
    // 2026-12-17 03:00 UTC = 2026-12-16 22:00 en Lima
    expect(fechaClave(new Date('2026-12-17T03:00:00Z'))).toBe('20261216');
    expect(fechaClave(new Date('2026-12-16T05:00:00Z'))).toBe('20261216');
  });
});

describe('formatearCodigo', () => {
  it('genera el formato del ejemplo', () => {
    expect(formatearCodigo('QUISPE-HUAMAN', '20261216', 1)).toBe('QUISPE-HUAMAN-20261216-0001');
    expect(formatearCodigo('QUISPE-NR', '20261216', 12345)).toBe('QUISPE-NR-20261216-12345');
  });
  it('rechaza secuencias inválidas', () => {
    expect(() => formatearCodigo('A-B', '20261216', 0)).toThrow();
    expect(() => formatearCodigo('A-B', '20261216', 1.5)).toThrow();
  });
});

describe('alertasNacimiento', () => {
  it('detecta bajo peso y prematuridad en el límite', () => {
    expect(alertasNacimiento(2499, 36).map((a) => a.tipo)).toEqual(['bajo_peso_nacer', 'prematuridad']);
    expect(alertasNacimiento(2500, 37)).toEqual([]);
    expect(alertasNacimiento(null, undefined)).toEqual([]);
  });
});
