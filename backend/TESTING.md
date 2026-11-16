# Backend testing

Las suites unitarias y HTTP utilizan Vitest. Las pruebas HTTP emplean mocks de los repositorios y no requieren PostgreSQL. Las pruebas de persistencia usan un pool exclusivo y sólo pueden apuntar a la base `yanina_spataro_test`.

## Requisitos para pruebas PostgreSQL

Antes de ejecutar cualquier comando PostgreSQL:

1. Creá manualmente una base vacía llamada `yanina_spataro_test`. La aplicación y los scripts de testing no crean bases.
2. Configurá `TEST_DATABASE_URL` en el entorno del proceso de forma segura, usando una cuenta PostgreSQL limitada a esa base. No guardes el valor en el repositorio, scripts, logs ni historial de comandos.
3. La URL debe usar el protocolo `postgres:` o `postgresql:`, incluir explícitamente host, puerto, usuario y contraseña, y el nombre de base, una vez decodificado, debe ser exactamente `yanina_spataro_test`. No se permiten parámetros de query `host`, `port`, `user`, `password` ni `db`, para evitar que oculten o sustituyan partes del destino.

El migrador y los tests PostgreSQL no leen `.env` ni consultan `DATABASE_URL`. Si falta `TEST_DATABASE_URL`, la suite falla antes de crear el pool. Si el protocolo, las partes explícitas de conexión, los parámetros o el nombre no son válidos, se rechaza la URL antes de conectar. Al abrir conexión, se comprueba además `current_database()` antes de migrar o limpiar. El pool de la aplicación se deshabilita en `NODE_ENV=test`, como defensa adicional ante imports accidentales.

El usuario de testing necesita conectarse a la base vacía y tener permisos de creación/alteración de tablas, tipos, funciones, índices y triggers para aplicar las migraciones. Para ejecutar la suite también necesita permisos de `SELECT`, `INSERT`, `UPDATE` y `DELETE` sobre las tablas de la aplicación. No se requieren permisos para crear ni eliminar bases.

La suite PostgreSQL es serial y cierra su pool al terminar. Antes de cada caso elimina, dentro de una transacción y sólo tras verificar la base, las filas de `inquiry_notes`, `inquiries`, `clients`, `services` y `admin_users`, en ese orden para respetar las claves foráneas. Conserva `schema_migrations`. Usá exclusivamente una base de testing descartable: estas limpiezas eliminan los datos de esas tablas dentro de la base autorizada.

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

Para la futura etapa de integración real, configurá `TEST_DATABASE_URL` de forma segura en la sesión/entorno y ejecutá, en este orden:

```powershell
npm run db:test:migrate
npm run test:integration:db
```

No ejecutes estos dos comandos contra una base que contenga información de desarrollo o producción. La infraestructura valida el nombre de la base, pero no puede deducir si el servidor especificado por una URL suministrada por el operador es de desarrollo o testing; configurá `TEST_DATABASE_URL` sólo con el servidor exclusivo de pruebas. Nunca reutilices la URL de otro entorno.

## Cobertura de integración PostgreSQL preparada

- Formulario público: persistencia de consulta y cliente, reutilización de cliente por email, validación, rechazo de servicios inactivos y rollback si falla la inserción de la consulta.
- Administración de consultas: listado, filtro por estado, paginación, cambio de estado y creación/persistencia de notas.
- Servicios: creación, listado, edición, activación/desactivación, rechazo de nombres duplicados y manejo de IDs inexistentes.
- Autorización: token administrativo sintético para rutas protegidas y rechazo de acceso sin autenticación.

Los tests usan datos sintéticos `example.test`, una cuenta administrativa ficticia y un secreto exclusivo de test. No prueban el login contra un hash real ni crean administradores con credenciales personales.
