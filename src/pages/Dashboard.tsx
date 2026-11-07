import { useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  Compass,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useUi } from '../context/UiContext'
import { currentMonthKey, formatMonth, formatShortDate, greeting, relativeMonthLabel } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { buildPlan, savingsForItem } from '../lib/planner'
import { CategoryIcon } from '../components/CategoryIcon'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'

const dateLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}).format(new Date())

export function Dashboard() {
  const { items, savings, settings, loadSample, mode } = useApp()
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

  const activeItems = items.filter((item) => item.status === 'planned')
  const purchasedItems = items.filter((item) => item.status === 'purchased')
  const percentSaved = plan.totalCost > 0 ? Math.min(100, (plan.totalSaved / plan.totalCost) * 100) : 0
  const nextUp = plan.readyItems[0] ?? plan.focusItem
  const recentSavings = [...savings]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4)
  const upcoming = plan.timeline.filter((event) => event.month > currentMonthKey()).slice(0, 3)

  if (items.length === 0) {
    return <DashboardWelcome onAdd={openAddItem} onSample={loadSample} />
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
        description="A slow, steady route to the things you actually want."
        actions={
          <button className="button primary" type="button" onClick={openAddItem}>
            <Plus size={17} /> Add something
          </button>
        }
      />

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
              set aside for {activeItems.length} {activeItems.length === 1 ? 'thing' : 'things'} ·{' '}
              {formatMoney(plan.totalCost, currency)} total
            </p>
            <div className="hero-progress">
              <ProgressBar value={plan.totalSaved} max={plan.totalCost} tone="lime" label="Wishlist funded" />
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
            <Link className="text-link" to="/plan">
              Open plan <ArrowRight size={14} />
            </Link>
          </div>

          {activeItems.length === 0 ? (
            <div className="snapshot-empty">
              <Sparkles size={24} />
              <h3>Everything is bought.</h3>
              <p>Add something new when the next want comes along.</p>
              <button className="button primary small" type="button" onClick={openAddItem}>
                <Plus size={15} /> Add something
              </button>
            </div>
          ) : (
            <>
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
                  ? 'Set aside a monthly amount and we will turn this list into a loose plan.'
                  : plan.allFunded && plan.completionMonth
                    ? `At this pace, everything on your list is covered by ${formatMonth(plan.completionMonth)}.`
                    : plan.focusItem
                      ? `${plan.focusItem.item.name} is first in line. Choose a bigger monthly amount to move the whole list along faster.`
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
                        <strong>{formatMoney(plan.monthlyRequiredByTargets, currency)}/mo</strong>{' '}
                        needed for your target dates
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
                <Link className="button dark small" to="/plan">
                  Adjust plan <ArrowRight size={14} />
                </Link>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="dashboard-row">
        <section className="card next-up-card">
          <div className="card-topline">
            <span className="mini-label">
              <TrendingUp size={14} /> Next in line
            </span>
            {nextUp && (
              <span className={`priority-pill priority-${nextUp.item.priority}`}>
                {nextUp.item.priority} priority
              </span>
            )}
          </div>

          {nextUp ? (
            <div className="next-up-body">
              <div className="next-up-main">
                <CategoryIcon category={nextUp.item.category} size="large" />
                <div className="next-up-copy">
                  <h2>{nextUp.item.name}</h2>
                  <p>
                    {nextUp.readyNow
                      ? 'Fully funded and waiting for you.'
                      : nextUp.item.notes || 'One foot in front of the other.'}
                  </p>
                  <div className="next-up-meta">
                    <span>{nextUp.item.category}</span>
                    {nextUp.item.targetMonth && (
                      <>
                        <span className="dot-sep">·</span>
                        <span>Target {formatMonth(nextUp.item.targetMonth)}</span>
                      </>
                    )}
                    {nextUp.fundedMonth && !nextUp.readyNow && (
                      <>
                        <span className="dot-sep">·</span>
                        <span>Covered {formatMonth(nextUp.fundedMonth)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="next-up-progress">
                <div className="next-up-progress-labels">
                  <span>{formatMoney(nextUp.savedCents, currency)} saved</span>
                  <strong>{formatMoney(nextUp.item.price, currency)}</strong>
                </div>
                <ProgressBar
                  value={nextUp.savedCents}
                  max={nextUp.item.price}
                  label={`${nextUp.item.name} progress`}
                />
                <div className="next-up-progress-meta">
                  <span>{formatMoney(nextUp.remainingCents, currency)} to go</span>
                  <span>{Math.round(Math.min(100, (nextUp.savedCents / nextUp.item.price) * 100))}%</span>
                </div>
              </div>

              <div className="next-up-actions">
                {nextUp.readyNow ? (
                  <Link className="button primary" to="/wishlist">
                    <CircleDollarSign size={16} /> Ready to buy
                  </Link>
                ) : (
                  <button
                    className="button primary"
                    type="button"
                    onClick={() => openSaving(nextUp.item.id)}
                  >
                    <Wallet size={16} /> Add savings
                  </button>
                )}
                <Link className="button ghost" to="/wishlist">
                  View details
                </Link>
              </div>
            </div>
          ) : (
            <div className="mini-empty">
              <p>Nothing left to save for. Add your next want when it finds you.</p>
              <button className="text-button" type="button" onClick={openAddItem}>
                Add something <ArrowRight size={14} />
              </button>
            </div>
          )}
        </section>

        <section className="card horizon-card">
          <div className="card-topline">
            <span className="mini-label">
              <Clock3 size={14} /> On the horizon
            </span>
            <Link className="text-link" to="/plan">
              Timeline <ArrowRight size={14} />
            </Link>
          </div>
          {upcoming.length > 0 ? (
            <div className="horizon-list">
              {upcoming.map((event) => (
                <div className="horizon-item" key={event.month}>
                  <div className="horizon-date">
                    <span>{formatMonth(event.month).split(' ')[0]}</span>
                    <strong>{formatMonth(event.month).split(' ')[1]}</strong>
                  </div>
                  <div className="horizon-items">
                    {event.items.slice(0, 2).map((entry) => (
                      <div className="horizon-item-line" key={entry.item.id}>
                        <span>{entry.item.name}</span>
                        <strong>{formatMoney(entry.item.price, currency)}</strong>
                      </div>
                    ))}
                    {event.items.length > 2 && (
                      <span className="horizon-more">+{event.items.length - 2} more</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mini-empty">
              <p>
                {settings.monthlyBudget > 0
                  ? 'Your next purchases will appear here once the plan has a little momentum.'
                  : 'Set a monthly amount to see when each thing arrives.'}
              </p>
              <Link className="text-button" to="/plan">
                Build the route <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>
      </div>

      <div className="dashboard-row lower">
        <section className="card activity-preview">
          <div className="card-topline">
            <span className="mini-label">
              <Sparkles size={14} /> Recent little wins
            </span>
            <Link className="text-link" to="/activity">
              All activity <ArrowRight size={14} />
            </Link>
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
                    <strong className="activity-amount">
                      +{formatMoney(entry.amount, currency)}
                    </strong>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="mini-empty">
              <p>A first contribution is a lovely place to start.</p>
              <button className="text-button" type="button" onClick={() => openSaving()}>
                Add savings <ArrowRight size={14} />
              </button>
            </div>
          )}
        </section>

        <section className="card list-preview">
          <div className="card-topline">
            <span className="mini-label">
              <Target size={14} /> Your list
            </span>
            <Link className="text-link" to="/wishlist">
              See all {items.length} <ArrowRight size={14} />
            </Link>
          </div>
          <div className="preview-stack">
            {activeItems.slice(0, 3).map((item) => {
              const saved = savingsForItem(savings, item.id)
              return (
                <Link to="/wishlist" className="preview-item" key={item.id}>
                  <CategoryIcon category={item.category} size="small" />
                  <span className="preview-item-name">{item.name}</span>
                  <span className="preview-item-progress">
                    {Math.round(Math.min(100, (saved / item.price) * 100))}%
                  </span>
                  <span className="preview-item-price">{formatMoney(item.price, currency)}</span>
                </Link>
              )
            })}
            <div className="preview-note">
              {purchasedItems.length > 0
                ? `${purchasedItems.length} thing${purchasedItems.length === 1 ? '' : 's'} already bought.`
                : `${activeItems.length} things, one small monthly habit.`}
            </div>
          </div>
        </section>
      </div>

      {mode === 'cloud' && (
        <p className="cloud-footnote">
          Saved quietly to PocketBase · {relativeMonthLabel(currentMonthKey())}
        </p>
      )}
    </div>
  )
}

function DashboardWelcome({
  onAdd,
  onSample,
}: {
  onAdd: () => void
  onSample: () => void
}) {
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
        description="Someday is a quiet wishlist with a savings plan underneath — so the things you dream about become things you can actually buy, one month at a time."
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
                <p>Big or small, practical or purely delightful. No judgment here.</p>
              </div>
            </div>
            <div className="welcome-step">
              <span>02</span>
              <div>
                <h3>Name a monthly amount</h3>
                <p>Even $25 counts. We will turn it into a loose, realistic route.</p>
              </div>
            </div>
            <div className="welcome-step">
              <span>03</span>
              <div>
                <h3>Watch it become possible</h3>
                <p>Log what you tuck away and see the finish line get closer.</p>
              </div>
            </div>
          </div>
          <div className="welcome-actions">
            <button className="button primary" type="button" onClick={onAdd}>
              <Plus size={16} /> Add your first thing
            </button>
            <button className="button ghost" type="button" onClick={onSample}>
              Explore a sample list
            </button>
          </div>
          <p className="welcome-fineprint">No account needed. Your list stays in this browser.</p>
        </section>
      </div>
    </div>
  )
}
