import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  CalendarDays,
  Gift,
  ImagePlus,
  Link2,
  LoaderCircle,
  Lock,
  PiggyBank,
  Plus,
  StickyNote,
  Tag,
  X,
} from 'lucide-react'
import type { Item, ItemInput, Priority } from '../types'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { currencySymbol, parseMoney, toMajorUnits } from '../lib/money'
import { friendlyError, itemImageSrc } from '../lib/pocketbase'
import { normalizeLink, storeName } from '../lib/stores'
import { categoryList, CategoryIcon } from './CategoryIcon'
import { Sheet } from './Sheet'

export const PRIORITY_LABELS: Record<Priority, string> = {
  high: 'Really want',
  medium: 'Want',
  low: 'Nice to have',
}

const priorities: Priority[] = ['high', 'medium', 'low']
const MAX_LINKS = 10
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const NEW_LIST = '__new__'

export function ItemForm({
  item,
  defaultListId,
  onClose,
}: {
  item?: Item
  defaultListId?: string
  onClose: () => void
}) {
  const { addItem, updateItem, addList, lists, settings } = useApp()
  const { toast } = useToast()
  const [name, setName] = useState(item?.name ?? '')
  const [price, setPrice] = useState(item ? toMajorUnits(item.price) : '')
  const [listId, setListId] = useState(item?.listId ?? defaultListId ?? lists[0]?.id ?? '')
  const [newListName, setNewListName] = useState('')
  const [category, setCategory] = useState(item?.category ?? 'Tech')
  const [priority, setPriority] = useState<Priority>(item?.priority ?? 'medium')
  const [links, setLinks] = useState<string[]>(item?.links.length ? item.links : [''])
  const [details, setDetails] = useState(item?.details ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [saving, setSaving] = useState(item?.saving ?? false)
  const [targetMonth, setTargetMonth] = useState(item?.targetMonth ?? '')
  const [isPrivate, setIsPrivate] = useState(item?.private ?? false)
  const [imageUrl, setImageUrl] = useState(item?.imageUrl ?? '')
  // undefined = keep the current upload, File = replace it, null = remove it.
  const [imageFile, setImageFile] = useState<File | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const symbol = currencySymbol(settings.currency)

  const filePreview = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : ''), [imageFile])
  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview)
  }, [filePreview])

  const currentUpload = imageFile === undefined && item?.image ? itemImageSrc(item) : ''
  const urlPreview = /^https?:\/\//i.test(imageUrl.trim()) ? imageUrl.trim() : ''
  const [failedPreview, setFailedPreview] = useState('')
  const candidate = filePreview || currentUpload || urlPreview
  const preview = candidate && candidate !== failedPreview ? candidate : ''

  function updateLink(index: number, value: string) {
    setLinks((current) => current.map((entry, i) => (i === index ? value : entry)))
  }

  function removeLink(index: number) {
    setLinks((current) => (current.length === 1 ? [''] : current.filter((_, i) => i !== index)))
  }

  function chooseFile(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('That file isn’t an image.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Images can be up to 5 MB.')
      return
    }
    setError('')
    setImageFile(file)
  }

  function clearImage() {
    setImageFile(item?.image ? null : undefined)
    setImageUrl('')
    if (fileRef.current) fileRef.current.value = ''
  }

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
    const cleanLinks: string[] = []
    for (const entry of links) {
      if (!entry.trim()) continue
      const link = normalizeLink(entry)
      if (!link) {
        setError(`“${entry.trim()}” doesn’t look like a web address.`)
        return
      }
      if (!cleanLinks.includes(link)) cleanLinks.push(link)
    }
    const cleanImageUrl = imageUrl.trim() ? normalizeLink(imageUrl) : ''
    if (cleanImageUrl === null) {
      setError('The image URL doesn’t look like a web address.')
      return
    }
    if (listId === NEW_LIST && !newListName.trim()) {
      setError('Name the new list, or pick an existing one.')
      return
    }

    setBusy(true)
    try {
      const targetList = listId === NEW_LIST ? (await addList(newListName)).id : listId
      const input: ItemInput = {
        name: name.trim(),
        price: cents,
        category,
        priority,
        targetMonth: saving && targetMonth ? targetMonth : null,
        links: cleanLinks,
        details: details.trim(),
        notes: notes.trim(),
        listId: targetList,
        imageUrl: cleanImageUrl,
        saving,
        private: isPrivate,
      }
      if (imageFile !== undefined) input.imageFile = imageFile
      if (item) {
        await updateItem(item.id, input)
        toast('Changes saved.')
      } else {
        await addItem(input)
        toast(`${name.trim()} is on your list.`)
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
      title={item ? item.name : 'Add to your list'}
    >
      <form className="form item-form" onSubmit={handleSubmit}>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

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

        <div className="form-row">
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
          </div>
          <label className="field">
            <span className="field-label">List</span>
            <select
              className="text-input select"
              value={listId}
              onChange={(event) => setListId(event.target.value)}
              aria-label="List"
            >
              {lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
              <option value={NEW_LIST}>+ New list…</option>
            </select>
          </label>
        </div>
        {listId === NEW_LIST && (
          <label className="field">
            <span className="field-label">New list name</span>
            <input
              className="text-input"
              value={newListName}
              onChange={(event) => setNewListName(event.target.value)}
              placeholder="Kitchen, Books, Camping…"
              maxLength={60}
              autoFocus
            />
          </label>
        )}

        <div className="field">
          <span className="field-label">How much do you want it?</span>
          <div className="segmented three">
            {priorities.map((value) => (
              <button
                type="button"
                key={value}
                className={`segment ${priority === value ? 'selected' : ''}`}
                onClick={() => setPriority(value)}
                aria-pressed={priority === value}
              >
                <span>{PRIORITY_LABELS[value]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">
            <ImagePlus size={14} /> Photo <span className="optional">optional</span>
          </span>
          <div className="image-field">
            <div className={`image-preview ${preview ? '' : 'empty'}`}>
              {preview ? <img src={preview} alt="" onError={() => setFailedPreview(preview)} /> : <ImagePlus size={22} />}
            </div>
            <div className="image-field-controls">
              <div className="image-field-buttons">
                <button className="button ghost small" type="button" onClick={() => fileRef.current?.click()}>
                  Upload a photo
                </button>
                {candidate && (
                  <button className="text-button" type="button" onClick={clearImage}>
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="sr-only"
                aria-label="Upload a photo"
                onChange={(event) => chooseFile(event.target.files?.[0])}
              />
              {!filePreview && !currentUpload && (
                <input
                  className="text-input"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  placeholder="…or paste an image URL"
                  aria-label="Image URL"
                  inputMode="url"
                />
              )}
            </div>
          </div>
        </div>

        <div className="field">
          <span className="field-label">
            <Link2 size={14} /> Where to buy <span className="optional">optional</span>
          </span>
          <div className="link-list">
            {links.map((link, index) => {
              const normalized = normalizeLink(link)
              return (
                <div className="link-row" key={index}>
                  <input
                    className="text-input"
                    value={link}
                    onChange={(event) => updateLink(index, event.target.value)}
                    placeholder="https://www.amazon.com/…"
                    aria-label={`Store link ${index + 1}`}
                    inputMode="url"
                  />
                  {normalized && <span className="link-store">{storeName(normalized)}</span>}
                  {(links.length > 1 || link) && (
                    <button
                      className="icon-button subtle small"
                      type="button"
                      onClick={() => removeLink(index)}
                      aria-label={`Remove store link ${index + 1}`}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
          {links.length < MAX_LINKS && links[links.length - 1].trim() !== '' && (
            <button className="text-button add-link" type="button" onClick={() => setLinks((current) => [...current, ''])}>
              <Plus size={14} /> Add another store
            </button>
          )}
          <span className="field-hint">People with your gift link see these as buttons.</span>
        </div>

        <label className="field">
          <span className="field-label">
            <Gift size={14} /> Details for gift givers <span className="optional">optional</span>
          </span>
          <textarea
            className="text-input textarea"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Size M, the green one, any edition is fine…"
            rows={2}
            maxLength={500}
          />
        </label>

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
                aria-pressed={category === value}
              >
                <CategoryIcon category={value} size="normal" />
                <span>{value}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="switch-group">
          <label className="switch-row">
            <span className="switch-icon">
              <PiggyBank size={17} />
            </span>
            <span className="switch-copy">
              <strong>Saving for this</strong>
              <small>Include it in your savings plan.</small>
            </span>
            <input
              type="checkbox"
              className="switch"
              checked={saving}
              onChange={(event) => setSaving(event.target.checked)}
            />
          </label>
          {saving && (
            <label className="field switch-detail">
              <span className="field-label">
                <CalendarDays size={14} /> Target month <span className="optional">optional</span>
              </span>
              <div className="month-input-row">
                <input
                  className="text-input"
                  type="month"
                  value={targetMonth}
                  onChange={(event) => setTargetMonth(event.target.value)}
                  aria-label="Target month"
                />
                {targetMonth && (
                  <button className="text-button" type="button" onClick={() => setTargetMonth('')}>
                    Clear
                  </button>
                )}
              </div>
            </label>
          )}
          <label className="switch-row">
            <span className="switch-icon">
              <Lock size={16} />
            </span>
            <span className="switch-copy">
              <strong>Keep private</strong>
              <small>Never show it on a gift link.</small>
            </span>
            <input
              type="checkbox"
              className="switch"
              checked={isPrivate}
              onChange={(event) => setIsPrivate(event.target.checked)}
            />
          </label>
        </div>

        <label className="field">
          <span className="field-label">
            <StickyNote size={14} /> Private notes <span className="optional">only you see these</span>
          </span>
          <textarea
            className="text-input textarea"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Why you want it, a reminder to compare prices…"
            rows={3}
            maxLength={5000}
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
