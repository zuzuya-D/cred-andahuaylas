/** Escala "agradable" para el eje Y (0, 2, 4…; 0, 5, 10…). */
export function ticksAgradables(min: number, max: number, n = 5, enteros = false): number[] {
  if (max === min) { max = min + 1; }
  const paso0 = enteros ? Math.max(1, (max - min) / n) : (max - min) / n;
  const mag = Math.pow(10, Math.floor(Math.log10(paso0)));
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => p >= paso0) ?? 10 * mag;
  const ini = Math.floor(min / paso) * paso;
  const fin = Math.ceil(max / paso) * paso;
  const t: number[] = [];
  for (let v = ini; v <= fin + paso / 2; v += paso) t.push(Math.round(v * 1000) / 1000);
  return t;
}

/** Formato numérico peruano para ejes y tooltips. */
export const fmt = (v: number) => v.toLocaleString('es-PE', { maximumFractionDigits: 2 });
