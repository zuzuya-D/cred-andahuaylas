# FASE 1 – Auditoría del proyecto existente

Proyecto: CRED ANDAHUAYLAS – Sistema Integral de Control de Crecimiento y Desarrollo Infantil
Fecha de auditoría: 2026-12-16

## 1. Estado real de la carpeta `enfermeria2`

La carpeta está **vacía** (0 archivos, sin repositorio git).

| Punto auditado | Resultado |
|---|---|
| Framework y versiones | No existe |
| Lenguajes | No existe código |
| Estructura de carpetas | No existe |
| Componentes / módulos / rutas | No existen |
| Base de datos / Firebase | No configurado |
| Autenticación / roles | No existen |
| Formularios / pantallas | No existen |
| Funcionalidades terminadas | Ninguna |
| Funcionalidades simuladas | Ninguna |
| Errores | No aplica |
| Documentos, fotos, tarjetas CRED | Ninguno en la carpeta |
| Logotipo del hospital | **No disponible**: hay que proporcionarlo |

## 2. Entorno disponible en el equipo

| Herramienta | Versión |
|---|---|
| Node.js | 24.21.0 |
| npm | 11.19.0 |
| Firebase CLI | 15.38.1 |
| Git | 2.56.1 |
| Angular CLI global | No instalado (se usará con npx) |
| Python | No instalado (no se necesita) |

## 3. Material relacionado fuera de la carpeta (no revisado)

Se detectaron por nombre, pero no se abrieron porque están fuera de la carpeta del proyecto:

- `Desktop/enfersistem.pdf`
- `Downloads/Informe del Proyecto Integrador Enfermeria con Sistemas v8.docx`
- `Desktop/pizarra-enfermeria/` (otro proyecto web de enfermería, con su propio logo SVG)

Para que se tengan en cuenta, hay que copiarlos dentro de `enfermeria2/docs/`.
El logo de `pizarra-enfermeria` **no** se usará como logo del hospital.

## 4. Conclusión técnica

No hay avances que conservar. Se empieza desde cero con la arquitectura que pide el documento:

- **Frontend:** Angular (versión estable actual), componentes standalone, SCSS propio con la identidad institucional.
- **Backend:** Firebase: Authentication, Cloud Firestore, Cloud Functions (correlativos del código del niño, roles con custom claims, auditoría), Storage, Hosting, App Check y Emulator Suite para desarrollo.
- **Pruebas:** pruebas unitarias para cálculos clínicos y pruebas de Security Rules con el emulador.

## 5. Requisitos previos para avanzar

1. Archivo oficial del logotipo del Hospital Sub Regional de Andahuaylas (PNG o SVG en buena resolución).
2. PDFs oficiales MINSA (NTS 238, RM 682-2025, NTS 214, NTS 213 y RM 429-2024, manual de anemia, Anexo 9 de antropometría), copiados en `docs/normativa/`.
3. Fotos o escaneos de la libreta o tarjeta CRED que se usa en el hospital, en `docs/libreta/`.
4. Proyecto Firebase (uno de desarrollo y otro de producción), creado por el responsable o con su autorización.
