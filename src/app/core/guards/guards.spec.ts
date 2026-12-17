import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Rol } from '../models/models';

import { Sesion } from '../services/sesion';
import { authGuard } from './auth.guard';
import { cambiosSinGuardarGuard } from './cambios-sin-guardar.guard';
import { inicioGuard } from './inicio.guard';
import { invitadoGuard } from './invitado.guard';
import { rolGuard } from './rol.guard';

/** Sesión simulada: sin Firebase. */
function configurar(rol: Rol | null) {
  const inicio: Record<Rol, string> = { superadmin: '/panel', admin_cred: '/panel', enfermera: '/panel', familia: '/familia' };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: Sesion, useValue: { listoPromesa: Promise.resolve(), rol: signal(rol), rutaInicio: () => (rol ? inicio[rol] : '/ingresar') } },
    ],
  });
}

const ruta = (roles?: Rol[]) => ({ data: roles ? { roles } : {} }) as unknown as ActivatedRouteSnapshot;
const estado = {} as RouterStateSnapshot;
const url = (r: unknown) => TestBed.inject(Router).serializeUrl(r as UrlTree);
const ejecutar = (g: typeof authGuard, roles?: Rol[]) => TestBed.runInInjectionContext(() => g(ruta(roles), estado));

afterEach(() => TestBed.resetTestingModule());

describe('authGuard', () => {
  it('sin sesión redirige a /ingresar', async () => {
    configurar(null);
    expect(url(await ejecutar(authGuard))).toBe('/ingresar');
  });
  it('con sesión permite el acceso', async () => {
    configurar('enfermera');
    expect(await ejecutar(authGuard)).toBe(true);
  });
});

describe('rolGuard', () => {
  it('permite un rol incluido en data.roles', async () => {
    configurar('admin_cred');
    expect(await ejecutar(rolGuard, ['admin_cred'])).toBe(true);
  });
  it('la enfermera no entra a estadísticas: vuelve a su inicio', async () => {
    configurar('enfermera');
    expect(url(await ejecutar(rolGuard, ['admin_cred']))).toBe('/panel');
  });
  it('el superadmin no entra a pantallas clínicas', async () => {
    configurar('superadmin');
    expect(url(await ejecutar(rolGuard, ['admin_cred', 'enfermera']))).toBe('/panel');
  });
  it('la familia solo entra al portal familiar', async () => {
    configurar('familia');
    expect(url(await ejecutar(rolGuard, ['admin_cred', 'enfermera']))).toBe('/familia');
    expect(await ejecutar(rolGuard, ['familia'])).toBe(true);
  });
  it('sin sesión redirige a /ingresar', async () => {
    configurar(null);
    expect(url(await ejecutar(rolGuard, ['familia']))).toBe('/ingresar');
  });
});

describe('invitadoGuard e inicioGuard', () => {
  it('el ingreso solo es para usuarios sin sesión', async () => {
    configurar(null);
    expect(await ejecutar(invitadoGuard)).toBe(true);
    TestBed.resetTestingModule();
    configurar('familia');
    expect(url(await ejecutar(invitadoGuard))).toBe('/familia');
  });
  it('la raíz envía a cada rol a su inicio', async () => {
    configurar('enfermera');
    expect(url(await ejecutar(inicioGuard))).toBe('/panel');
    TestBed.resetTestingModule();
    configurar(null);
    expect(url(await ejecutar(inicioGuard))).toBe('/ingresar');
  });
});

describe('cambiosSinGuardarGuard', () => {
  const llamar = (cambios: boolean) =>
    cambiosSinGuardarGuard({ tieneCambiosSinGuardar: () => cambios }, ruta(), estado, estado);

  it('sin cambios deja salir sin preguntar', () => {
    const confirmar = vi.spyOn(globalThis, 'confirm');
    expect(llamar(false)).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
    confirmar.mockRestore();
  });
  it('con cambios pregunta y respeta la respuesta', () => {
    const confirmar = vi.spyOn(globalThis, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    expect(llamar(true)).toBe(false);
    expect(llamar(true)).toBe(true);
    expect(confirmar).toHaveBeenCalledTimes(2);
    confirmar.mockRestore();
  });
});
