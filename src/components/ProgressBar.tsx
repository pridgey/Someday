export function ProgressBar({
  value,
  max,
  tone = 'green',
  label,
}: {
  value: number
  max: number
  tone?: 'green' | 'lime' | 'orange'
  label?: string
}) {
  const percent = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div
      className={`progress-track tone-${tone}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-label={label}
    >
      <span className="progress-fill" style={{ width: `${percent}%` }} />
    </div>
  )
}
