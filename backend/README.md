# Backend — Yanina Spataro

API independiente para recibir consultas del sitio y preparar la gestión privada de clientes y consultas. Esta primera etapa **no conecta el formulario de React**, no despliega servicios y no contiene credenciales reales.

## Arquitectura

```text
src/
  config/        Validación de entorno y pool PostgreSQL
  controllers/   Adaptación HTTP y respuestas JSON
  middlewares/   Autenticación, límites y errores centralizados
  repositories/  Consultas SQL parametrizadas
  routes/        Rutas públicas, de autenticación y privadas
  schemas/       Validación de entradas con Zod
  services/      Lógica de negocio
  utils/         Errores, validación, paginación y migraciones
  app.ts         Configuración de Express y middleware
  server.ts      Inicio y cierre ordenado del servidor
database/
  migrations/    Cambios de esquema versionados
  seeds/         Datos iniciales opcionales e idempotentes
```

La API usa PostgreSQL mediante `pg`, Express, TypeScript estricto, Zod, Argon2id, JWT firmado con `SESSION_SECRET`, Helmet, CORS y `express-rate-limit`. No hay registro público de administradores. Las contraseñas y secretos no se envían en respuestas ni se guardan en este repositorio.

## Requisitos

- Node.js 20 o posterior.
- npm.
- PostgreSQL 13 o posterior, local o administrado.

## Instalación

Desde esta carpeta:

```bash
npm install
```

El backend tiene su propio `package.json` y `package-lock.json`; no modifica las dependencias del frontend.

## Variables de entorno

Copiá `.env.example` a `.env` y completá los valores **en tu equipo**, sin compartir ni versionar el archivo:

```dotenv
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://USUARIO:CONTRASENA@localhost:5432/NOMBRE_BASE
FRONTEND_URL=http://localhost:5173
SESSION_SECRET=REEMPLAZAR_POR_UN_SECRETO_ALEATORIO_DE_32_CARACTERES_O_MAS
TRUST_PROXY_HOPS=0
```

Generá un secreto con un administrador de contraseñas o con un generador criptográfico confiable. La configuración admite una lista de orígenes frontend separada por comas. `.env` está excluido por `backend/.gitignore`.
`TRUST_PROXY_HOPS` vale `0` por defecto. Sólo cambialo al número exacto de proxies inversos confiables delante del servidor; no confíes en cabeceras reenviadas directamente desde clientes.
`NODE_ENV` es obligatorio. Configurá explícitamente `NODE_ENV=production` en el entorno de despliegue; así las cookies administrativas se marcan `Secure`. Configurá HTTPS en el proxy perimetral y no expongas la API por HTTP.

## Base de datos y migraciones

1. Creá una base vacía y un usuario de PostgreSQL con permisos limitados a esa base. No se incluye ni inventa una URL o credencial.
2. Configurá `DATABASE_URL` en `backend/.env`.
3. Desde `backend/`, ejecutá:

   ```bash
   npm run db:migrate
   ```

El ejecutor aplica archivos SQL ordenados dentro de transacciones, registra versión y checksum en `schema_migrations`, serializa ejecuciones concurrentes con un bloqueo advisory y rechaza migraciones ya aplicadas que se hayan modificado. No borra ni reinicia datos. Para evolucionar el esquema, agregá una nueva migración numerada; no edites una migración aplicada.

Los servicios iniciales son opcionales. Después de aplicar la migración, se pueden importar de manera idempotente:

```bash
psql -d "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seeds/services.sql
```

También se pueden crear o editar desde una herramienta PostgreSQL autorizada. No hay un endpoint público para modificar el catálogo.

## Iniciar y compilar

Desde `backend/`:

```bash
npm run dev
npm run typecheck
npm run build
npm start
```

`npm start` ejecuta la compilación en `dist`; el servidor valida las variables de entorno al iniciar. El endpoint `GET /health` permite comprobar que el proceso responde. La API escucha en el puerto configurado (3000 por defecto).

## Administradores

No existe una ruta de alta pública. Para crear una cuenta desde una terminal interactiva, primero asegurate de que `DATABASE_URL` apunta a la base correcta y ejecutá las migraciones pendientes. La migración `002_admin_name.sql` agrega un nombre opcional, dejando intactos los administradores existentes.

Desde `backend/`, ejecutá:

```bash
npm run db:migrate
npm run admin:create
```

El comando solicita nombre y email y pide dos veces la contraseña sin mostrarla. La contraseña debe tener al menos 12 caracteres e incluir minúscula, mayúscula, número y símbolo; se guarda únicamente su hash Argon2id. El email se normaliza a minúsculas y la restricción única de PostgreSQL, junto con `ON CONFLICT DO NOTHING`, evita duplicados incluso ante ejecuciones concurrentes. Si la cuenta ya existe, el comando informa el conflicto sin modificarla. No se imprimen contraseñas ni hashes.

El comando usa una sentencia parametrizada y cierra el pool de PostgreSQL tanto al finalizar como si se produce un error. Requiere una terminal interactiva. No crea una ruta ni un registro público de administradores. La tabla `admin_users` identifica a las cuentas administrativas; al iniciar sesión, la aplicación asigna el rol `admin` al JWT.

Ejecutá el comando solo contra la base prevista y desde un entorno confiable. No guardes contraseñas en archivos SQL, seeds versionados ni en el código. Concedé a la cuenta de ejecución de la API sólo los permisos necesarios para sus tablas; separá las credenciales de migración/administración.

El inicio de sesión devuelve un token Bearer firmado, válido por 8 horas. El cliente del futuro panel debe almacenarlo y transmitirlo por HTTPS; esta API no crea sesiones de navegador ni cookies.

## Rutas

Todas las respuestas usan JSON. Las rutas administrativas requieren `Authorization: Bearer <token>`.

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| GET | `/health` | Público | Estado del proceso |
| POST | `/api/public/inquiries` | Público, limitado | Validar y guardar una consulta y crear/reutilizar el cliente por email |
| POST | `/api/auth/login` | Público, limitado | Iniciar sesión de administrador |
| GET | `/api/admin/clients?page=1&limit=20` | Admin | Listar clientes paginados |
| GET | `/api/admin/clients/:id` | Admin | Consultar un cliente |
| GET | `/api/admin/inquiries?page=1&limit=20&status=pending` | Admin | Listar consultas, opcionalmente filtradas por estado |
| PATCH | `/api/admin/inquiries/:id/status` | Admin | Cambiar estado (`pending`, `in_progress`, `responded`, `closed`) |
| POST | `/api/admin/inquiries/:id/notes` | Admin | Agregar una nota interna |
| GET | `/api/admin/tax-due-date-suggestions?clientId=...&obligationId=...&fiscalYear=...&fiscalMonth=...&status=pending` | Admin | Consultar sugerencias oficiales y filtrar por cliente, obligación, período o estado |
| GET | `/api/admin/tax-due-date-suggestions/:id` | Admin | Consultar una sugerencia |
| GET | `/api/admin/tax-due-date-suggestions/:id/history` | Admin | Consultar los eventos append-only de auditoría de la sugerencia |
| POST | `/api/admin/tax-due-date-suggestions/:id/confirm` | Admin | Confirmar una sugerencia y crear/completar su período fiscal de forma transaccional |
| POST | `/api/admin/tax-due-date-suggestions/:id/reject` | Admin | Rechazar una sugerencia con una nota opcional |
| GET | `/api/admin/calendar/events?from=...&to=...` | Admin | Listar eventos de agenda dentro de un rango |
| POST/PATCH/DELETE | `/api/admin/calendar/events[/:id]` | Admin | Crear, editar o eliminar turnos, tareas y vencimientos |
| GET | `/api/admin/calendar/clients` | Admin | Opciones mínimas de clientes (id y nombre) para asociar eventos |
| GET | `/api/admin/calendar/notifications` | Admin | Consultar recordatorios pendientes (sólo lectura) |
| POST | `/api/admin/calendar/notifications/refresh` | Admin | Generar recordatorios vencidos mediante una acción explícita |
| PATCH | `/api/admin/calendar/notifications/:id/read` | Admin | Marcar un recordatorio como leído |

Los vencimientos admiten opcionalmente `taxType`, `taxAgency` y `taxPeriod`; su fecha es `startsAt`. Estos campos no son necesarios para turnos ni tareas. La agenda no importa automáticamente calendarios oficiales ni calcula vencimientos tributarios. Las sugerencias ARCA se registran sólo desde el servicio interno confiable; no hay una ruta HTTP para que el navegador invente fechas oficiales ni se automatiza el acceso al portal de clave fiscal. Confirmar una sugerencia crea o completa el período fiscal y la agenda lo muestra como un elemento de sólo lectura.

El historial de `tax_obligation_period_history` registra cambios en los períodos fiscales. El historial independiente `tax_due_date_suggestion_events` registra creación, confirmación, rechazo y supersesión, con transición de estado, fecha, actor y metadatos de la operación. Las acciones de revisión desde Studio usan el administrador autenticado; las importaciones internas deben indicar el actor de sistema desde código de servidor. Ningún endpoint acepta el actor del navegador. Los eventos no permiten `UPDATE`, `DELETE` ni `TRUNCATE` ordinarios.

El endpoint público acepta `name`, `email`, `phone`, `subject`, `message` y un `serviceId` opcional (UUID de un servicio activo). No guarda claves tributarias ni documentación fiscal. Las operaciones usan consultas SQL parametrizadas. Los límites de frecuencia configurados en memoria son una protección inicial; en una instalación con varias instancias, reemplazalos por un almacén compartido como Redis.

## Pendiente antes de producción

- Configurar PostgreSQL y credenciales locales/de despliegue fuera del repositorio.
- Aplicar y verificar migraciones; aprovisionar el primer administrador de forma segura.
- Configurar HTTPS, CORS, límites compartidos y secretos en el entorno de despliegue.
- Añadir monitoreo, copias de seguridad y pruebas automatizadas.
