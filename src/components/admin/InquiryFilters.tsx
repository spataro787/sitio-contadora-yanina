import type { InquiryStatus } from '../../services/apiClient'

type Filter = InquiryStatus | 'all'

const filters: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'in_progress', label: 'En proceso' },
  { value: 'responded', label: 'Respondidas' },
  { value: 'closed', label: 'Cerradas' },
]

export function InquiryFilters({
  value,
  disabled,
  onChange,
}: {
  value: Filter
  disabled: boolean
  onChange: (value: Filter) => void
}) {
  return (
    <div className="admin-filter-list" role="group" aria-label="Filtrar consultas por estado">
      {filters.map((filter) => (
        <button
          key={filter.value}
          type="button"
          className={`admin-filter-button${value === filter.value ? ' is-selected' : ''}`}
          aria-pressed={value === filter.value}
          disabled={disabled}
          onClick={() => onChange(filter.value)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  )
}
