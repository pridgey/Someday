import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { List } from '../types'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { friendlyError } from '../lib/pocketbase'

function DialogFrame({
  title,
  busy,
  onClose,
  children,
}: {
  title: string
  busy: boolean
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  return (
    <div className="dialog-layer" role="presentation">
      <button className="dialog-scrim" type="button" onClick={busy ? undefined : onClose} aria-label="Close dialog" />
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <button className="dialog-close" type="button" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={17} />
        </button>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

/** Create a list, or rename one when `list` is given. */
export function ListNameDialog({
  list,
  onClose,
  onSaved,
}: {
  list?: List
  onClose: () => void
  onSaved?: (list: List) => void
}) {
  const { addList, renameList } = useApp()
  const { toast } = useToast()
  const [name, setName] = useState(list?.name ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (list) {
        await renameList(list.id, name)
        onSaved?.({ ...list, name: name.trim() })
        toast('List renamed.')
      } else {
        const created = await addList(name)
        onSaved?.(created)
        toast(`${created.name} is ready.`)
      }
      onClose()
    } catch (caught) {
      setError(friendlyError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <DialogFrame title={list ? 'Rename list' : 'New list'} busy={busy} onClose={onClose}>
      <form className="form dialog-form" onSubmit={handleSubmit}>
        {error && <div className="form-error">{error}</div>}
        <label className="field">
          <span className="field-label">Name</span>
          <input
            className="text-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Kitchen, Books, Camping…"
            maxLength={60}
            autoFocus
            required
          />
        </label>
        <div className="dialog-actions">
          <button className="button ghost" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="button primary" type="submit" disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : list ? 'Rename' : 'Create list'}
          </button>
        </div>
      </form>
    </DialogFrame>
  )
}

/** Deletes a list after moving its items into another one. */
export function DeleteListDialog({
  list,
  onClose,
  onDeleted,
}: {
  list: List
  onClose: () => void
  onDeleted?: () => void
}) {
  const { lists, items, deleteList } = useApp()
  const { toast } = useToast()
  const others = lists.filter((entry) => entry.id !== list.id)
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const count = items.filter((item) => item.listId === list.id).length

  async function handleDelete() {
    setError('')
    setBusy(true)
    try {
      await deleteList(list.id, moveTo)
      toast(`${list.name} deleted.`)
      onDeleted?.()
      onClose()
    } catch (caught) {
      setError(friendlyError(caught))
      setBusy(false)
    }
  }

  if (others.length === 0) {
    return (
      <DialogFrame title="This is your only list" busy={false} onClose={onClose}>
        <p>Every item needs a list, so you can’t delete your last one. Rename it instead.</p>
        <div className="dialog-actions">
          <button className="button primary" type="button" onClick={onClose}>
            OK
          </button>
        </div>
      </DialogFrame>
    )
  }

  return (
    <DialogFrame title={`Delete “${list.name}”?`} busy={busy} onClose={onClose}>
      {error && <div className="form-error">{error}</div>}
      {count > 0 ? (
        <>
          <p>
            Its {count} item{count === 1 ? '' : 's'} will move to another list first. Nothing else is deleted.
          </p>
          <label className="field">
            <span className="field-label">Move items to</span>
            <select
              className="text-input select"
              value={moveTo}
              onChange={(event) => setMoveTo(event.target.value)}
              aria-label="Move items to"
            >
              {others.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <p>The list is empty, so nothing else changes.</p>
      )}
      <div className="dialog-actions">
        <button className="button ghost" type="button" onClick={onClose} disabled={busy}>
          Keep it
        </button>
        <button className="button danger" type="button" onClick={() => void handleDelete()} disabled={busy}>
          {busy ? 'Deleting…' : 'Delete list'}
        </button>
      </div>
    </DialogFrame>
  )
}
