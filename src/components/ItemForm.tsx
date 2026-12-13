import { useState, type FormEvent } from 'react'
import { CalendarDays, Link2, LoaderCircle, StickyNote, Tag } from 'lucide-react'
import type { Item, Priority } from '../types'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { currencySymbol, parseMoney, toMajorUnits } from '../lib/money'
import { friendlyError } from '../lib/pocketbase'
import { categoryList, CategoryIcon } from './CategoryIcon'
import { Sheet } from './Sheet'

const priorities: Array<{ value: Priority; label: string; hint: string }> = [
  { value: 'high', label: 'High', hint: 'On my mind' },
  { value: 'medium', label: 'Medium', hint: 'Would love' },
  { value: 'low', label: 'Low', hint: 'True someday' },
]

export function ItemForm({ item, onClose }: { item?: Item; onClose: () => void }) {
  const { addItem, updateItem, settings } = useApp()
  const { toast } = useToast()
  const [name, setName] = useState(item?.name ?? '')
  const [price, setPrice] = useState(item ? toMajorUnits(item.price) : '')
  const [category, setCategory] = useState(item?.category ?? 'Tech')
  const [priority, setPriority] = useState<Priority>(item?.priority ?? 'medium')
  const [targetMonth, setTargetMonth] = useState(item?.targetMonth ?? '')
  // Phase 3 replaces this with a full links editor; until then the first link is editable.
  const [url, setUrl] = useState(item?.links[0] ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const symbol = currencySymbol(settings.currency)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    const cents = parseMoney(price)
    if (!name.trim()) {
      setError('Give this thing a name.')
      return
    }
    if (cents <= 0) {
      setError('Add a price, even if it is a rough guess.')
      return
    }
    setBusy(true)
    try {
      const input = {
        name: name.trim(),
        price: cents,
        category,
        priority,
        targetMonth: targetMonth || null,
        links: [url.trim(), ...(item?.links.slice(1) ?? [])].filter(Boolean),
        notes: notes.trim(),
      }
      if (item) {
        await updateItem(item.id, input)
        toast('Changes saved.')
      } else {
        await addItem(input)
        toast(`${name.trim()} is on your someday list.`)
      }
      onClose()
    } catch (caught) {
      setError(friendlyError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow={item ? 'Edit the details' : 'Something you want'}
      title={item ? item.name : 'Add to your someday list'}
    >
      <form className="form" onSubmit={handleSubmit}>
        {error && <div className="form-error">{error}</div>}

        <label className="field">
          <span className="field-label">What is it?</span>
          <input
            className="text-input text-input-lg"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="A good chair, a trip, a new camera…"
            autoFocus
            maxLength={120}
          />
        </label>

        <div className="field">
          <span className="field-label">Price</span>
          <div className="money-input">
            <span className="money-prefix">{symbol}</span>
            <input
              className="text-input"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="0"
              inputMode="decimal"
              aria-label={`Price in ${settings.currency}`}
            />
          </div>
          <span className="field-hint">
            A close estimate is fine. You can always change it later.
          </span>
        </div>

        <div className="field">
          <span className="field-label">
            <Tag size={14} /> Category
          </span>
          <div className="category-picker">
            {categoryList.map((value) => (
              <button
                type="button"
                key={value}
                className={`category-choice ${category === value ? 'selected' : ''}`}
                onClick={() => setCategory(value)}
              >
                <CategoryIcon category={value} size="normal" />
                <span>{value}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Priority</span>
          <div className="segmented three">
            {priorities.map((option) => (
              <button
                type="button"
                key={option.value}
                className={`segment ${priority === option.value ? 'selected' : ''}`}
                onClick={() => setPriority(option.value)}
              >
                <span>{option.label}</span>
                <small>{option.hint}</small>
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field-label">
            <CalendarDays size={14} /> Target month <span className="optional">optional</span>
          </span>
          <div className="month-input-row">
            <input
              className="text-input"
              type="month"
              value={targetMonth}
              onChange={(event) => setTargetMonth(event.target.value)}
            />
            {targetMonth && (
              <button className="text-button" type="button" onClick={() => setTargetMonth('')}>
                Clear
              </button>
            )}
          </div>
          <span className="field-hint">No deadline is a perfectly good answer.</span>
        </label>

        <label className="field">
          <span className="field-label">
            <Link2 size={14} /> Link <span className="optional">optional</span>
          </span>
          <input
            className="text-input"
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://"
          />
        </label>

        <label className="field">
          <span className="field-label">
            <StickyNote size={14} /> Notes <span className="optional">optional</span>
          </span>
          <textarea
            className="text-input textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="The exact model, why you want it, a reminder to compare prices…"
            rows={4}
          />
        </label>

        <div className="form-footer">
          <div className="form-footer-note">
            <span>{item ? 'Changes save to your list.' : 'A wish, not a commitment.'}</span>
          </div>
          <div className="form-footer-actions">
            <button className="button ghost" type="button" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button className="button primary" type="submit" disabled={busy}>
              {busy && <LoaderCircle size={16} className="spin" />}
              {item ? 'Save changes' : 'Add to list'}
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
