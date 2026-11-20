# Panel administrativo

El panel privado vive bajo `/admin` y sus pantallas están protegidas por la autenticación existente. Los módulos consultan y modifican datos mediante el cliente API y los endpoints existentes; no usan registros simulados ni almacenamiento local como fuente de datos.

## Rutas

| Ruta | Pantalla |
|---|---|
| `/admin` | Inicio, consultas recientes y agenda |
| `/admin/inquiries` | Consultas |
| `/admin/services` | Servicios |
| `/admin/clients` | Clientes y obligaciones fiscales |
| `/admin/calendar` | Agenda, tareas y turnos |
| `/admin/deadlines` | Vencimientos de agenda |
| `/admin/work` | Trabajos y trámites |
| `/admin/vat` | Liquidación de IVA |
| `/admin/gross-income` | Ingresos Brutos |
| `/admin/payroll` | Sueldos y personal |
| `/admin/documents` | Documentación |
| `/admin/fees` | Honorarios y pagos |
| `/admin/automations` | Automatizaciones |
| `/admin/assistant` | Asistente del estudio |
| `/admin/reports` | Informes |
| `/admin/settings` | Configuración |

Las notificaciones de agenda se consultan desde el control de notificaciones del encabezado. La agenda y los vencimientos usan el mismo calendario y sus datos reales. El portal de clientes no está habilitado porque aún no existe una integración autenticada para ese público.

Las pantallas extendidas usan las operaciones existentes para trabajos, liquidaciones, personal, documentos, honorarios, automatizaciones, consultas del asistente, informes y configuración. Las reglas fiscales y laborales no se calculan automáticamente.
