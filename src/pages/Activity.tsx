import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  ReceiptText,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { useUi } from '../context/UiContext'
import type { Saving } from '../types'
import { currentMonthKey, formatDate, formatMonth } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { friendlyError } from '../lib/pocketbase'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { CategoryIcon } from '../components/CategoryIcon'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'

export function Activity() {
  const { items, savings, settings, deleteSaving } = useApp()
  const { openAddItem, openSaving } = useUi()
  const { toast } = useToast()
  const [itemFilter, setItemFilter] = useState('all')
  const [pendingDelete, setPendingDelete] = useState<Saving | null>(null)
  const [busy, setBusy] = useState(false)
  const currency = settings.currency

  const activeItems = items.filter((item) => item.status === 'planned')
  const purchased = items.filter((item) => item.status !== 'planned')
  const totalSaved = savings.reduce((sum, entry) => sum + entry.amount, 0)
  const thisMonth = savings
    .filter((entry) => entry.date.startsWith(currentMonthKey()))
    .reduce((sum, entry) => sum + entry.amount, 0)
  const spent = purchased.reduce((sum, item) => sum + item.price, 0)
  const monthCount = new Set(savings.map((entry) => entry.date.slice(0, 7))).size
  const average = monthCount > 0 ? Math.round(totalSaved / monthCount) : 0

  const filtered = useMemo(() => {
    const list =
      itemFilter === 'all' ? savings : savings.filter((entry) => entry.itemId === itemFilter)
    return [...list].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )
  }, [savings, itemFilter])

  const groups = useMemo(() => {
    const map = new Map<string, Saving[]>()
    for (const entry of filtered) {
      const key = entry.date.slice(0, 7)
      const bucket = map.get(key) ?? []
      bucket.push(entry)
      map.set(key, bucket)
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([month, entries]) => ({
        month,
        entries,
        total: entries.reduce((sum, entry) => sum + entry.amount, 0),
      }))
  }, [filtered])

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>()
    for (const entry of savings) {
      const item = items.find((candidate) => candidate.id === entry.itemId)
      if (!item) continue
      map.set(item.category, (map.get(item.category) ?? 0) + entry.amount)
    }
    return [...map.entries()].sort(([, a], [, b]) => b - a).slice(0, 4)
  }, [savings, items])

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

  if (items.length === 0) {
    return (
      <div className="page activity-page">
        <PageHeader
          eyebrow="Activity"
          title={
            <>
              Every little bit <em>counts.</em>
            </>
          }
          description="The running record of money tucked quietly away for the things you want."
        />
        <EmptyState
          icon={Wallet}
          title="Your savings story starts here."
          description="Add something to your wishlist, then record the first amount you set aside. Even a small beginning is a beginning."
          action={
            <button className="button primary" type="button" onClick={() => openAddItem()}>
              Add something first
            </button>
          }
        />
      </div>
    )
  }

  return (
    <div className="page activity-page">
      <PageHeader
        eyebrow="Activity"
        title={
          <>
            Every little bit <em>counts.</em>
          </>
        }
        description="The running record of money tucked quietly away for the things you want."
        actions={
          <button className="button primary" type="button" onClick={() => openSaving()}>
            <Wallet size={16} /> Add savings
          </button>
        }
      />

      <div className="activity-stats">
        <div className="activity-stat hero-stat">
          <span className="mini-label light">Ever set aside</span>
          <strong>{formatMoney(totalSaved, currency)}</strong>
          <p>
            {savings.length} contribution{savings.length === 1 ? '' : 's'} across {monthCount}{' '}
            month{monthCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="activity-stat">
          <span className="mini-label">This month</span>
          <strong>{formatMoney(thisMonth, currency)}</strong>
          <p>{formatMonth(currentMonthKey(), 'long')}</p>
        </div>
        <div className="activity-stat">
          <span className="mini-label">Monthly average</span>
          <strong>{formatMoney(average, currency)}</strong>
          <p>A gentle benchmark, not a rule</p>
        </div>
        <div className="activity-stat">
          <span className="mini-label">Bought</span>
          <strong>{purchased.length}</strong>
          <p>{purchased.length > 0 ? `${formatMoney(spent, currency)} of someday things` : 'Nothing yet — soon'}</p>
        </div>
      </div>

      <div className="activity-grid">
        <section className="ledger-card card">
          <div className="card-topline ledger-topline">
            <span className="mini-label">
              <ReceiptText size={14} /> The savings ledger
            </span>
            <label className="select-wrap ledger-filter" aria-label="Filter activity by item">
              <select value={itemFilter} onChange={(event) => setItemFilter(event.target.value)}>
                <option value="all">All things</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {groups.length === 0 ? (
            <div className="mini-empty ledger-empty">
              <div className="empty-compass">
                <Wallet size={24} />
              </div>
              <h3>{savings.length === 0 ? 'No savings logged yet.' : 'Nothing for that thing yet.'}</h3>
              <p>
                {savings.length === 0
                  ? 'When you put money aside, write it down here. The small numbers are the whole point.'
                  : 'Try another thing, or add a new contribution.'}
              </p>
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
                          <span>{entry.note || item.category}</span>
                        </div>
                        <div className="ledger-amount">
                          <strong>+{formatMoney(entry.amount, currency)}</strong>
                          <span>{entry.note ? 'set aside' : 'contribution'}</span>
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
        </section>

        <aside className="activity-side">
          <section className="side-card card">
            <div className="card-topline">
              <span className="mini-label">
                <TrendingUp size={14} /> Where it is going
              </span>
            </div>
            {categoryTotals.length > 0 ? (
              <div className="category-totals">
                {categoryTotals.map(([category, amount]) => {
                  const max = categoryTotals[0][1] || 1
                  return (
                    <div className="category-total" key={category}>
                      <div className="category-total-line">
                        <span>
                          <CategoryIcon category={category} size="small" /> {category}
                        </span>
                        <strong>{formatMoney(amount, currency)}</strong>
                      </div>
                      <ProgressBar value={amount} max={max} tone="green" label={`${category} savings`} />
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="side-muted">Contributions will show up here by category.</p>
            )}
          </section>

          <section className="side-card card bought-card">
            <div className="card-topline">
              <span className="mini-label">
                <Check size={14} /> Bought so far
              </span>
              <Link className="text-link" to="/app/wants">
                History <ArrowRight size={13} />
              </Link>
            </div>
            {purchased.length === 0 ? (
              <div className="side-muted-block">
                <Sparkles size={20} />
                <p>Nothing bought yet. The first one will feel very good.</p>
              </div>
            ) : (
              <div className="bought-list">
                {purchased.slice(0, 4).map((item) => (
                  <Link to="/app/wants" className="bought-row" key={item.id}>
                    <CategoryIcon category={item.category} size="small" />
                    <div>
                      <strong>{item.name}</strong>
                      <span>{item.purchasedOn ? formatDate(item.purchasedOn) : 'Bought'}</span>
                    </div>
                    <span className="bought-price">{formatMoney(item.price, currency)}</span>
                  </Link>
                ))}
              </div>
            )}
            {activeItems.length > 0 && (
              <div className="bought-footer">
                <span>{activeItems.length} still on the list</span>
                <Link className="text-link" to="/app/plan">
                  See the plan <ArrowRight size={13} />
                </Link>
              </div>
            )}
          </section>
        </aside>
      </div>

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
    </div>
  )
}
