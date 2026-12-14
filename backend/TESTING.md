# Backend testing

Las suites unitarias y HTTP utilizan Vitest. Las pruebas HTTP emplean mocks de los repositorios y no requieren PostgreSQL. Las pruebas de persistencia usan un pool exclusivo y sólo pueden apuntar a la base `yanina_spataro_test`.

## Requisitos para pruebas PostgreSQL

Antes de ejecutar cualquier comando PostgreSQL:

1. Creá manualmente una base vacía llamada `yanina_spataro_test`. La aplicación y los scripts de testing no crean bases.
2. Configurá `TEST_DATABASE_URL` usando una cuenta PostgreSQL limitada a esa base. Podés definirla en el entorno del proceso o en `backend/.env.test`, que está excluido de Git. Para el archivo local, agregá una línea como `TEST_DATABASE_URL=postgresql://USUARIO:CONTRASENA@localhost:5432/yanina_spataro_test` y reemplazá los valores de ejemplo por los de tu servidor de testing. No guardes credenciales reales en el repositorio, scripts ni logs.
3. La URL debe usar el protocolo `postgres:` o `postgresql:`, incluir explícitamente host, puerto, usuario y contraseña, y el nombre de base, una vez decodificado, debe ser exactamente `yanina_spataro_test`. No se permiten parámetros de query `host`, `port`, `user`, `password` ni `db`, para evitar que oculten o sustituyan partes del destino.

El migrador y los tests PostgreSQL leen opcionalmente `backend/.env.test` mediante `dotenv`; las variables ya definidas en el entorno del proceso tienen prioridad. No leen `.env` ni consultan `DATABASE_URL`. Si falta `TEST_DATABASE_URL`, la suite falla antes de crear el pool. Si el protocolo, las partes explícitas de conexión, los parámetros o el nombre no son válidos, se rechaza la URL antes de conectar. Al abrir conexión, se comprueba además `current_database()` antes de migrar o limpiar. El pool de la aplicación se deshabilita en `NODE_ENV=test`, como defensa adicional ante imports accidentales.

El usuario de testing necesita conectarse a la base vacía y tener permisos de creación/alteración de tablas, tipos, funciones, índices y triggers para aplicar las migraciones. Para ejecutar la suite también necesita permisos de `SELECT`, `INSERT`, `UPDATE` y `DELETE` sobre las tablas de la aplicación. No se requieren permisos para crear ni eliminar bases.

La suite PostgreSQL es serial y cierra su pool al terminar. `tests/integration/db/setup.ts` llama `clearTestData()` antes de cada caso; esta rutina elimina datos de las tablas de testing dentro de una transacción, tras verificar `current_database()`. También deshabilita temporalmente los triggers de usuario del historial ARCA sólo para borrar eventos de la base descartable y los vuelve a habilitar en la misma transacción; las operaciones normales no pueden actualizar, borrar ni truncar esos eventos. La rutina elimina además clientes, obligaciones, períodos, consultas, servicios y el administrador sintético. Conserva `schema_migrations`. No ejecutes la suite hasta verificar que `TEST_DATABASE_URL` apunta exclusivamente a una base descartable llamada `yanina_spataro_test`; la protección verifica el nombre, no puede probar qué servidor es.

## Comandos

Ejecutá desde `backend/`:

| Comando | Función |
|---|---|
| `npm run typecheck` | Verifica los tipos de la aplicación backend. |
| `npm run typecheck:tests` | Verifica los tipos de la aplicación, configuración y tests. No ejecuta tests ni conecta a PostgreSQL. |
| `npm run build` | Compila el backend a `dist/`. No inicia el servidor ni conecta a PostgreSQL. |
| `npm run test:unit` | Ejecuta los tests unitarios. |
| `npm run test:integration` | Ejecuta los tests HTTP con Supertest y mocks; no inicia `server.ts` ni requiere PostgreSQL. |
| `npm test` | Ejecuta las suites unitarias y HTTP con mocks. La configuración excluye expresamente `tests/integration/db/`. |
| `npm run test:coverage` | Genera cobertura de las suites unitarias y HTTP con mocks; no incluye ni ejecuta los tests PostgreSQL. |
| `npm run db:test:migrate` | Aplica, de forma explícita, las migraciones versionadas a `yanina_spataro_test`; requiere `TEST_DATABASE_URL`. No se ejecuta al iniciar la app. |
| `npm run test:integration:db` | Ejecuta serialmente los tests de persistencia; requiere `TEST_DATABASE_URL` y un esquema previamente migrado. |

Para la futura etapa de integración real, configurá `TEST_DATABASE_URL` en `backend/.env.test` o en la sesión/entorno y ejecutá, en este orden:

```powershell
npm run db:test:migrate
npm run test:integration:db
```

No ejecutes estos dos comandos contra una base que contenga información de desarrollo o producción. La infraestructura valida el nombre de la base, pero no puede deducir si el servidor especificado por una URL suministrada por el operador es de desarrollo o testing; configurá `TEST_DATABASE_URL` sólo con el servidor exclusivo de pruebas. Nunca reutilices la URL de otro entorno.

## Cobertura de integración PostgreSQL preparada

- Formulario público: persistencia de consulta y cliente, reutilización de cliente por email, validación, rechazo de servicios inactivos y rollback si falla la inserción de la consulta.
- Administración de consultas: listado, filtro por estado, paginación, cambio de estado y creación/persistencia de notas.
- Servicios: creación, listado, edición, activación/desactivación, rechazo de nombres duplicados y manejo de IDs inexistentes.
- Sugerencias de vencimientos ARCA: deduplicación, supersesión de correcciones, confirmación transaccional, protección de fechas manuales, rechazo e historial del período.
- Auditoría ARCA: eventos append-only de creación, supersesión, confirmación y rechazo; actor, transición y metadatos; aislamiento y concurrencia contra PostgreSQL.
- Autorización: token administrativo sintético para rutas protegidas y rechazo de acceso sin autenticación.

`tax_obligation_period_history` y `tax_due_date_suggestion_events` son historiales independientes: el primero describe cambios del período; el segundo, transiciones de la sugerencia. Para la auditoría ARCA, la sesión administrativa determina el actor `admin`; las importaciones internas deben pasar explícitamente `{ type: 'system' }`. El actor no se toma del body HTTP.

Los tests usan datos sintéticos `example.test`, una cuenta administrativa ficticia y un secreto exclusivo de test. No prueban el login contra un hash real ni crean administradores con credenciales personales.
