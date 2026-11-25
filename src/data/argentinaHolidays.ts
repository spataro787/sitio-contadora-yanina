
export type HolidayScope = 'national' | 'cordoba' | 'cordoba-city'

export type HolidayKind = 'holiday' | 'non-working'

export type ArgentinaHoliday = {
  id: string
  date: string
  name: string
  kind: HolidayKind
  scope: HolidayScope
  description: string
}

export const argentinaHolidays: ArgentinaHoliday[] = [
  // 2026 — fechas pendientes desde el 25 de noviembre
  {
    id: 'ar-2026-tourism-december',
    date: '2026-12-07',
    name: 'Día no laborable turístico',
    kind: 'non-working',
    scope: 'national',
    description: 'Día no laborable con fines turísticos.',
  },
  {
    id: 'ar-2026-christmas',
    date: '2026-12-25',
    name: 'Navidad',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },

  // 2027 — feriados y días no laborables
  {
    id: 'ar-2027-new-year',
    date: '2027-01-01',
    name: 'Año Nuevo',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-carnival-monday',
    date: '2027-02-08',
    name: 'Carnaval',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional.',
  },
  {
    id: 'ar-2027-carnival-tuesday',
    date: '2027-02-09',
    name: 'Carnaval',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional.',
  },
  {
    id: 'ar-2027-memory',
    date: '2027-03-24',
    name: 'Día Nacional de la Memoria por la Verdad y la Justicia',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-holy-thursday',
    date: '2027-03-25',
    name: 'Jueves Santo',
    kind: 'non-working',
    scope: 'national',
    description: 'Día no laborable; su aplicación depende del empleador.',
  },
  {
    id: 'ar-2027-good-friday',
    date: '2027-03-26',
    name: 'Viernes Santo',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional.',
  },
  {
    id: 'ar-2027-malvinas',
    date: '2027-04-02',
    name: 'Día del Veterano y de los Caídos en la Guerra de Malvinas',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-labour',
    date: '2027-05-01',
    name: 'Día del Trabajador',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-may-revolution',
    date: '2027-05-25',
    name: 'Día de la Revolución de Mayo',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-belgrano',
    date: '2027-06-20',
    name: 'Paso a la Inmortalidad del General Manuel Belgrano',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional.',
  },
  {
    id: 'ar-2027-güemes',
    date: '2027-06-17',
    name: 'Paso a la Inmortalidad del General Martín Miguel de Güemes',
    kind: 'holiday',
    scope: 'national',
    description: 'Fecha original del feriado trasladable; confirmar fecha efectiva.',
  },
  {
    id: 'ar-2027-independence',
    date: '2027-07-09',
    name: 'Día de la Independencia',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-san-martin',
    date: '2027-08-17',
    name: 'Paso a la Inmortalidad del General José de San Martín',
    kind: 'holiday',
    scope: 'national',
    description: 'Fecha original del feriado trasladable; confirmar fecha efectiva.',
  },
  {
    id: 'ar-2027-diversity',
    date: '2027-10-12',
    name: 'Día del Respeto a la Diversidad Cultural',
    kind: 'holiday',
    scope: 'national',
    description: 'Fecha original del feriado trasladable; confirmar fecha efectiva.',
  },
  {
    id: 'ar-2027-sovereignty',
    date: '2027-11-20',
    name: 'Día de la Soberanía Nacional',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional.',
  },
  {
    id: 'ar-2027-immaculate',
    date: '2027-12-08',
    name: 'Inmaculada Concepción de María',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
  {
    id: 'ar-2027-christmas',
    date: '2027-12-25',
    name: 'Navidad',
    kind: 'holiday',
    scope: 'national',
    description: 'Feriado nacional inamovible.',
  },
]
