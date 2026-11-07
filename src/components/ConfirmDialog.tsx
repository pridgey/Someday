import { useEffect } from 'react'
import { X } from 'lucide-react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'normal'
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Never mind',
  tone = 'normal',
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, busy, onClose])

  if (!open) return null

  return (
    <div className="dialog-layer" role="presentation">
      <button className="dialog-scrim" type="button" onClick={busy ? undefined : onClose} aria-label="Close dialog" />
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <button className="dialog-close" type="button" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={17} />
        </button>
        <h3>{title}</h3>
        <p>{description}</p>
        <div className="dialog-actions">
          <button className="button ghost" type="button" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            className={`button ${tone === 'danger' ? 'danger' : 'primary'}`}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
