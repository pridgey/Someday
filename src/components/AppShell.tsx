import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  CalendarRange,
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
import { useUi } from '../context/UiContext'
import { Logo } from './Logo'
import { formatMoney } from '../lib/money'
import { currentMonthKey, formatMonth } from '../lib/dates'

const navigation = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/wishlist', label: 'Wishlist', icon: ListChecks, end: false },
  { to: '/app/plan', label: 'Plan', icon: CalendarRange, end: false },
  { to: '/app/activity', label: 'Activity', icon: Activity, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
]

export function AppShell() {
  const { items, settings, ready, loadError, reload } = useApp()
  const { user, signOut } = useAuth()
  const { openAddItem } = useUi()
  const location = useLocation()
  const activeItems = items.filter((item) => item.status === 'planned')
  const destination = navigation.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  )
  const currency = settings.currency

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
        openAddItem()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openAddItem])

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
          <button className="sidebar-add" type="button" onClick={openAddItem}>
            <Plus size={17} strokeWidth={2.4} />
            Add something
            <span className="key-hint">N</span>
          </button>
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
              {label === 'Wishlist' && activeItems.length > 0 && (
                <span className="nav-count">{activeItems.length}</span>
              )}
            </NavLink>
          ))}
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
          <NavLink to="/app/settings" className="icon-button subtle account-avatar-button" aria-label="Your account">
            {(user?.name || user?.email || '?').trim().charAt(0).toUpperCase()}
          </NavLink>
          <button className="icon-button solid" type="button" onClick={openAddItem} aria-label="Add something">
            <Plus size={19} />
          </button>
        </div>
      </header>

      <main className="main">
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
