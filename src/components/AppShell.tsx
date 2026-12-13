import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  CalendarRange,
  Gift,
  LayoutDashboard,
  LogOut,
  ListChecks,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { BootScreen } from './Guards'
import { LegacyImportBanner } from './LegacyImportBanner'
import { ListNameDialog } from './ListDialogs'
import { useUi } from '../context/UiContext'
import { Logo } from './Logo'
import { formatMoney } from '../lib/money'
import { currentMonthKey, formatMonth } from '../lib/dates'

const navigation = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/wants', label: 'Wants', icon: ListChecks, end: false },
  { to: '/app/plan', label: 'Plan', icon: CalendarRange, end: false },
  { to: '/app/activity', label: 'Activity', icon: Activity, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
]

export function AppShell() {
  const { items, lists, settings, ready, loadError, reload } = useApp()
  const navigate = useNavigate()
  const [newList, setNewList] = useState(false)
  const { user, signOut } = useAuth()
  const { openAddItem } = useUi()
  const location = useLocation()
  const activeItems = items.filter((item) => item.status === 'planned')
  const destination = navigation.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  )
  const currency = settings.currency
  // Adding from a list page puts the new item in that list.
  const currentListId = location.pathname.match(/^\/app\/lists\/([^/]+)/)?.[1]

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target?.matches('input, textarea, select, [contenteditable="true"]')
      const modalOpen = document.querySelector('.sheet-layer, .dialog-layer')
      if (!typing && !modalOpen && event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        openAddItem(currentListId)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openAddItem, currentListId])

  if (loadError) {
    return (
      <div className="boot-screen">
        <div className="boot-mark boot-error">
          <Logo />
          <span className="boot-line" />
          <p>{loadError}</p>
          <div className="boot-actions">
            <button className="button primary small" type="button" onClick={() => void reload()}>
              Try again
            </button>
            <button className="button ghost small" type="button" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!ready) return <BootScreen />

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <Logo />
          <button className="sidebar-add" type="button" onClick={() => openAddItem(currentListId)}>
            <Plus size={17} strokeWidth={2.4} />
            Add something
            <span className="key-hint">N</span>
          </button>
          <NavLink className={({ isActive }) => `sidebar-gift ${isActive ? 'active' : ''}`} to="/app/share">
            <Gift size={16} /> Make a gift link
          </NavLink>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <p className="nav-label">Workspace</p>
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
              {label === 'Wants' && activeItems.length > 0 && (
                <span className="nav-count">{activeItems.length}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <nav className="sidebar-lists" aria-label="Your lists">
          <p className="nav-label">Lists</p>
          {lists.map((list) => {
            const count = activeItems.filter((item) => item.listId === list.id).length
            return (
              <NavLink
                key={list.id}
                to={`/app/lists/${list.id}`}
                className={({ isActive }) => `nav-link list-link ${isActive ? 'active' : ''}`}
              >
                <span className="list-dot" aria-hidden="true" />
                <span className="list-link-name">{list.name}</span>
                {count > 0 && <span className="nav-count muted">{count}</span>}
              </NavLink>
            )
          })}
          <button className="nav-link list-link add" type="button" onClick={() => setNewList(true)}>
            <Plus size={15} /> New list
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-budget">
            <div className="sidebar-budget-top">
              <span>Monthly set-aside</span>
              <Sparkles size={14} />
            </div>
            <strong>{formatMoney(settings.monthlyBudget, currency)}</strong>
            <div className="sidebar-budget-meta">
              <span>{formatMonth(currentMonthKey())}</span>
              <NavLink to="/app/plan">Adjust →</NavLink>
            </div>
          </div>
          <div className="account-chip">
            <NavLink to="/app/settings" className="account-chip-who" title={user?.email}>
              <span className="account-avatar" aria-hidden="true">
                {(user?.name || user?.email || '?').trim().charAt(0).toUpperCase()}
              </span>
              <span className="account-chip-name">{user?.name || user?.email}</span>
            </NavLink>
            <button className="account-signout" type="button" onClick={signOut} aria-label="Sign out" title="Sign out">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <header className="mobile-header">
        <Logo />
        <div className="mobile-header-actions">
          <NavLink to="/app/share" className="icon-button subtle" aria-label="Make a gift link">
            <Gift size={18} />
          </NavLink>
          <NavLink to="/app/settings" className="icon-button subtle account-avatar-button" aria-label="Your account">
            {(user?.name || user?.email || '?').trim().charAt(0).toUpperCase()}
          </NavLink>
          <button className="icon-button solid" type="button" onClick={() => openAddItem(currentListId)} aria-label="Add something">
            <Plus size={19} />
          </button>
        </div>
      </header>

      <main className="main">
        {newList && (
          <ListNameDialog onClose={() => setNewList(false)} onSaved={(created) => navigate(`/app/lists/${created.id}`)} />
        )}
        <div className="page-wrap" key={destination?.to ?? location.pathname}>
          <LegacyImportBanner />
          <Outlet />
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={20} strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
