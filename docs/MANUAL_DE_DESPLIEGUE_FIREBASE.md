# Manual de despliegue en Firebase

> No publique el sistema con datos reales hasta completar la validación de Enfermería, la revisión legal y las medidas pendientes de SEGURIDAD_Y_PRIVACIDAD.md. **No compre ni registre dominios sin autorización expresa.**

## 1. Crear los proyectos (responsable autorizado)

Cree dos proyectos en https://console.firebase.google.com:

- `credandahuaylas-dev` (pruebas)
- `credandahuaylas` (producción). El ID determina la dirección `credandahuaylas.web.app`, si está disponible.

En cada uno:

1. Plan **Spark (gratuito)**: suficiente. No se usan Cloud Functions ni Storage.
2. **Authentication** → habilite Correo/Contraseña.
3. **Firestore** → modo producción, ubicación `southamerica-east1` (São Paulo). La ubicación no se puede cambiar después.
4. **Storage** → misma región.
5. **App Check** → registre la app web con reCAPTCHA Enterprise.

## 2. Configurar la aplicación

1. Consola → Configuración del proyecto → Tus apps → Web: copie la configuración en **`src/environments/firebase.config.ts`** (es el único archivo con claves).
2. En el mismo archivo, escriba la clave de reCAPTCHA en `appCheckSiteKey`.
3. Copie `functions/.env.example` como `functions/.env.<ID-del-proyecto>` y ponga `EXIGIR_APP_CHECK=true`.
4. En `.firebaserc`, reemplace `SU-PROYECTO` por el ID real (alias `prod`).

## 3. Publicar

```bash
firebase login
npm run build          # o todo junto: npm run desplegar
firebase deploy --project prod --only firestore:rules,firestore:indexes
firebase deploy --project prod --only hosting
```

## 4. Crear el primer Superadministrador

El primer superadministrador no puede crearse desde la aplicación. Con una cuenta de servicio autorizada, ejecute un script con el Admin SDK que llame a `auth.createUser(...)` y a `setCustomUserClaims(uid, { rol: 'superadmin' })`, y que cree `usuarios/{uid}`. Desde ese usuario se crean el establecimiento y el Administrador CRED. Guarde la clave de servicio fuera del repositorio y bórrela al terminar.

## 5. Dominio

- Inmediato y gratuito: `https://<id-proyecto>.web.app`, con HTTPS automático.
- Dominio propio (`credandahuaylas.pe`, o `.gob.pe` con autorización institucional): Hosting → Agregar dominio personalizado → cree los registros DNS (TXT de verificación y A) que indique la consola. El certificado HTTPS se emite solo.

## 6. Respaldos y monitoreo

- Export diario programado de Firestore: `gcloud firestore export gs://<bucket-respaldos>`, con Cloud Scheduler y retención de 30 días.
- Pruebe la restauración (`gcloud firestore import`) en el proyecto de desarrollo.
- Revise Cloud Logging y las alertas de error de Functions, y el uso y la facturación cada mes.

## 7. Mantenimiento

| Tarea | Frecuencia |
|---|---|
| Revisar usuarios activos y desactivar al personal que dejó el servicio | Mensual |
| Revisar la auditoría | Mensual |
| Actualizar dependencias (`npm outdated`) y redesplegar | Trimestral |
| Probar la restauración de un respaldo | Semestral |
