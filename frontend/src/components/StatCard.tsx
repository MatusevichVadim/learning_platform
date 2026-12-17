export function StatCard({
  label,
  value,
  color,
  hint,
}: {
  label: string
  value: number | string
  color: string
  /** Пояснение под числом: «из 17 задач», «занятий подряд» и т.п. */
  hint?: string
}) {
  return (
    <div style={{ backgroundColor: '#101a2a', borderRadius: 8, padding: '12px 10px', textAlign: 'center' }}>
      <div style={{ fontSize: 22, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 11, color: '#a9b1bb', marginTop: 4 }}>{label}</div>
      {hint && <div style={{ fontSize: 11, color: '#6f7b8a', marginTop: 2 }}>{hint}</div>}
    </div>
  )
}
