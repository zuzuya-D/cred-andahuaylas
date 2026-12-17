# credenciales/

Aquí va la **clave privada de la cuenta de servicio** de Firebase, necesaria solo para
`npm run crear-superadmin` (crear el primer Superadministrador).

1. Consola Firebase → ⚙ Configuración del proyecto → **Cuentas de servicio**.
2. **Generar nueva clave privada** → se descarga un archivo `.json`.
3. Guárdelo aquí con el nombre **`service-account.json`**.

> ⚠ Este archivo da acceso TOTAL al proyecto. No lo comparta, no lo suba a GitHub
> (está excluido en `.gitignore`) y bórrelo cuando termine de crear el superadministrador.
> No confundir con la apiKey web, que va en `src/environments/firebase.config.ts`.
