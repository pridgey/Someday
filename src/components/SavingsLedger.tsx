import { useMemo, useState } from 'react'
import { ReceiptText, Trash2, Wallet } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { useUi } from '../context/UiContext'
import type { Saving } from '../types'
import { currentMonthKey, formatMonth } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { friendlyError } from '../lib/pocketbase'
import { CategoryIcon } from './CategoryIcon'
import { ConfirmDialog } from './ConfirmDialog'

/** Every amount put aside, newest first, grouped by month. */
export function SavingsLedger() {
  const { items, savings, settings, deleteSaving } = useApp()
  const { openSaving } = useUi()
  const { toast } = useToast()
  const [itemFilter, setItemFilter] = useState('all')
  const [pendingDelete, setPendingDelete] = useState<Saving | null>(null)
  const [busy, setBusy] = useState(false)
  const currency = settings.currency

  const itemsWithSavings = useMemo(
    () => items.filter((item) => savings.some((entry) => entry.itemId === item.id)),
    [items, savings],
  )
  const totalSaved = savings.reduce((sum, entry) => sum + entry.amount, 0)
  const thisMonth = savings
    .filter((entry) => entry.date.startsWith(currentMonthKey()))
    .reduce((sum, entry) => sum + entry.amount, 0)

  const groups = useMemo(() => {
    const list = itemFilter === 'all' ? savings : savings.filter((entry) => entry.itemId === itemFilter)
    const map = new Map<string, Saving[]>()
    for (const entry of [...list].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )) {
      const key = entry.date.slice(0, 7)
      map.set(key, [...(map.get(key) ?? []), entry])
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, entries]) => ({ month, entries, total: entries.reduce((sum, entry) => sum + entry.amount, 0) }))
  }, [savings, itemFilter])

  async function handleDelete() {
    if (!pendingDelete) return
    setBusy(true)
    try {
      await deleteSaving(pendingDelete.id)
      toast('Contribution removed.')
      setPendingDelete(null)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="ledger-card card" aria-labelledby="ledger-title">
      <div className="card-topline ledger-topline">
        <span className="mini-label" id="ledger-title">
          <ReceiptText size={14} /> The savings ledger
        </span>
        {savings.length > 0 && (
          <span className="ledger-totals">
            {formatMoney(thisMonth, currency)} this month · {formatMoney(totalSaved, currency)} ever
          </span>
        )}
        {itemsWithSavings.length > 1 && (
          <label className="select-wrap ledger-filter" aria-label="Filter the ledger by item">
            <select value={itemFilter} onChange={(event) => setItemFilter(event.target.value)}>
              <option value="all">All things</option>
              {itemsWithSavings.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="mini-empty ledger-empty">
          <div className="empty-compass">
            <Wallet size={24} />
          </div>
          <h3>No savings logged yet.</h3>
          <p>When you put money aside, write it down here. The small numbers are the whole point.</p>
          <button className="button primary small" type="button" onClick={() => openSaving()}>
            <Wallet size={15} /> Add savings
          </button>
        </div>
      ) : (
        <div className="ledger">
          {groups.map((group) => (
            <div className="ledger-group" key={group.month}>
              <div className="ledger-month">
                <h3>{formatMonth(group.month, 'long')}</h3>
                <span>+{formatMoney(group.total, currency)}</span>
              </div>
              {group.entries.map((entry) => {
                const item = items.find((candidate) => candidate.id === entry.itemId)
                if (!item) return null
                return (
                  <div className="ledger-row" key={entry.id}>
                    <div className="ledger-date">
                      <strong>{entry.date.slice(8, 10)}</strong>
                      <span>
                        {new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(
                          new Date(`${entry.date}T12:00:00`),
                        )}
                      </span>
                    </div>
                    <CategoryIcon category={item.category} size="small" />
                    <div className="ledger-copy">
                      <strong>{item.name}</strong>
                      <span>{entry.note || (item.status === 'planned' ? item.category : 'Bought')}</span>
                    </div>
                    <div className="ledger-amount">
                      <strong>+{formatMoney(entry.amount, currency)}</strong>
                    </div>
                    <button
                      className="ledger-delete"
                      type="button"
                      onClick={() => setPendingDelete(entry)}
                      aria-label={`Delete ${formatMoney(entry.amount, currency)} contribution for ${item.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        tone="danger"
        title="Remove this contribution?"
        description={
          pendingDelete
            ? `${formatMoney(pendingDelete.amount, currency)} from ${pendingDelete.date} will be removed. The money is not really gone, but this record will be.`
            : ''
        }
        confirmLabel="Remove record"
        onConfirm={() => void handleDelete()}
        onClose={() => setPendingDelete(null)}
        busy={busy}
      />
    </section>
  )
}
