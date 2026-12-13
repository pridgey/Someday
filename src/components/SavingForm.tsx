import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, LoaderCircle, Sparkles } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { friendlyError } from '../lib/pocketbase'
import { monthsAvailable, todayISO } from '../lib/dates'
import { currencySymbol, formatMoney, parseMoney } from '../lib/money'
import { isSavingFor, savingsForItem, sortForStrategy } from '../lib/planner'
import { ProgressBar } from './ProgressBar'
import { Sheet } from './Sheet'

const quickAmounts = [2500, 5000, 10000, 25000]

export function SavingForm({
  initialItemId,
  onClose,
}: {
  initialItemId?: string
  onClose: () => void
}) {
  const { items, savings, settings, addSaving, updateItem } = useApp()
  const navigate = useNavigate()
  const { toast } = useToast()
  const active = useMemo(
    () =>
      sortForStrategy(
        items.filter((item) => isSavingFor(item) || (item.id === initialItemId && item.status === 'planned')),
        settings.strategy,
      ),
    [items, settings.strategy, initialItemId],
  )
  const defaultItem = active.find((item) => item.id === initialItemId) ?? active[0]
  const [itemId, setItemId] = useState(defaultItem?.id ?? '')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const selected = active.find((item) => item.id === itemId) ?? defaultItem
  const saved = selected ? savingsForItem(savings, selected.id) : 0
  const remaining = selected ? Math.max(0, selected.price - saved) : 0
  const cents = parseMoney(amount)
  const after = Math.min(selected?.price ?? 0, saved + cents)
  const willFinish = Boolean(selected && cents > 0 && cents >= remaining)
  const symbol = currencySymbol(settings.currency)

  if (active.length === 0) {
    return (
      <Sheet open onClose={onClose} eyebrow="Savings" title="Add a little to the fund">
        <div className="sheet-empty">
          <Sparkles size={28} />
          <h3>Nothing you’re saving for yet</h3>
          <p>Switch on “Saving for this” for anything on your list, then you can start putting money aside.</p>
          <button
            className="button primary"
            type="button"
            onClick={() => {
              onClose()
              navigate('/app/wants')
            }}
          >
            <ArrowRight size={16} /> Go to your wants
          </button>
          <button className="button ghost" type="button" onClick={onClose}>
            Not now
          </button>
        </div>
      </Sheet>
    )
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!selected) return
    if (cents <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    setBusy(true)
    try {
      await addSaving({ itemId: selected.id, amount: cents, date, note: note.trim() })
      // Putting money toward something means you're saving for it.
      if (!selected.saving) await updateItem(selected.id, { saving: true })
      toast(`${formatMoney(cents, settings.currency)} tucked away for ${selected.name}.`)
      onClose()
    } catch (caught) {
      setError(friendlyError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} eyebrow="Put money aside" title="Add to your savings">
      <form className="form" onSubmit={handleSubmit}>
        {error && <div className="form-error">{error}</div>}

        {!initialItemId && active.length > 1 && (
          <label className="field">
            <span className="field-label">Which thing is this for?</span>
            <select
              className="text-input select"
              value={itemId}
              onChange={(event) => setItemId(event.target.value)}
            >
              {active.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {selected && (
          <div className="saving-preview">
            <div className="saving-preview-top">
              <div>
                <span className="mini-label">Saving toward</span>
                <h3>{selected.name}</h3>
              </div>
              <span className="saving-price">{formatMoney(selected.price, settings.currency)}</span>
            </div>
            <ProgressBar value={saved} max={selected.price} label={`${selected.name} progress`} />
            <div className="saving-preview-meta">
              <span>{formatMoney(saved, settings.currency)} saved</span>
              <span>{formatMoney(remaining, settings.currency)} to go</span>
            </div>
            {selected.targetMonth && (
              <p className="saving-target">
                Target: {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
                  new Date(`${selected.targetMonth}-01T12:00:00`),
                )}{' '}
                · {monthsAvailable(selected.targetMonth)} months to save
              </p>
            )}
          </div>
        )}

        <label className="field">
          <span className="field-label">How much?</span>
          <div className="money-input money-input-hero">
            <span className="money-prefix">{symbol}</span>
            <input
              className="text-input"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0"
              inputMode="decimal"
              autoFocus
              aria-label={`Amount in ${settings.currency}`}
            />
          </div>
          <div className="quick-amounts">
            {quickAmounts.map((quick) => (
              <button
                key={quick}
                className="quick-chip"
                type="button"
                onClick={() => setAmount(String((cents + quick) / 100))}
              >
                +{formatMoney(quick, settings.currency)}
              </button>
            ))}
            {remaining > 0 && (
              <button
                className="quick-chip quick-chip-rest"
                type="button"
                onClick={() => setAmount(String(remaining / 100))}
              >
                Finish it · {formatMoney(remaining, settings.currency)}
              </button>
            )}
          </div>
        </label>

        {cents > 0 && selected && (
          <div className={`saving-after ${willFinish ? 'is-finished' : ''}`}>
            <div className="saving-after-line">
              <span>{formatMoney(saved, settings.currency)}</span>
              <ArrowRight size={14} />
              <strong>{formatMoney(after, settings.currency)}</strong>
              <span className="saving-after-of">of {formatMoney(selected.price, settings.currency)}</span>
            </div>
            {willFinish && (
              <p>
                <Sparkles size={14} /> That finishes this one. It will be ready to buy.
              </p>
            )}
          </div>
        )}

        <div className="form-row">
          <label className="field">
            <span className="field-label">Date</span>
            <input
              className="text-input"
              type="date"
              value={date}
              max={todayISO()}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">
              Note <span className="optional">optional</span>
            </span>
            <input
              className="text-input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Monthly transfer"
            />
          </label>
        </div>

        <div className="form-footer">
          <div className="form-footer-note">
            <span>Small amounts count.</span>
          </div>
          <div className="form-footer-actions">
            <button className="button ghost" type="button" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button className="button primary" type="submit" disabled={busy || cents <= 0}>
              {busy && <LoaderCircle size={16} className="spin" />}
              Add to savings
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
