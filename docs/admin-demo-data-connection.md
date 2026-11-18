# Panel administrativo DEMO: futura conexión de datos

La ruta `/admin/demo` es exclusivamente una experiencia de presentación local. Los registros son sintéticos, se guardan en `localStorage` con la clave `yanina-spataro-admin-demo-v1` y no se envían a ningún servicio. El panel de administración real conserva su autenticación y sus rutas separadas.

## Recursos que deberán definirse al integrar PostgreSQL

La siguiente lista es una propuesta de recursos de dominio, no un esquema SQL existente ni una instrucción para reutilizar las migraciones de agenda:

| Pantalla | Recurso futuro sugerido | Datos principales |
|---|---|---|
| Clientes y ficha integral | Clientes, perfiles fiscales, actividades y notas | Identificación, CUIT/DNI, contacto, domicilio, categoría, condición IVA, régimen, organismos e impuestos administrados |
| Agenda | Eventos, clientes relacionados y recordatorios | Tipo, inicio/fin, día completo, estado, cliente y recordatorio |
| Trabajos y trámites | Trabajos, pasos, plantillas e historial | Cliente, categoría, responsable, prioridad, fechas, estado, autorización, checklist y observaciones |
| Vencimientos | Obligaciones tributarias y estados | Cliente, impuesto, período, organismo, fecha, responsable, presentación, pago y observaciones |
| IVA | Períodos y comprobantes | Compras/ventas, comprobante, importes declarados, retenciones/percepciones y estado |
| Ingresos Brutos | Períodos, anticipos y jurisdicciones | Cliente, jurisdicción, régimen, período, retenciones/percepciones, vencimiento y estado |
| Sueldos y personal | Empleadores, legajos, novedades y recibos | Datos laborales mínimos, categoría, puesto, novedades, período y estados |
| Documentación | Metadatos, solicitudes y versiones | Cliente, clasificación, año/período, fecha, etiquetas, estado y referencia segura al archivo |
| Honorarios y pagos | Cargos, pagos y asignaciones | Cliente, concepto, período, importe, saldo, fecha, pago parcial/total y comprobante |
| Servicios | Catálogo de servicios | Nombre, descripción, visibilidad y parámetros aprobados |
| Automatizaciones | Reglas y ejecuciones | Regla, categoría, frecuencia, activación e historial de ejecución |
| Notificaciones y actividad | Notificaciones y auditoría | Categoría, importancia, lectura, actor, recurso y fecha |
| Informes | Consultas/vistas de reporte | Período, filtros y datos agregados autorizados |
| Configuración | Preferencias, roles y permisos | Parámetros del estudio, permisos y auditoría; nunca almacenar contraseñas en preferencias |
| Portal y asistente | Vistas autorizadas sobre recursos existentes | Sólo datos propios del cliente y respuestas basadas en fuentes autorizadas |

## Operaciones de demostración y equivalentes futuros

- Altas, ediciones, eliminación y cambios de estado en la demo son escrituras locales. En la aplicación conectada se reemplazarán por endpoints autenticados con validación de servidor, autorización por recurso y transacciones donde corresponda.
- Los botones de cobro, solicitud de documentación, aviso, exportación y automatización son simulaciones. Antes de habilitarlos se definirán permisos, auditoría, idempotencia y confirmaciones; no deben disparar integraciones externas implícitamente.
- El asistente local sólo calcula respuestas simples leyendo los mocks. Una futura versión deberá usar un servicio autorizado, limitar contexto por usuario y no exponer datos de otros clientes.
- Los gráficos son ilustrativos. Las cifras reales deberán venir de consultas agregadas del backend; las reglas fiscales y laborales requieren validación profesional y no están implementadas aquí.
- La vista previa del portal no ofrece autenticación. La versión real necesitará identidad de cliente, control de acceso por cliente, expiración de sesión y trazabilidad.
- No se almacenan archivos en esta demo. Un centro documental real requerirá almacenamiento privado, controles de acceso, límites de tamaño/tipo, análisis de contenido y URLs temporales; los documentos no deben guardarse en `localStorage`.

## Requisitos para la integración posterior

1. Acordar el modelo relacional y crear migraciones nuevas y revisadas; no inferir que los mocks representan tablas ya existentes.
2. Definir contratos API tipados para paginación, filtros, errores y estados, y validarlos también en el backend.
3. Reemplazar `adminDemoData.ts` y `localStorage` sólo en las rutas reales, manteniendo el entorno DEMO aislado.
4. Proteger todas las rutas administrativas con autenticación, autorización, CSRF/validación de origen y auditoría existentes.
5. Añadir pruebas de aislamiento entre clientes, transacciones, duplicados, privacidad y permisos antes de habilitar datos reales.
6. Diseñar políticas de retención, backups, exportaciones y tratamiento de información personal con autorización de la profesional.

Ninguna tabla, API, conexión PostgreSQL ni operación productiva se crea o ejecuta al mostrar esta experiencia DEMO.
