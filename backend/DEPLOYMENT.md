# Preparación de despliegue de revisión

Este documento describe la configuración prevista para una revisión temporal. No despliega servicios ni ejecuta migraciones. Usá una base PostgreSQL nueva y exclusiva para esta revisión; no reutilices las bases de desarrollo, testing ni producción.

## Vercel — frontend

- **Root Directory:** raíz del repositorio.
- **Build Command:** `npm run build`.
- **Output Directory:** `dist`.
- El proxy de `vite.config.ts` hacia `localhost:3000` es sólo para desarrollo; no enruta las solicitudes en producción.
- El sitio usa React Router con rutas como `/admin/login` y `/admin/inquiries`. La configuración de Vercel deberá enrutar esas rutas al `index.html` para que funcione el fallback SPA.
- También deberá incluir un rewrite de `/api/:path*` hacia el backend Render y dar prioridad a ese rewrite antes del fallback SPA.

**Dato pendiente para crear `vercel.json`:** la URL HTTPS definitiva del servicio web de Render. No se incluye un destino ficticio. Una vez conocida, confirmá también la URL estable del frontend que usarás para la revisión.

La estrategia propuesta es que el navegador solicite `/api` bajo el mismo origen de Vercel y Vercel reenvíe la solicitud al backend. Así el navegador mantiene un único origen y la cookie `SameSite=Lax` puede mantenerse. No cambiar `SameSite` a `None`. La URL destino del rewrite debe conservar la ruta `/api` y el resto de la ruta solicitada.

## Render — backend

- **Root Directory:** `backend`.
- **Build Command:** `npm ci && npm run build`.
- **Start Command:** `npm start`.
- **Health Check Path:** `/health`.
- El servidor Express escucha en `0.0.0.0` en el puerto indicado por `PORT`.
- No configures migraciones como pre-deploy o start command: se ejecutan manualmente y por separado.

### Variables de entorno

Configurá estas variables en el servicio Render; no agregues valores o secretos al repositorio:

| Variable | Finalidad |
|---|---|
| `NODE_ENV` | Seleccionar explícitamente el modo de producción; activa el atributo `Secure` de la cookie. |
| `PORT` | Puerto de escucha asignado por la plataforma. Render normalmente lo proporciona al proceso. |
| `DATABASE_URL` | Conexión del backend a la base PostgreSQL exclusiva de revisión. |
| `SESSION_SECRET` | Secreto aleatorio de al menos 32 caracteres usado para firmar sesiones. |
| `FRONTEND_URL` | Origen HTTPS exacto de Vercel permitido por CORS y validación de Origin. Se pueden indicar varios orígenes separados por comas, sólo si son conocidos y necesarios. |
| `TRUST_PROXY_HOPS` | Número de proxies inversos confiables delante de Express. Configuralo de acuerdo con la topología de Render verificada; no confíes en valores reenviados por clientes. |

No uses comodines para permitir cualquier Origin. Para la revisión, permite sólo el origen estable de Vercel elegido. Si se usan URLs de preview, agregá únicamente las URLs concretas que deban tener acceso y retíralas al terminar la revisión.

### Cookies, autenticación y proxy

El backend conserva la cookie HttpOnly, `SameSite=Lax`, `Path=/api` y `Secure` en producción. Las mutaciones administrativas siguen requiriendo un Origin confiable y la cabecera anti-CSRF. No desactives estas comprobaciones.

Con el rewrite de Vercel, el navegador debe comunicarse con el origen Vercel y no llamar directamente al dominio `onrender.com`; el backend seguirá validando el Origin real reenviado y `FRONTEND_URL` deberá incluir el origen Vercel exacto. No habilites acceso administrativo público sin autenticación.

## PostgreSQL de revisión y migraciones

1. En el proveedor elegido, creá manualmente un servicio/base PostgreSQL 18 nueva, exclusiva para la revisión. No copies datos de otras bases.
2. Creá o asigná un usuario limitado a esa base y guardá de forma segura su cadena de conexión. No la imprimas, no la pegues en archivos ni la reutilices en otros entornos.
3. Configurá esa conexión como `DATABASE_URL` del servicio backend de Render.
4. Antes de migrar, confirma en el panel del proveedor que la conexión corresponde al recurso exclusivo de revisión. El migrador normal no comprueba el nombre de la base ni impide por sí mismo apuntar a otro entorno.
5. Ejecutá manualmente `npm run db:migrate` desde el directorio `backend`, en una sesión segura donde `DATABASE_URL` esté configurada para esa base únicamente. El comando aplica las migraciones versionadas, registra sus checksums y no debe agregarse al arranque ni a cada despliegue.
6. Verificá en el panel de PostgreSQL que el esquema se creó en el recurso de revisión y que el servicio backend usa esa misma conexión.

Si ejecutás el migrador desde Render, comprobá que el shell esté situado en `backend` y que estén disponibles las dependencias de desarrollo requeridas por `tsx`. No ejecutes el comando hasta verificar explícitamente el destino. No ejecutes `db:migrate` con variables heredadas de desarrollo o producción.

La agenda administrativa requiere las migraciones versionadas de calendario y vencimientos en orden. La migración `004_calendar_tax_details.sql` agrega los datos opcionales de impuesto, organismo y período; aplicá las migraciones pendientes manualmente sólo a la base exclusiva de revisión antes de desplegar código que use esos campos. No ejecutes el migrador desde este entorno de desarrollo contra una base de producción.

## Estado pendiente antes de publicar

- Obtener la URL HTTPS definitiva de Render para terminar el rewrite de `/api`.
- Confirmar la URL estable de Vercel que se usará y configurar el fallback SPA junto con el rewrite de API.
- Crear la base exclusiva de revisión y comprobar el destino antes de cargar su conexión en Render.
- Configurar las variables de entorno en los paneles de Vercel/Render y aplicar las migraciones manualmente sólo a la base de revisión.
- Verificar en los dominios reales que health check, CORS, cookies, CSRF y acceso administrativo funcionen antes de compartir el sitio.
