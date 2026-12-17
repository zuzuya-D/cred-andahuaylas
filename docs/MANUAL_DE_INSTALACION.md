# Manual de instalación (entorno de desarrollo)

## Requisitos

- Node.js 22 o superior (probado con 24.21)
- Java 21 o superior (para el emulador de Firestore)
- Firebase CLI: `npm install -g firebase-tools`

## Pasos

```bash
cd enfermeria2
npm run instalar   # dependencias de la app (raíz) y de functions/
```

Abra tres terminales:

| Terminal | Comando | Resultado |
|---|---|---|
| 1 | `npm run emuladores` | Auth y Firestore locales. Panel en http://127.0.0.1:4000 |
| 2 | `npm run seed` | Establecimiento, 4 usuarios de prueba y 5 niños **ficticios** |
| 3 | `npm run app` | Aplicación en http://localhost:4200 |

Contraseña de los usuarios de prueba: `CredDemo2026!` (ver README).

Los datos del emulador se pierden al cerrarlo. Vuelva a ejecutar `npm run seed` cada vez.

## Pruebas

```bash
npm test                               # funciones + frontend (edad, fechas, indicadores)
npm --prefix functions run test:reglas # Security Rules (requiere emuladores activos)
```

## Problemas frecuentes

| Problema | Solución |
|---|---|
| «No hay conexión con el servidor» | Verifique que los emuladores estén activos (terminal 1). |
| «Su cuenta no tiene un rol asignado» | Cree el usuario desde la pantalla Usuarios o con `npm run seed`. |
| La página queda en blanco | Revise la consola del navegador y que el puerto 4200 esté libre. |
