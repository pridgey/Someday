import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  Check,
  ChevronRight,
  Gauge,
  Leaf,
  ListOrdered,
  Plus,
  Scale,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { useUi } from '../context/UiContext'
import type { Strategy } from '../types'
import { addMonths, currentMonthKey, formatMonth } from '../lib/dates'
import { currencySymbol, formatMoney, parseMoney, toMajorUnits } from '../lib/money'
import { buildPlan, requiredMonthlyForFinish } from '../lib/planner'
import { CategoryIcon } from '../components/CategoryIcon'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { ProgressBar } from '../components/ProgressBar'

const strategies: Array<{
  value: Strategy
  title: string
  description: string
  icon: typeof ListOrdered
}> = [
  {
    value: 'priority',
    title: 'Priority first',
    description: 'Finish the things that matter most, one at a time.',
    icon: ListOrdered,
  },
  {
    value: 'deadline',
    title: 'Deadlines first',
    description: 'Give the things with target dates the head start.',
    icon: CalendarClock,
  },
  {
    value: 'balanced',
    title: 'Even it out',
    description: 'Spread each month across everything at once.',
    icon: Scale,
  },
]

export function Plan() {
  const { items, savings, settings, updateSettings } = useApp()
  const { openAddItem, openSaving } = useUi()
  const { toast } = useToast()
  const [budgetDraft, setBudgetDraft] = useState(toMajorUnits(settings.monthlyBudget))
  const [finishMonth, setFinishMonth] = useState(addMonths(currentMonthKey(), 12))
  const budget = parseMoney(budgetDraft)
  const plan = useMemo(
    () => buildPlan(items, savings, budget, settings.strategy),
    [items, savings, budget, settings.strategy],
  )
  const activeItems = items.filter((item) => item.status === 'planned')
  const currency = settings.currency
  const symbol = currencySymbol(currency)
  const fundedPercent =
    plan.totalCost > 0 ? Math.round(Math.min(100, (plan.totalSaved / plan.totalCost) * 100)) : 0
  const solverMonthly = requiredMonthlyForFinish(plan.totalRemaining, finishMonth)
  const behindItems = plan.activeItems.filter(
    (entry) => !entry.readyNow && entry.item.targetMonth && entry.fundedMonth && entry.fundedMonth > entry.item.targetMonth,
  )
  const unmetTargets = plan.activeItems.filter(
    (entry) => !entry.readyNow && entry.item.targetMonth && (!entry.fundedMonth || entry.fundedMonth > entry.item.targetMonth),
  )

  function commitBudget() {
    const value = parseMoney(budgetDraft)
    if (value !== settings.monthlyBudget) {
      void updateSettings({ monthlyBudget: value })
    }
    setBudgetDraft(toMajorUnits(value))
  }

  function useBudget(amount: number) {
    setBudgetDraft(toMajorUnits(amount))
    void updateSettings({ monthlyBudget: amount })
    toast(`Monthly set-aside updated to ${formatMoney(amount, currency)}.`)
  }

  if (activeItems.length === 0) {
    return (
      <div className="page plan-page">
        <PageHeader
          eyebrow="The plan"
          title={
            <>
              Turn wanting into <em>a when.</em>
            </>
          }
          description="A loose monthly route through your list. No spreadsheets, no guilt."
          actions={
            <button className="button primary" type="button" onClick={() => openAddItem()}>
              <Plus size={17} /> Add something
            </button>
          }
        />
        <EmptyState
          icon={Leaf}
          title={items.length > 0 ? 'Your list is complete.' : 'Nothing to plan for yet.'}
          description={
            items.length > 0
              ? 'Every open wish has been bought. Add something new when it finds you.'
              : 'Add a thing or two to your wishlist and this page will turn them into a monthly route.'
          }
          action={
            <button className="button primary" type="button" onClick={() => openAddItem()}>
              <Plus size={16} /> Add something
            </button>
          }
        />
      </div>
    )
  }

  return (
    <div className="page plan-page">
      <PageHeader
        eyebrow="The plan"
        title={
          <>
            Turn wanting into <em>a when.</em>
          </>
        }
        description="Choose a monthly amount. We will do the quiet math of getting you there."
        actions={
          <button className="button ghost" type="button" onClick={() => openSaving()}>
            <Wallet size={16} /> Add savings
          </button>
        }
      />

      <div className="planner-grid">
        <section className="planner-card card">
          <p className="mini-label">
            <Gauge size={14} /> Your monthly rhythm
          </p>
          <h2 className="budget-question">
            I can set aside
            <span className="budget-input-wrap">
              <span>{symbol}</span>
              <input
                className="budget-input"
                style={{ width: `${Math.max(3.2, budgetDraft.length + 0.5)}ch` }}
                value={budgetDraft}
                onChange={(event) => setBudgetDraft(event.target.value)}
                onBlur={commitBudget}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
                onFocus={(event) => event.currentTarget.select()}
                inputMode="decimal"
                aria-label={`Monthly amount in ${currency}`}
              />
            </span>
            each month.
          </h2>
          <p className="budget-caption">
            That is {formatMoney(budget, currency)} every month. You can change this whenever life does.
          </p>
          <div className="budget-presets">
            {[10000, 25000, 50000, 100000].map((amount) => (
              <button
                key={amount}
                type="button"
                className={`quick-chip ${budget === amount ? 'selected' : ''}`}
                onClick={() => useBudget(amount)}
              >
                {formatMoney(amount, currency)}
              </button>
            ))}
          </div>

          <div className="strategy-block">
            <span className="mini-label">How should we dole it out?</span>
            <div className="strategy-grid">
              {strategies.map(({ value, title, description, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  className={`strategy-card ${settings.strategy === value ? 'selected' : ''}`}
                  onClick={() => void updateSettings({ strategy: value })}
                >
                  <span className="strategy-icon">
                    <Icon size={18} />
                  </span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                  <span className="strategy-check">
                    {settings.strategy === value ? <Check size={13} /> : <ChevronRight size={13} />}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="plan-summary-card">
          <div className="plan-summary-top">
            <p className="eyebrow light">At a glance</p>
            <div className="plan-ring-wrap" aria-hidden="true">
              <svg viewBox="0 0 120 120" className="plan-ring">
                <circle cx="60" cy="60" r="52" className="ring-bg" />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  className="ring-fill"
                  strokeDasharray={`${(fundedPercent / 100) * 326.7} 326.7`}
                />
              </svg>
              <span>{fundedPercent}%</span>
            </div>
          </div>

          <div className="plan-summary-copy">
            <p className="eyebrow light">The outlook</p>
            <h2>
              {budget <= 0
                ? 'A plan begins with a number.'
                : plan.allFunded && plan.completionMonth
                  ? `Covered by ${formatMonth(plan.completionMonth)}.`
                  : plan.focusItem
                    ? `${plan.focusItem.item.name} first.`
                    : 'One month at a time.'}
            </h2>
            <p>
              {budget <= 0
                ? 'Add a monthly amount and the roadmap on this page will come to life.'
                : plan.allFunded && plan.completionMonth
                  ? `At ${formatMoney(budget, currency)} a month, every open thing on your list has a home.`
                  : `At this pace, the plan keeps rolling. A slightly larger monthly amount will bring the finish line closer.`}
            </p>
          </div>

          <div className="plan-summary-stats">
            <div>
              <span>To save</span>
              <strong>{formatMoney(plan.totalRemaining, currency)}</strong>
            </div>
            <div>
              <span>Open things</span>
              <strong>{activeItems.length}</strong>
            </div>
            <div>
              <span>Ready now</span>
              <strong>{plan.readyItems.length}</strong>
            </div>
          </div>

          {plan.monthlyRequiredByTargets > 0 && (
            <div className={`plan-target-note ${unmetTargets.length === 0 ? 'good' : ''}`}>
              <Target size={16} />
              <div>
                <strong>
                  {!plan.targetsAchievable
                    ? 'A target date has passed.'
                    : unmetTargets.length === 0
                      ? 'Every target is covered.'
                      : `Targets need ${formatMoney(plan.monthlyRequiredByTargets, currency)}/mo.`}
                </strong>
                <span>
                  {!plan.targetsAchievable
                    ? 'Move the past-due target or mark that thing bought to make the date math work again.'
                    : unmetTargets.length === 0
                      ? 'Your monthly rhythm is enough to meet every date you set.'
                      : budget < plan.monthlyRequiredByTargets
                        ? `${formatMoney(plan.monthlyRequiredByTargets - budget, currency)} more per month would close the gap.`
                        : `${unmetTargets.length} target${unmetTargets.length === 1 ? '' : 's'} still need a closer look at the funding order.`}
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="solver-card">
        <div className="solver-icon">
          <Sparkles size={20} />
        </div>
        <div className="solver-copy">
          <span className="mini-label">Work backwards</span>
          <h3>
            Finish the whole list by{' '}
            <input
              type="month"
              className="month-inline"
              value={finishMonth}
              min={currentMonthKey()}
              onChange={(event) => setFinishMonth(event.target.value || addMonths(currentMonthKey(), 12))}
              aria-label="Desired finish month"
            />
          </h3>
          <p>
            {plan.totalRemaining <= 0
              ? 'You are already there. Nothing left to fund.'
              : solverMonthly > budget
                ? `That would take ${formatMoney(solverMonthly, currency)} each month — ${formatMoney(solverMonthly - budget, currency)} more than your current rhythm.`
                : `That would take ${formatMoney(solverMonthly, currency)} each month — ${formatMoney(budget - solverMonthly, currency)} less than your current rhythm, leaving a little breathing room.`}
          </p>
        </div>
        {plan.totalRemaining > 0 && (
          <button className="button dark" type="button" onClick={() => useBudget(solverMonthly)}>
            Use {formatMoney(solverMonthly, currency)}/mo <ArrowRight size={15} />
          </button>
        )}
      </section>

      {unmetTargets.length > 0 && (
        <section className="target-warning">
          <CalendarClock size={19} />
          <div>
            <strong>
              {!plan.targetsAchievable
                ? 'One of your target dates has already passed.'
                : behindItems.length > 0
                  ? `${behindItems.length} thing${behindItems.length === 1 ? '' : 's'} land after their target date.`
                  : 'Some target dates are not funded yet.'}
            </strong>
            <p>
              {!plan.targetsAchievable
                ? 'Update that target month, or mark the thing as bought, and the plan will recalculate.'
                : budget <= 0
                  ? 'Set a monthly amount to see which targets you can meet.'
                  : 'This is a loose plan, not a promise. Nudge the monthly amount or move a target date to make it fit.'}
            </p>
          </div>
          {plan.targetsAchievable && plan.monthlyRequiredByTargets > budget && (
            <button className="button ghost small" type="button" onClick={() => useBudget(plan.monthlyRequiredByTargets)}>
              Add {formatMoney(plan.monthlyRequiredByTargets - budget, currency)}/mo
            </button>
          )}
        </section>
      )}

      <div className="plan-detail-grid">
        <section className="timeline-card card">
          <div className="card-topline">
            <span className="mini-label">
              <CalendarCheck size={14} /> The road ahead
            </span>
            {plan.completionMonth && <span className="completion-pill">Done by {formatMonth(plan.completionMonth)}</span>}
          </div>

          {plan.timeline.length === 0 ? (
            <div className="mini-empty plan-empty-timeline">
              <div className="empty-compass">
                {budget <= 0 ? <Gauge size={24} /> : <Wallet size={24} />}
              </div>
              <h3>{budget <= 0 ? 'Your roadmap is waiting for a number.' : 'No purchase months yet.'}</h3>
              <p>
                {budget <= 0
                  ? 'Set a monthly amount above and every open thing will find its place in time.'
                  : 'Add a little more each month, or lower a price, to bring the first purchase into view.'}
              </p>
            </div>
          ) : (
            <div className="timeline">
              {plan.timeline.map((event, index) => {
                const isNow = event.month === currentMonthKey()
                return (
                  <div className={`timeline-event ${isNow ? 'is-now' : ''}`} key={event.month}>
                    <div className="timeline-date">
                      <span>{formatMonth(event.month).split(' ')[0]}</span>
                      <strong>{formatMonth(event.month).split(' ')[1]}</strong>
                      {isNow && <em>now</em>}
                    </div>
                    <div className="timeline-rail">
                      <span className="timeline-node">
                        {index === 0 && isNow ? <Sparkles size={11} /> : null}
                      </span>
                    </div>
                    <div className="timeline-content">
                      {event.items.map((entry) => (
                        <div className="timeline-purchase" key={entry.item.id}>
                          <CategoryIcon category={entry.item.category} size="small" />
                          <div className="timeline-purchase-copy">
                            <span>{entry.item.name}</span>
                            <small>
                              {entry.readyNow
                                ? 'Already funded'
                                : entry.monthsToFund
                                  ? `${entry.monthsToFund} month${entry.monthsToFund === 1 ? '' : 's'} of saving`
                                  : 'Funded'}
                              {entry.item.targetMonth ? ` · target ${formatMonth(entry.item.targetMonth)}` : ''}
                            </small>
                          </div>
                          <div className="timeline-purchase-right">
                            <strong>{formatMoney(entry.item.price, currency)}</strong>
                            {!entry.readyNow && entry.item.targetMonth && (
                              <span className={entry.onTrack ? 'on-track' : 'off-track'}>
                                {entry.onTrack ? 'on target' : 'after target'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="queue-card card">
          <div className="card-topline">
            <span className="mini-label">
              <ListOrdered size={14} /> Funding order
            </span>
            <span className="queue-count">{plan.activeItems.length} open</span>
          </div>
          <div className="queue-list">
            {plan.activeItems.map((entry, index) => (
              <div className={`queue-row ${entry.readyNow ? 'ready' : ''}`} key={entry.item.id}>
                <span className="queue-index">
                  {entry.readyNow ? <Check size={12} /> : String(index + 1).padStart(2, '0')}
                </span>
                <CategoryIcon category={entry.item.category} size="small" />
                <div className="queue-copy">
                  <strong>{entry.item.name}</strong>
                  <span>
                    {entry.readyNow
                      ? 'Ready to buy'
                      : entry.fundedMonth
                        ? formatMonth(entry.fundedMonth)
                        : 'Beyond this plan'}
                    {entry.item.targetMonth && !entry.readyNow ? ` · target ${formatMonth(entry.item.targetMonth)}` : ''}
                  </span>
                </div>
                <div className="queue-right">
                  <strong>{formatMoney(entry.remainingCents, currency)}</strong>
                  <span>{entry.readyNow ? 'saved' : 'to go'}</span>
                </div>
                {!entry.readyNow && (
                  <button
                    className="queue-add"
                    type="button"
                    onClick={() => openSaving(entry.item.id)}
                    aria-label={`Add savings for ${entry.item.name}`}
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="queue-footer">
            <div className="queue-footer-line">
              <span>Funded so far</span>
              <strong>
                {formatMoney(plan.totalSaved, currency)} <small>of {formatMoney(plan.totalCost, currency)}</small>
              </strong>
            </div>
            <ProgressBar value={plan.totalSaved} max={plan.totalCost} tone="green" label="Total funded" />
          </div>
        </section>
      </div>
    </div>
  )
}
