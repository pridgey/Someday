import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Compass,
  Gift,
  Layers,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useUi } from '../context/UiContext'
import type { Item } from '../types'
import { formatMonth, formatShortDate, greeting } from '../lib/dates'
import { itemImageSrc } from '../lib/pocketbase'
import { formatMoney } from '../lib/money'
import { buildPlan, isSavingFor } from '../lib/planner'
import { CategoryIcon } from '../components/CategoryIcon'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'

const dateLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}).format(new Date())

export function Dashboard() {
  const { items, lists, savings, settings } = useApp()
  const { openAddItem, openSaving } = useUi()
  const currency = settings.currency
  const plan = useMemo(
    () => buildPlan(items, savings, settings.monthlyBudget, settings.strategy),
    [items, savings, settings.monthlyBudget, settings.strategy],
  )

  const wasEmpty = useRef(items.length === 0)

  useEffect(() => {
    if (wasEmpty.current && items.length > 0) {
      requestAnimationFrame(() => window.scrollTo(0, 0))
    }
    wasEmpty.current = items.length === 0
  }, [items.length])

  const savingFor = items.filter(isSavingFor)
  const percentSaved = plan.totalCost > 0 ? Math.min(100, (plan.totalSaved / plan.totalCost) * 100) : 0
  const recentSavings = [...savings]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4)
  const recentlyAdded = items
    .filter((item) => item.status === 'planned')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)

  if (items.length === 0) {
    return <DashboardWelcome onAdd={() => openAddItem()} />
  }

  return (
    <div className="page dashboard-page">
      <PageHeader
        eyebrow={dateLabel}
        title={
          <>
            {greeting()}
            {settings.name ? `, ${settings.name}` : ''}.
          </>
        }
        description="Everything you want, and a slow, steady route to the big ones."
        actions={
          <button className="button primary" type="button" onClick={() => openAddItem()}>
            <Plus size={17} /> Add something
          </button>
        }
      />

      {savingFor.length > 0 ? (
        <div className="dashboard-hero-grid">
          <section className="hero-card">
            <div className="hero-decoration" aria-hidden="true">
              <span className="hero-orbit orbit-a" />
              <span className="hero-orbit orbit-b" />
              <span className="hero-orbit orbit-c" />
              <span className="hero-sun" />
            </div>
            <div className="hero-content">
              <p className="eyebrow light">Your someday fund</p>
              <div className="hero-number">{formatMoney(plan.totalSaved, currency)}</div>
              <p className="hero-sub">
                set aside for {savingFor.length} {savingFor.length === 1 ? 'thing' : 'things'} ·{' '}
                {formatMoney(plan.totalCost, currency)} total
              </p>
              <div className="hero-progress">
                <ProgressBar value={plan.totalSaved} max={plan.totalCost} tone="lime" label="Savings funded" />
                <span>{Math.round(percentSaved)}%</span>
              </div>
              <div className="hero-stats">
                <div>
                  <span className="hero-stat-label">Still to save</span>
                  <strong>{formatMoney(plan.totalRemaining, currency)}</strong>
                </div>
                <div>
                  <span className="hero-stat-label">Ready to buy</span>
                  <strong>{plan.readyItems.length}</strong>
                </div>
                <div>
                  <span className="hero-stat-label">Set aside monthly</span>
                  <strong>{formatMoney(settings.monthlyBudget, currency)}</strong>
                </div>
              </div>
            </div>
          </section>

          <section className="snapshot-card">
            <div className="card-topline">
              <span className="mini-label">
                <Compass size={14} /> The gentle plan
              </span>
              <Link className="text-link" to="/app/savings">
                Savings <ArrowRight size={14} />
              </Link>
            </div>
            <div className="snapshot-headline">
              {settings.monthlyBudget > 0 ? (
                <>
                  <span className="snapshot-prefix">Saving</span>
                  <strong>{formatMoney(settings.monthlyBudget, currency)}</strong>
                  <span className="snapshot-suffix">/ month</span>
                </>
              ) : (
                <>
                  <span className="snapshot-prefix">No monthly</span>
                  <strong>amount</strong>
                  <span className="snapshot-suffix">yet</span>
                </>
              )}
            </div>
            <p className="snapshot-copy">
              {settings.monthlyBudget <= 0
                ? 'Set a monthly amount and we’ll turn what you’re saving for into a loose plan.'
                : plan.allFunded && plan.completionMonth
                  ? `At this pace, everything you’re saving for is covered by ${formatMonth(plan.completionMonth)}.`
                  : plan.focusItem
                    ? `${plan.focusItem.item.name} is first in line.`
                    : 'Your plan is ready for a monthly amount.'}
            </p>
            <div className="snapshot-route">
              <span className="route-dot done" />
              <span className="route-line" />
              <span className={`route-dot ${settings.monthlyBudget > 0 ? 'active' : ''}`} />
              <span className="route-line" />
              <span className={`route-dot ${plan.allFunded ? 'done' : ''}`} />
            </div>
            <div className="snapshot-route-labels">
              <span>Today</span>
              <span>{plan.completionMonth ? formatMonth(plan.completionMonth) : 'Someday'}</span>
            </div>
            <div className="snapshot-footer">
              {plan.monthlyRequiredByTargets > 0 ? (
                <div className="snapshot-note">
                  <Target size={15} />
                  {plan.monthlyRequiredByTargets > settings.monthlyBudget ? (
                    <span>
                      <strong>{formatMoney(plan.monthlyRequiredByTargets, currency)}/mo</strong> needed for your
                      target dates
                    </span>
                  ) : (
                    <span>Target dates covered at this pace</span>
                  )}
                </div>
              ) : (
                <div className="snapshot-note">
                  <CalendarDays size={15} />
                  <span>No target dates. Just a comfortable pace.</span>
                </div>
              )}
              <button className="button dark small" type="button" onClick={() => openSaving()}>
                <Wallet size={14} /> Add savings
              </button>
            </div>
          </section>
        </div>
      ) : (
        <section className="savings-invite card">
          <PiggyBank size={22} />
          <div>
            <strong>Saving up for something yourself?</strong>
            <span>Switch on “Saving for this” on any want and it gets a monthly plan.</span>
          </div>
          <Link className="button ghost small" to="/app/wants">
            Choose one <ArrowRight size={14} />
          </Link>
        </section>
      )}

      <section className="home-lists" aria-labelledby="home-lists-title">
        <div className="card-topline">
          <span className="mini-label" id="home-lists-title">
            <Layers size={14} /> Your lists
          </span>
          <Link className="text-link" to="/app/wants">
            All wants <ArrowRight size={14} />
          </Link>
        </div>
        <div className="list-tiles">
          {lists.map((list) => {
            const open = items.filter((item) => item.listId === list.id && item.status === 'planned')
            const total = open.reduce((sum, item) => sum + item.price, 0)
            return (
              <Link className="list-tile card" to={`/app/lists/${list.id}`} key={list.id}>
                <div className="list-tile-thumbs" aria-hidden="true">
                  {open.slice(0, 3).map((item) => (
                    <Thumb key={item.id} item={item} />
                  ))}
                </div>
                <strong>{list.name}</strong>
                <span>
                  {open.length === 0
                    ? 'Nothing yet'
                    : `${open.length} ${open.length === 1 ? 'want' : 'wants'} · ${formatMoney(total, currency)}`}
                </span>
              </Link>
            )
          })}
          <Link className="list-tile gift-tile" to="/app/share">
            <Gift size={20} />
            <strong>Make a gift link</strong>
            <span>For birthdays, holidays, “what do you want?”</span>
          </Link>
        </div>
      </section>

      <div className="dashboard-row lower">
        <section className="card list-preview">
          <div className="card-topline">
            <span className="mini-label">
              <Clock3 size={14} /> Recently added
            </span>
          </div>
          <div className="preview-stack">
            {recentlyAdded.length === 0 ? (
              <div className="preview-note">Everything on your list has been bought or gifted.</div>
            ) : (
              recentlyAdded.map((item) => (
                <Link to={`/app/lists/${item.listId}`} className="preview-item" key={item.id}>
                  <Thumb item={item} />
                  <span className="preview-item-name">{item.name}</span>
                  <span className="preview-item-progress">
                    {lists.find((list) => list.id === item.listId)?.name ?? ''}
                  </span>
                  <span className="preview-item-price">{formatMoney(item.price, currency)}</span>
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="card activity-preview">
          <div className="card-topline">
            <span className="mini-label">
              <Sparkles size={14} /> Recent little wins
            </span>
            {recentSavings.length > 0 && (
              <Link className="text-link" to="/app/savings">
                Ledger <ArrowRight size={14} />
              </Link>
            )}
          </div>
          {recentSavings.length > 0 ? (
            <div className="activity-list compact">
              {recentSavings.map((entry) => {
                const item = items.find((candidate) => candidate.id === entry.itemId)
                if (!item) return null
                return (
                  <div className="activity-row" key={entry.id}>
                    <CategoryIcon category={item.category} size="small" />
                    <div className="activity-copy">
                      <strong>{item.name}</strong>
                      <span>
                        {formatShortDate(entry.date)}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </span>
                    </div>
                    <strong className="activity-amount">+{formatMoney(entry.amount, currency)}</strong>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="mini-empty">
              <p>
                {savingFor.length > 0
                  ? 'A first contribution is a lovely place to start.'
                  : 'Money you put aside for things will show up here.'}
              </p>
              {savingFor.length > 0 && (
                <button className="text-button" type="button" onClick={() => openSaving()}>
                  Add savings <ArrowRight size={14} />
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function Thumb({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false)
  const src = itemImageSrc(item)
  if (!src || failed) return <CategoryIcon category={item.category} size="small" />
  return <img className="thumb" src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
}

function DashboardWelcome({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="page welcome-page">
      <PageHeader
        eyebrow={dateLabel}
        title={
          <>
            Make room for the things
            <br />
            you actually <em>want.</em>
          </>
        }
        description="Someday keeps everything you want in one calm place, gives people an easy answer when they ask what to get you, and helps you save for the big ones."
        actions={
          <button className="button primary" type="button" onClick={onAdd}>
            <Plus size={17} /> Start your list
          </button>
        }
      />

      <div className="welcome-grid">
        <section className="welcome-visual">
          <div className="welcome-visual-card back-card" aria-hidden="true">
            <span className="welcome-chip">Travel</span>
            <p>Copenhagen in spring</p>
            <span className="welcome-price">$1,800</span>
          </div>
          <div className="welcome-visual-card main-card">
            <div className="welcome-card-top">
              <span className="welcome-chip tech">Tech</span>
              <span className="welcome-pill">62% saved</span>
            </div>
            <p>MacBook Pro 14&quot;</p>
            <span className="welcome-price">$2,499</span>
            <span className="welcome-progress">
              <span style={{ width: '62%' }} />
            </span>
            <span className="welcome-caption">$1,549 to go · covered by March</span>
          </div>
          <div className="welcome-sun" aria-hidden="true" />
          <span className="welcome-stamp">Someday<br />is a plan.</span>
        </section>

        <section className="welcome-side">
          <div className="welcome-steps">
            <div className="welcome-step">
              <span>01</span>
              <div>
                <h3>List the things</h3>
                <p>Big or small, in lists of your own. Add where to buy them while you’re at it.</p>
              </div>
            </div>
            <div className="welcome-step">
              <span>02</span>
              <div>
                <h3>Send a gift link</h3>
                <p>Pick lists and a price limit. People can say what they’re getting — you won’t see.</p>
              </div>
            </div>
            <div className="welcome-step">
              <span>03</span>
              <div>
                <h3>Save for the big ones</h3>
                <p>Name a monthly amount and watch the things you’re buying yourself get closer.</p>
              </div>
            </div>
          </div>
          <div className="welcome-actions">
            <button className="button primary" type="button" onClick={onAdd}>
              <Plus size={16} /> Add your first thing
            </button>
          </div>
          <p className="welcome-fineprint">Saved to your account and synced across your devices.</p>
        </section>
      </div>
    </div>
  )
}
