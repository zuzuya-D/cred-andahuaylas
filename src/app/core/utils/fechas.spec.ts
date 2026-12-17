import { describe, expect, it } from 'vitest';
import { aInputFecha, deInputFecha, edadCorregidaDias, edadExacta } from './fechas';

const lima = (s: string) => new Date(`${s}T12:00:00-05:00`);

describe('edadExacta', () => {
  it('calcula días al nacer', () => {
    const e = edadExacta(lima('2026-12-16'), lima('2026-12-16'))!;
    expect(e.diasTotales).toBe(0);
    expect(e.texto).toBe('0 días');
  });

  it('maneja fin de mes', () => {
    const e = edadExacta(lima('2026-01-31'), lima('2026-03-01'))!;
    expect(e.mesesTotales).toBe(1);
    expect(e.dias).toBe(1);
    expect(e.diasTotales).toBe(29);
  });

  it('cuenta años y meses', () => {
    const e = edadExacta(lima('2024-06-10'), lima('2026-12-16'))!;
    expect(e.anios).toBe(2);
    expect(e.meses).toBe(6);
    expect(e.dias).toBe(6);
    expect(e.texto).toBe('2 años, 6 meses, 6 días');
  });

  it('año bisiesto: 29 de febrero', () => {
    const e = edadExacta(lima('2024-02-29'), lima('2025-02-28'))!;
    expect(e.anios).toBe(0);
    expect(e.mesesTotales).toBe(11);
    expect(e.diasTotales).toBe(365);
  });

  it('usa la fecha de Lima, no UTC', () => {
    // 23:30 en Lima del 15 = 04:30 UTC del 16
    const nac = new Date('2026-12-15T23:30:00-05:00');
    expect(aInputFecha(nac)).toBe('2026-12-15');
    expect(edadExacta(nac, lima('2026-12-16'))!.diasTotales).toBe(1);
  });

  it('rechaza referencia anterior al nacimiento', () => {
    expect(edadExacta(lima('2026-12-16'), lima('2026-12-01'))).toBeNull();
  });
});

describe('edadCorregidaDias', () => {
  it('descuenta las semanas que faltaron hasta 40', () => {
    // EG 32 semanas → descuento 8 semanas = 56 días
    expect(edadCorregidaDias(lima('2026-10-01'), lima('2026-12-16'), 32)).toBe(76 - 56);
  });
  it('no aplica a nacidos a término', () => {
    expect(edadCorregidaDias(lima('2026-10-01'), lima('2026-12-16'), 38)).toBeNull();
  });
});

describe('deInputFecha', () => {
  it('ida y vuelta sin perder el día', () => {
    expect(aInputFecha(deInputFecha('2026-12-16')!)).toBe('2026-12-16');
    expect(deInputFecha('16/12/2026')).toBeNull();
  });
});
