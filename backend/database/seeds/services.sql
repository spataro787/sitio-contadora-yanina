INSERT INTO services (name, description) VALUES
  ('Monotributo', 'Inscripción, seguimiento y acompañamiento para mantener la situación fiscal al día.'),
  ('Inscripciones y modificaciones fiscales', 'Altas, bajas y actualización de datos y actividades fiscales.'),
  ('Recategorizaciones', 'Revisión de parámetros y asistencia en cada período de recategorización.'),
  ('Liquidación de IVA', 'Preparación y presentación de declaraciones juradas de IVA.'),
  ('Ingresos Brutos', 'Orientación y liquidación según actividad y jurisdicción.'),
  ('Impuesto a las Ganancias', 'Análisis y preparación de declaraciones de personas y negocios.'),
  ('Liquidación de sueldos', 'Gestión de liquidaciones y obligaciones laborales periódicas.'),
  ('Asesoramiento a emprendedores', 'Acompañamiento para ordenar números y dar los primeros pasos formales.'),
  ('Asesoramiento a empresas y comercios', 'Asesoramiento contable e impositivo adaptado a la dinámica de cada negocio.'),
  ('Gestión y planificación impositiva', 'Organización y análisis para anticipar obligaciones y tomar decisiones.')
ON CONFLICT DO NOTHING;
