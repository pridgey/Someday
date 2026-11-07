import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Activity,
  CalendarRange,
  Cloud,
  HardDrive,
  LayoutDashboard,
  ListChecks,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useUi } from '../context/UiContext'
import { Logo } from './Logo'
import { formatMoney } from '../lib/money'
import { currentMonthKey, formatMonth } from '../lib/dates'

const navigation = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/wishlist', label: 'Wishlist', icon: ListChecks, end: false },
  { to: '/plan', label: 'Plan', icon: CalendarRange, end: false },
  { to: '/activity', label: 'Activity', icon: Activity, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
]

export function AppShell() {
  const { items, settings, mode, ready } = useApp()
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

  if (!ready) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">
          <Logo />
          <span className="boot-line" />
          <p>Gathering your someday list…</p>
        </div>
      </div>
    )
  }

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
              <NavLink to="/plan">Adjust →</NavLink>
            </div>
          </div>
          <NavLink to="/settings" className={`sync-chip ${mode === 'cloud' ? 'is-cloud' : ''}`}>
            <span className="sync-dot" />
            {mode === 'cloud' ? <Cloud size={14} /> : <HardDrive size={14} />}
            <span>{mode === 'cloud' ? 'PocketBase synced' : 'Local workspace'}</span>
          </NavLink>
        </div>
      </aside>

      <header className="mobile-header">
        <Logo />
        <div className="mobile-header-actions">
          <NavLink to="/settings" className={`icon-button subtle ${mode === 'cloud' ? 'is-cloud' : ''}`} aria-label="Sync settings">
            {mode === 'cloud' ? <Cloud size={18} /> : <HardDrive size={18} />}
          </NavLink>
          <button className="icon-button solid" type="button" onClick={openAddItem} aria-label="Add something">
            <Plus size={19} />
          </button>
        </div>
      </header>

      <main className="main">
        <div className="page-wrap" key={destination?.to ?? location.pathname}>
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
