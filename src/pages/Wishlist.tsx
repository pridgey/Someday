import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ExternalLink,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { useUi } from '../context/UiContext'
import type { Item, Priority } from '../types'
import { friendlyError } from '../lib/pocketbase'
import { formatDate, formatMonth, todayISO } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { savingsForItem } from '../lib/planner'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { CategoryIcon, categoryList } from '../components/CategoryIcon'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'

type Filter = 'all' | 'saving' | 'ready' | 'bought'
type Sort = 'newest' | 'price-desc' | 'price-asc' | 'priority' | 'target'
const priorityOrder: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

const filters: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'Everything' },
  { value: 'saving', label: 'Saving' },
  { value: 'ready', label: 'Ready' },
  { value: 'bought', label: 'Bought' },
]

export function Wishlist() {
  const { items, savings, settings } = useApp()
  const { openAddItem } = useUi()
  const [filter, setFilter] = useState<Filter>('all')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('newest')

  const active = items.filter((item) => item.status === 'planned')
  const totalCost = active.reduce((sum, item) => sum + item.price, 0)
  const totalSaved = active.reduce((sum, item) => sum + savingsForItem(savings, item.id), 0)
  const readyCount = active.filter(
    (item) => savingsForItem(savings, item.id) >= item.price,
  ).length

  const visible = useMemo(() => {
    let list = items.filter((item) => {
      if (filter === 'bought') return item.status === 'purchased'
      if (item.status === 'purchased') return false
      const saved = savingsForItem(savings, item.id)
      if (filter === 'ready') return saved >= item.price
      if (filter === 'saving') return saved > 0 && saved < item.price
      return true
    })
    if (category !== 'all') list = list.filter((item) => item.category === category)
    if (query.trim()) {
      const value = query.trim().toLowerCase()
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(value) ||
          item.category.toLowerCase().includes(value) ||
          item.notes.toLowerCase().includes(value),
      )
    }
    return [...list].sort((a, b) => {
      if (sort === 'price-desc') return b.price - a.price
      if (sort === 'price-asc') return a.price - b.price
      if (sort === 'priority') return priorityOrder[a.priority] - priorityOrder[b.priority]
      if (sort === 'target') {
        const aTarget = a.targetMonth ?? '9999-12'
        const bTarget = b.targetMonth ?? '9999-12'
        return aTarget.localeCompare(bTarget)
      }
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [items, savings, filter, category, query, sort])

  const categoriesInUse = [...new Set(items.map((item) => item.category))]
  const activeFilterLabel = filters.find((entry) => entry.value === filter)?.label ?? 'Everything'

  return (
    <div className="page wishlist-page">
      <PageHeader
        eyebrow="The want list"
        title={
          <>
            Things worth <em>waiting for.</em>
          </>
        }
        description="A home for every maybe, someday, and absolutely-one-day. Add a price and a little intention."
        actions={
          <button className="button primary" type="button" onClick={openAddItem}>
            <Plus size={17} /> Add something
          </button>
        }
      />

      {items.length > 0 && (
        <div className="summary-ribbon">
          <div className="summary-ribbon-main">
            <span className="mini-label">Open wishlist</span>
            <strong>{formatMoney(totalCost, settings.currency)}</strong>
            <span>
              across {active.length} {active.length === 1 ? 'thing' : 'things'}
            </span>
          </div>
          <div className="summary-ribbon-stats">
            <span>
              <strong>{formatMoney(totalSaved, settings.currency)}</strong> saved
            </span>
            <span>
              <strong>{readyCount}</strong> ready
            </span>
            <span>
              <strong>{items.length - active.length}</strong> bought
            </span>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="A blank page, full of possibility."
          description="Start with the thing you think about most. A chair, a trip, a very good pair of boots — it all belongs here."
          action={
            <button className="button primary" type="button" onClick={openAddItem}>
              <Plus size={16} /> Add your first thing
            </button>
          }
        />
      ) : (
        <>
          <div className="toolbar">
            <div className="filter-tabs" role="tablist" aria-label="Filter wishlist">
              {filters.map((entry) => (
                <button
                  type="button"
                  key={entry.value}
                  role="tab"
                  aria-selected={filter === entry.value}
                  className={`filter-tab ${filter === entry.value ? 'active' : ''}`}
                  onClick={() => setFilter(entry.value)}
                >
                  {entry.label}
                  {entry.value === 'ready' && readyCount > 0 && (
                    <span className="tab-count">{readyCount}</span>
                  )}
                </button>
              ))}
            </div>
            <div className="toolbar-right">
              <label className="search-box">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search your list"
                  aria-label="Search wishlist"
                />
              </label>
              <label className="select-wrap" aria-label="Filter by category">
                <SlidersHorizontal size={15} />
                <select value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="all">All categories</option>
                  {categoryList
                    .filter((value) => categoriesInUse.includes(value))
                    .map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                </select>
              </label>
              <label className="select-wrap" aria-label="Sort wishlist">
                <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                  <option value="newest">Newest first</option>
                  <option value="priority">Priority</option>
                  <option value="target">Soonest target</option>
                  <option value="price-desc">Price: high to low</option>
                  <option value="price-asc">Price: low to high</option>
                </select>
              </label>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="no-results">
              <h3>No {activeFilterLabel.toLowerCase()} things here.</h3>
              <p>Try another filter, or add something new to the list.</p>
              <button className="button ghost" type="button" onClick={() => { setFilter('all'); setCategory('all'); setQuery('') }}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="item-grid">
              {visible.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function ItemCard({ item }: { item: Item }) {
  const { savings, settings, markPurchased, reopenItem, deleteItem } = useApp()
  const { toast } = useToast()
  const { openEditItem, openSaving } = useUi()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirm, setConfirm] = useState<'buy' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const saved = savingsForItem(savings, item.id)
  const percent = Math.min(100, Math.round((saved / Math.max(1, item.price)) * 100))
  const ready = item.status === 'planned' && saved >= item.price
  const purchased = item.status === 'purchased'
  const contributionCount = savings.filter((entry) => entry.itemId === item.id).length
  const currency = settings.currency
  const safeUrl = /^https?:\/\//i.test(item.url) ? item.url : ''

  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [menuOpen])

  async function handleBuy() {
    setBusy(true)
    try {
      await markPurchased(item.id)
      toast(`${item.name} marked as bought. Enjoy it.`)
      setConfirm(null)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    setBusy(true)
    try {
      await deleteItem(item.id)
      toast('Removed from your list.')
      setConfirm(null)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleReopen() {
    setBusy(true)
    try {
      await reopenItem(item.id)
      toast(`${item.name} moved back to the wishlist.`)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <article className={`item-card ${purchased ? 'is-purchased' : ''} ${ready ? 'is-ready' : ''}`}>
        <div className="item-card-top">
          <div className="item-badges">
            <CategoryIcon category={item.category} />
            <span className="category-label">{item.category}</span>
          </div>
          <div className="item-card-controls">
            {!purchased ? (
              <span className={`priority-pill priority-${item.priority}`}>{item.priority}</span>
            ) : (
              <span className="purchased-pill">Bought</span>
            )}
            <div className="menu-wrap" ref={menuRef}>
              <button
                className="icon-button subtle small"
                type="button"
                aria-label={`More options for ${item.name}`}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <MoreHorizontal size={18} />
              </button>
              {menuOpen && (
                <div className="menu-popover" role="menu">
                  <button type="button" onClick={() => { setMenuOpen(false); openEditItem(item) }}>
                    <Pencil size={15} /> Edit details
                  </button>
                  {purchased ? (
                    <button type="button" onClick={() => { setMenuOpen(false); void handleReopen() }}>
                      <Undo2 size={15} /> Move back to list
                    </button>
                  ) : (
                    <button type="button" onClick={() => { setMenuOpen(false); setConfirm('buy') }}>
                      <Check size={15} /> Mark as bought
                    </button>
                  )}
                  <button className="danger" type="button" onClick={() => { setMenuOpen(false); setConfirm('delete') }}>
                    <Trash2 size={15} /> Remove
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="item-card-title">
          <h3>{item.name}</h3>
          <span className="item-price">{formatMoney(item.price, currency)}</span>
        </div>

        {item.notes ? (
          <p className="item-notes">{item.notes}</p>
        ) : (
          <p className="item-notes muted">No notes. Sometimes the wanting is enough.</p>
        )}

        <div className="item-meta">
          {item.targetMonth && (
            <span className="item-meta-chip">
              <CalendarMini /> {formatMonth(item.targetMonth)}
            </span>
          )}
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noreferrer"
              className="item-meta-chip link"
              onClick={(event) => event.stopPropagation()}
            >
              <Link2 size={12} /> Link <ExternalLink size={11} />
            </a>
          )}
          {purchased && item.purchasedOn && (
            <span className="item-meta-chip">Bought {formatDate(item.purchasedOn)}</span>
          )}
          {!purchased && item.targetMonth && saved < item.price && (
            <span className={`target-hint ${ready ? 'ready' : ''}`}>
              {ready ? 'Target reached' : `${formatMoney(Math.max(0, item.price - saved), currency)} to go`}
            </span>
          )}
        </div>

        <div className="item-progress">
          <div className="item-progress-labels">
            <span>{formatMoney(saved, currency)} saved</span>
            <strong>{percent}%</strong>
          </div>
          <ProgressBar value={saved} max={item.price} tone={purchased ? 'orange' : ready ? 'lime' : 'green'} label={`${item.name} progress`} />
        </div>

        <div className="item-card-footer">
          {purchased ? (
            <>
              <span className="item-footer-note">
                {contributionCount > 0
                  ? `${contributionCount} contribution${contributionCount === 1 ? '' : 's'} over time`
                  : 'Bought without a savings trail'}
              </span>
              <button className="button ghost small" type="button" onClick={() => void handleReopen()} disabled={busy}>
                <Undo2 size={14} /> Reopen
              </button>
            </>
          ) : ready ? (
            <>
              <span className="item-footer-note ready-note">
                <Sparkles size={14} /> Ready when you are
              </span>
              <button className="button primary small" type="button" onClick={() => setConfirm('buy')}>
                <Check size={14} /> Mark bought
              </button>
            </>
          ) : (
            <>
              <button className="button soft small" type="button" onClick={() => openSaving(item.id)}>
                <Wallet size={14} /> Add savings
              </button>
              <button className="text-link small" type="button" onClick={() => openSaving(item.id)}>
                {formatMoney(Math.max(0, item.price - saved), currency)} to go <ArrowRight size={13} />
              </button>
            </>
          )}
        </div>
      </article>

      <ConfirmDialog
        open={confirm === 'buy'}
        title={`Mark “${item.name}” as bought?`}
        description={
          saved >= item.price
            ? `You saved the full ${formatMoney(item.price, currency)}. It will move into your bought history.`
            : `You have saved ${formatMoney(saved, currency)} of ${formatMoney(item.price, currency)}. It will move into your bought history, and the rest will count as a normal purchase.`
        }
        confirmLabel="Yes, it is mine"
        onConfirm={() => void handleBuy()}
        onClose={() => setConfirm(null)}
        busy={busy}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        tone="danger"
        title={`Remove “${item.name}”?`}
        description={
          contributionCount > 0
            ? `This also removes ${contributionCount} savings contribution${contributionCount === 1 ? '' : 's'} from its history. This cannot be undone.`
            : 'This cannot be undone.'
        }
        confirmLabel="Remove it"
        onConfirm={() => void handleDelete()}
        onClose={() => setConfirm(null)}
        busy={busy}
      />
      {purchased && item.purchasedOn === todayISO() && (
        <span className="sr-only">Purchased today</span>
      )}
    </>
  )
}

function CalendarMini() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.25" y="3.25" width="11.5" height="10.5" rx="2" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5 1.75V4M11 1.75V4M2.25 6.25h11.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}
