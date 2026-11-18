import type { AdminTaxObligation } from '../services/apiClient'

export const kanquiTaxObligations: Array<{
  name: string
  frequency: AdminTaxObligation['frequency']
  fiscalYearEndMonth: number | null
}> = [
  { name: 'DDJJ SICOSS', frequency: 'monthly', fiscalYearEndMonth: null },
  { name: 'DDJJ IVA', frequency: 'monthly', fiscalYearEndMonth: null },
  { name: 'DDJJ Ingresos Brutos Córdoba', frequency: 'monthly', fiscalYearEndMonth: null },
  { name: 'DDJJ Municipalidad de Córdoba', frequency: 'monthly', fiscalYearEndMonth: null },
  { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
  { name: 'DDJJ Acciones y participaciones societarias', frequency: 'annual', fiscalYearEndMonth: null },
  { name: 'DDJJ Rentas Pasivas', frequency: 'annual', fiscalYearEndMonth: null },
  { name: 'DDJJ Publicación Balance Único', frequency: 'annual', fiscalYearEndMonth: null },
]
