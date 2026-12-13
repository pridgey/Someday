import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  ExternalLink,
  FolderInput,
  Gift,
  Lock,
  MoreHorizontal,
  Pencil,
  PiggyBank,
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
import type { Item, List, Priority } from '../types'
import { friendlyError, itemImageSrc } from '../lib/pocketbase'
import { formatDate, formatMonth } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { savingsForItem } from '../lib/planner'
import { storeName } from '../lib/stores'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { CategoryIcon, categoryList } from '../components/CategoryIcon'
import { EmptyState } from '../components/EmptyState'
import { PRIORITY_LABELS } from '../components/ItemForm'
import { DeleteListDialog, ListNameDialog } from '../components/ListDialogs'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'

type Filter = 'wanted' | 'saving' | 'private' | 'got'
type Sort = 'newest' | 'price-desc' | 'price-asc' | 'priority' | 'target'
const priorityOrder: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

const filters: Array<{ value: Filter; label: string }> = [
  { value: 'wanted', label: 'Wanted' },
  { value: 'saving', label: 'Saving for' },
  { value: 'private', label: 'Private' },
  { value: 'got', label: 'Got it' },
]

export function Wants() {
  const { listId } = useParams()
  const { items, lists, settings } = useApp()
  const { openAddItem } = useUi()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('wanted')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const [dialog, setDialog] = useState<'new' | 'rename' | 'delete' | null>(null)

  const list = listId ? lists.find((entry) => entry.id === listId) : undefined
  const listNames = useMemo(() => new Map(lists.map((entry) => [entry.id, entry.name])), [lists])
  const scoped = useMemo(
    () => (list ? items.filter((item) => item.listId === list.id) : items),
    [items, list],
  )

  const open = scoped.filter((item) => item.status === 'planned')
  const totalCost = open.reduce((sum, item) => sum + item.price, 0)
  const counts: Record<Filter, number> = {
    wanted: open.length,
    saving: open.filter((item) => item.saving).length,
    private: open.filter((item) => item.private).length,
    got: scoped.length - open.length,
  }

  const visible = useMemo(() => {
    let rows = scoped.filter((item) => {
      if (filter === 'got') return item.status !== 'planned'
      if (item.status !== 'planned') return false
      if (filter === 'saving') return item.saving
      if (filter === 'private') return item.private
      return true
    })
    if (category !== 'all') rows = rows.filter((item) => item.category === category)
    if (query.trim()) {
      const value = query.trim().toLowerCase()
      rows = rows.filter((item) =>
        [item.name, item.category, item.notes, item.details].some((text) => text.toLowerCase().includes(value)),
      )
    }
    return [...rows].sort((a, b) => {
      if (sort === 'price-desc') return b.price - a.price
      if (sort === 'price-asc') return a.price - b.price
      if (sort === 'priority') return priorityOrder[a.priority] - priorityOrder[b.priority]
      if (sort === 'target') return (a.targetMonth ?? '9999-12').localeCompare(b.targetMonth ?? '9999-12')
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [scoped, filter, category, query, sort])

  // A deleted list (here or on another device) sends you back to everything.
  if (listId && !list) return <Navigate to="/app/wants" replace />

  const categoriesInUse = [...new Set(scoped.map((item) => item.category))]
  const clearFilters = () => {
    setFilter('wanted')
    setCategory('all')
    setQuery('')
  }

  return (
    <div className="page wishlist-page">
      <PageHeader
        eyebrow={list ? 'List' : 'Your wants'}
        title={
          list ? (
            <>{list.name}</>
          ) : (
            <>
              Things worth <em>waiting for.</em>
            </>
          )
        }
        description={
          list
            ? `${open.length} thing${open.length === 1 ? '' : 's'} you want in this list.`
            : 'Everything you want, across all your lists.'
        }
        actions={
          <div className="page-header-buttons">
            {list && (
              <>
                <button className="button ghost small" type="button" onClick={() => setDialog('rename')}>
                  <Pencil size={14} /> Rename
                </button>
                <button className="button ghost small danger-text" type="button" onClick={() => setDialog('delete')}>
                  <Trash2 size={14} /> Delete
                </button>
              </>
            )}
            <button className="button primary" type="button" onClick={() => openAddItem(list?.id)}>
              <Plus size={17} /> Add something
            </button>
          </div>
        }
      />

      <nav className="list-chips" aria-label="Lists">
        <Link className={`list-chip ${!list ? 'active' : ''}`} to="/app/wants">
          All wants
        </Link>
        {lists.map((entry) => (
          <Link
            key={entry.id}
            className={`list-chip ${list?.id === entry.id ? 'active' : ''}`}
            to={`/app/lists/${entry.id}`}
          >
            {entry.name}
            <span>{items.filter((item) => item.listId === entry.id && item.status === 'planned').length}</span>
          </Link>
        ))}
        <button className="list-chip add" type="button" onClick={() => setDialog('new')}>
          <Plus size={13} /> New list
        </button>
      </nav>

      {scoped.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title={list ? `Nothing in ${list.name} yet.` : 'A blank page, full of possibility.'}
          description="Start with the thing you think about most. A chair, a trip, a very good pair of boots — it all belongs here."
          action={
            <button className="button primary" type="button" onClick={() => openAddItem(list?.id)}>
              <Plus size={16} /> Add something
            </button>
          }
        />
      ) : (
        <>
          <div className="summary-ribbon">
            <div className="summary-ribbon-main">
              <span className="mini-label">{list ? list.name : 'All wants'}</span>
              <strong>{formatMoney(totalCost, settings.currency)}</strong>
              <span>
                across {open.length} {open.length === 1 ? 'thing' : 'things'}
              </span>
            </div>
            <div className="summary-ribbon-stats">
              <span>
                <strong>{counts.saving}</strong> saving for
              </span>
              <span>
                <strong>{counts.private}</strong> private
              </span>
              <span>
                <strong>{counts.got}</strong> got
              </span>
            </div>
          </div>

          <div className="toolbar">
            <div className="filter-tabs" role="tablist" aria-label="Filter wants">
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
                  {counts[entry.value] > 0 && <span className="tab-count">{counts[entry.value]}</span>}
                </button>
              ))}
            </div>
            <div className="toolbar-right">
              <label className="search-box">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search"
                  aria-label="Search wants"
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
              <label className="select-wrap" aria-label="Sort wants">
                <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                  <option value="newest">Newest first</option>
                  <option value="priority">Most wanted</option>
                  <option value="target">Soonest target</option>
                  <option value="price-desc">Price: high to low</option>
                  <option value="price-asc">Price: low to high</option>
                </select>
              </label>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="no-results">
              <h3>Nothing matches.</h3>
              <p>Try another filter, or add something new.</p>
              <button className="button ghost" type="button" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="item-grid">
              {visible.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  listName={list ? undefined : listNames.get(item.listId)}
                  lists={lists}
                />
              ))}
            </div>
          )}
        </>
      )}

      {dialog === 'new' && (
        <ListNameDialog onClose={() => setDialog(null)} onSaved={(created) => navigate(`/app/lists/${created.id}`)} />
      )}
      {dialog === 'rename' && list && <ListNameDialog list={list} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && list && (
        <DeleteListDialog list={list} onClose={() => setDialog(null)} onDeleted={() => navigate('/app/wants')} />
      )}
    </div>
  )
}

function ItemCard({ item, listName, lists }: { item: Item; listName?: string; lists: List[] }) {
  const { savings, settings, markPurchased, markReceived, reopenItem, deleteItem, updateItem } = useApp()
  const { toast } = useToast()
  const { openEditItem, openSaving } = useUi()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirm, setConfirm] = useState<'buy' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const saved = savingsForItem(savings, item.id)
  const percent = Math.min(100, Math.round((saved / Math.max(1, item.price)) * 100))
  const got = item.status !== 'planned'
  const ready = !got && item.saving && saved >= item.price
  const contributionCount = savings.filter((entry) => entry.itemId === item.id).length
  const currency = settings.currency
  const imageSrc = itemImageSrc(item)
  const [failedSrc, setFailedSrc] = useState('')
  // A photo URL that no longer loads shouldn't leave a broken box on the card.
  const image = imageSrc && imageSrc !== failedSrc ? imageSrc : ''
  const otherLists = lists.filter((entry) => entry.id !== item.listId)

  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [menuOpen])

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true)
    try {
      await action()
      toast(message)
      setConfirm(null)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const menuAction = (action: () => void) => () => {
    setMenuOpen(false)
    action()
  }

  return (
    <>
      <article className={`item-card ${got ? 'is-purchased' : ''} ${ready ? 'is-ready' : ''} ${image ? 'has-photo' : ''}`}>
        {image && (
          <div className="item-photo">
            <img src={image} alt="" loading="lazy" onError={() => setFailedSrc(image)} />
          </div>
        )}
        <div className="item-card-top">
          <div className="item-badges">
            <CategoryIcon category={item.category} />
            <span className="category-label">{listName ?? item.category}</span>
          </div>
          <div className="item-card-controls">
            {got ? (
              <span className="purchased-pill">{item.status === 'received' ? 'Gifted' : 'Bought'}</span>
            ) : (
              <span className={`priority-pill priority-${item.priority}`}>{PRIORITY_LABELS[item.priority]}</span>
            )}
            <div className="menu-wrap" ref={menuRef}>
              <button
                className="icon-button subtle small"
                type="button"
                aria-label={`More options for ${item.name}`}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((value) => !value)}
              >
                <MoreHorizontal size={18} />
              </button>
              {menuOpen && (
                <div className="menu-popover" role="menu">
                  <button type="button" role="menuitem" onClick={menuAction(() => openEditItem(item))}>
                    <Pencil size={15} /> Edit details
                  </button>
                  {got ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={menuAction(() => void run(() => reopenItem(item.id), `${item.name} is back on your list.`))}
                    >
                      <Undo2 size={15} /> Move back to wants
                    </button>
                  ) : (
                    <>
                      <button type="button" role="menuitem" onClick={menuAction(() => setConfirm('buy'))}>
                        <Check size={15} /> I bought it
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={menuAction(() => void run(() => markReceived(item.id), `Lucky you. ${item.name} is marked as a gift.`))}
                      >
                        <Gift size={15} /> I got it as a gift
                      </button>
                    </>
                  )}
                  {otherLists.length > 0 && (
                    <div className="menu-section" role="group" aria-label="Move to list">
                      <span className="menu-section-label">
                        <FolderInput size={13} /> Move to
                      </span>
                      {otherLists.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          role="menuitem"
                          onClick={menuAction(
                            () => void run(() => updateItem(item.id, { listId: entry.id }), `Moved to ${entry.name}.`),
                          )}
                        >
                          {entry.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <button className="danger" type="button" role="menuitem" onClick={menuAction(() => setConfirm('delete'))}>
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

        {item.details ? (
          <p className="item-notes">
            <Gift size={13} className="inline-icon" /> {item.details}
          </p>
        ) : item.notes ? (
          <p className="item-notes">{item.notes}</p>
        ) : null}

        <div className="item-meta">
          {item.saving && !got && (
            <span className="item-flag saving">
              <PiggyBank size={12} /> Saving
            </span>
          )}
          {item.private && (
            <span className="item-flag private">
              <Lock size={11} /> Private
            </span>
          )}
          {item.saving && item.targetMonth && !got && (
            <span className="item-meta-chip">{formatMonth(item.targetMonth)}</span>
          )}
          {item.links.map((link) => (
            <a
              key={link}
              href={link}
              target="_blank"
              rel="noreferrer noopener"
              className="item-meta-chip link"
            >
              {storeName(link)} <ExternalLink size={11} />
            </a>
          ))}
          {got && item.purchasedOn && (
            <span className="item-meta-chip">
              {item.status === 'received' ? 'Received' : 'Bought'} {formatDate(item.purchasedOn)}
            </span>
          )}
        </div>

        {item.saving && (
          <div className="item-progress">
            <div className="item-progress-labels">
              <span>{formatMoney(saved, currency)} saved</span>
              <strong>{percent}%</strong>
            </div>
            <ProgressBar value={saved} max={item.price} tone={got ? 'orange' : ready ? 'lime' : 'green'} label={`${item.name} progress`} />
          </div>
        )}

        <div className="item-card-footer">
          {got ? (
            <>
              <span className="item-footer-note">
                {item.status === 'received' ? 'A gift — nice.' : contributionCount > 0 ? `${contributionCount} contribution${contributionCount === 1 ? '' : 's'} over time` : 'Bought'}
              </span>
              <button
                className="button ghost small"
                type="button"
                onClick={() => void run(() => reopenItem(item.id), `${item.name} is back on your list.`)}
                disabled={busy}
              >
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
          ) : item.saving ? (
            <>
              <button className="button soft small" type="button" onClick={() => openSaving(item.id)}>
                <Wallet size={14} /> Add savings
              </button>
              <button className="text-link small" type="button" onClick={() => openSaving(item.id)}>
                {formatMoney(Math.max(0, item.price - saved), currency)} to go <ArrowRight size={13} />
              </button>
            </>
          ) : (
            <>
              <span className="item-footer-note">{item.private ? 'Only you can see this.' : 'Can appear on gift links.'}</span>
              <button
                className="button ghost small"
                type="button"
                onClick={() => void run(() => updateItem(item.id, { saving: true }), `Saving for ${item.name}.`)}
                disabled={busy}
              >
                <PiggyBank size={14} /> Save for it
              </button>
            </>
          )}
        </div>
      </article>

      <ConfirmDialog
        open={confirm === 'buy'}
        title={`Mark “${item.name}” as bought?`}
        description={
          !item.saving
            ? 'It moves to “Got it” and off your gift links.'
            : saved >= item.price
              ? `You saved the full ${formatMoney(item.price, currency)}. It moves to “Got it”.`
              : `You’ve saved ${formatMoney(saved, currency)} of ${formatMoney(item.price, currency)}. It moves to “Got it”, and the rest counts as a normal purchase.`
        }
        confirmLabel="Yes, it’s mine"
        onConfirm={() => void run(() => markPurchased(item.id), `${item.name} marked as bought. Enjoy it.`)}
        onClose={() => setConfirm(null)}
        busy={busy}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        tone="danger"
        title={`Remove “${item.name}”?`}
        description={
          contributionCount > 0
            ? `This also removes ${contributionCount} savings contribution${contributionCount === 1 ? '' : 's'}. This can’t be undone.`
            : 'This can’t be undone.'
        }
        confirmLabel="Remove it"
        onConfirm={() => void run(() => deleteItem(item.id), 'Removed from your list.')}
        onClose={() => setConfirm(null)}
        busy={busy}
      />
    </>
  )
}
