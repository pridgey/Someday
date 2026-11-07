export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? 'logo-compact' : ''}`} aria-label="Someday">
      <span className="logo-mark" aria-hidden="true">
        <span className="logo-sun" />
        <span className="logo-line" />
      </span>
      {!compact && (
        <span className="logo-word">
          someday<span className="logo-dot">.</span>
        </span>
      )}
    </div>
  )
}
