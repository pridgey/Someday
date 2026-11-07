import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  Cloud,
  CloudOff,
  Database,
  Download,
  HardDrive,
  HelpCircle,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { CURRENCIES } from '../types'
import { currentMonthKey, todayISO } from '../lib/dates'
import { currencySymbol, formatMoney } from '../lib/money'
import { makeExport } from '../lib/storage'
import { localItemCount } from '../lib/storage'
import { friendlyError, getStoredUrl } from '../lib/pocketbase'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageHeader } from '../components/PageHeader'

export function SettingsPage() {
  const {
    items,
    savings,
    settings,
    mode,
    user,
    syncUrl,
    syncing,
    updateSettings,
    connectCloud,
    copyLocalToCloud,
    disconnectCloud,
    refreshCloud,
    importData,
    resetAll,
    loadSample,
  } = useApp()
  const { toast } = useToast()
  const [name, setName] = useState(settings.name)
  const [currency, setCurrency] = useState(settings.currency)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmSample, setConfirmSample] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const [sampleBusy, setSampleBusy] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [url, setUrl] = useState(getStoredUrl() || 'https://your-instance.pockethost.io')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [accountName, setAccountName] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [copying, setCopying] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    setName(settings.name)
    setCurrency(settings.currency)
  }, [settings.name, settings.currency])

  const localCount = useMemo(() => localItemCount(), [mode, items.length])
  const activeCount = items.filter((item) => item.status === 'planned').length
  const symbol = currencySymbol(currency)

  async function savePreferences(event: FormEvent) {
    event.preventDefault()
    setSavingPrefs(true)
    try {
      await updateSettings({ name: name.trim(), currency })
      toast('Preferences saved.')
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setSavingPrefs(false)
    }
  }

  async function handleConnect(event: FormEvent) {
    event.preventDefault()
    setAuthError('')
    setAuthBusy(true)
    try {
      const result = await connectCloud(
        url,
        email,
        password,
        authMode === 'signup',
        accountName,
      )
      setPassword('')
      if (result.counts.items === 0 && result.localItems > 0) {
        toast('Connected. Your local list can be copied into the empty cloud.', 'info')
      } else {
        toast('Connected to PocketBase.')
      }
    } catch (error) {
      setAuthError(friendlyError(error))
    } finally {
      setAuthBusy(false)
    }
  }

  async function handleCopyLocal() {
    setCopying(true)
    try {
      const result = await copyLocalToCloud()
      toast(`Copied ${result.items} items and ${result.savings} contributions to PocketBase.`)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setCopying(false)
    }
  }

  async function handleRefresh() {
    setRefreshing(true)
    try {
      await refreshCloud()
      toast('Synced from PocketBase.')
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setRefreshing(false)
    }
  }

  function handleExport() {
    setExportBusy(true)
    try {
      const payload = JSON.stringify(makeExport({ items, savings, settings }), null, 2)
      const blob = new Blob([payload], { type: 'application/json' })
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = `someday-backup-${todayISO()}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)
      toast('A backup file is on its way down.')
    } finally {
      setExportBusy(false)
    }
  }

  function handleImport(file: File | undefined) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') importData(reader.result)
      if (fileRef.current) fileRef.current.value = ''
    }
    reader.onerror = () => toast('Could not read that file.', 'error')
    reader.readAsText(file)
  }

  async function handleReset() {
    setResetBusy(true)
    try {
      await resetAll()
      setConfirmReset(false)
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setResetBusy(false)
    }
  }

  function handleSample() {
    setSampleBusy(true)
    loadSample()
    setConfirmSample(false)
    setSampleBusy(false)
  }

  const canCopyToEmptyCloud = mode === 'cloud' && items.length === 0 && localCount > 0

  return (
    <div className="page settings-page">
      <PageHeader
        eyebrow="Settings"
        title={
          <>
            Make it <em>yours.</em>
          </>
        }
        description="Your name, your currency, your data. Nothing here is permanent."
      />

      <div className="settings-grid">
        <div className="settings-main">
          <section className="card settings-card">
            <div className="settings-card-head">
              <span className="settings-icon">
                <UserRound size={18} />
              </span>
              <div>
                <h2>Your corner</h2>
                <p>A little personal, nothing noisy.</p>
              </div>
            </div>
            <form onSubmit={savePreferences} className="stack-form">
              <div className="form-row">
                <label className="field">
                  <span className="field-label">What should we call you?</span>
                  <input
                    className="text-input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your first name"
                    maxLength={40}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Currency</span>
                  <div className="currency-input">
                    <span>{symbol}</span>
                    <select
                      className="text-input select"
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                    >
                      {CURRENCIES.map((entry) => (
                        <option value={entry.code} key={entry.code}>
                          {entry.code} — {entry.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>
              </div>
              <div className="settings-save-row">
                <span className="field-hint">
                  This only changes how numbers look. Existing prices are not converted.
                </span>
                <button className="button primary small" type="submit" disabled={savingPrefs}>
                  {savingPrefs && <LoaderCircle size={15} className="spin" />}
                  Save
                </button>
              </div>
            </form>
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <span className="settings-icon">
                {mode === 'cloud' ? <Cloud size={18} /> : <HardDrive size={18} />}
              </span>
              <div>
                <h2>PocketBase sync</h2>
                <p>
                  {mode === 'cloud'
                    ? 'Your list is stored in your own PocketBase instance.'
                    : 'Optional. Keep your list on this device, or bring your own PocketBase.'}
                </p>
              </div>
              <span className={`connection-badge ${mode === 'cloud' ? 'online' : ''}`}>
                <span className="sync-dot" />
                {mode === 'cloud' ? 'Connected' : 'Local only'}
              </span>
            </div>

            {mode === 'cloud' ? (
              <div className="cloud-connected">
                <div className="cloud-details">
                  <div>
                    <span className="mini-label">Instance</span>
                    <strong>{syncUrl}</strong>
                  </div>
                  <div>
                    <span className="mini-label">Signed in as</span>
                    <strong>{user?.email}</strong>
                  </div>
                  <div>
                    <span className="mini-label">Stored there</span>
                    <strong>
                      {items.length} items · {savings.length} contributions
                    </strong>
                  </div>
                </div>
                <div className="cloud-actions">
                  <button className="button ghost small" type="button" onClick={() => void handleRefresh()} disabled={refreshing || syncing}>
                    <RefreshCw size={14} className={refreshing || syncing ? 'spin' : ''} /> Sync now
                  </button>
                  <button className="button ghost small danger-text" type="button" onClick={disconnectCloud}>
                    <CloudOff size={14} /> Disconnect
                  </button>
                </div>
                {canCopyToEmptyCloud && (
                  <div className="copy-prompt">
                    <Database size={18} />
                    <div>
                      <strong>Bring your local list with you?</strong>
                      <p>
                        Your PocketBase list is empty, but there are {localCount} items in this
                        browser. Copy them into the cloud.
                      </p>
                    </div>
                    <button className="button primary small" type="button" onClick={() => void handleCopyLocal()} disabled={copying}>
                      {copying && <LoaderCircle size={14} className="spin" />}
                      Copy local data up
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="auth-tabs">
                  <button
                    className={authMode === 'login' ? 'active' : ''}
                    type="button"
                    onClick={() => { setAuthMode('login'); setAuthError('') }}
                  >
                    Sign in
                  </button>
                  <button
                    className={authMode === 'signup' ? 'active' : ''}
                    type="button"
                    onClick={() => { setAuthMode('signup'); setAuthError('') }}
                  >
                    Create account
                  </button>
                </div>

                <form className="stack-form" onSubmit={handleConnect}>
                  {authError && <div className="form-error">{authError}</div>}
                  <label className="field">
                    <span className="field-label">PocketBase URL</span>
                    <div className="input-with-icon">
                      <Database size={16} />
                      <input
                        className="text-input"
                        type="url"
                        value={url}
                        onChange={(event) => setUrl(event.target.value)}
                        placeholder="https://your-instance.pockethost.io"
                        required
                      />
                    </div>
                    <span className="field-hint">
                      The address of your PocketBase or PocketHost instance. No trailing slash needed.
                    </span>
                  </label>
                  <div className="form-row">
                    <label className="field">
                      <span className="field-label">Email</span>
                      <input
                        className="text-input"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        required
                        autoComplete="email"
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Password</span>
                      <div className="input-with-icon">
                        <LockKeyhole size={15} />
                        <input
                          className="text-input"
                          type="password"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          placeholder="••••••••"
                          required
                          minLength={8}
                          autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                        />
                      </div>
                    </label>
                  </div>
                  {authMode === 'signup' && (
                    <label className="field">
                      <span className="field-label">
                        Name <span className="optional">optional</span>
                      </span>
                      <input
                        className="text-input"
                        value={accountName}
                        onChange={(event) => setAccountName(event.target.value)}
                        placeholder="What should your account be called?"
                      />
                    </label>
                  )}
                  <div className="settings-save-row">
                    <span className="field-hint inline-note">
                      <LockKeyhole size={13} /> Your password is never stored by Someday. The session
                      lives in this browser.
                    </span>
                    <button className="button primary" type="submit" disabled={authBusy}>
                      {authBusy && <LoaderCircle size={16} className="spin" />}
                      {authMode === 'login' ? 'Connect' : 'Create account & connect'}
                    </button>
                  </div>
                </form>

                <details className="sync-help">
                  <summary>
                    <HelpCircle size={15} /> First time? Set up the PocketBase collections
                  </summary>
                  <div className="sync-help-body">
                    <p>
                      In your PocketBase admin, import the schema file included in{' '}
                      <code>pocketbase/collections.json</code> or create three collections with the
                      API rules below:
                    </p>
                    <ul>
                      <li>
                        <strong>someday_items</strong> — name, price, category, priority,
                        target_month, url, notes, status, purchased_on, user
                      </li>
                      <li>
                        <strong>someday_savings</strong> — amount, date, note, item, user
                      </li>
                      <li>
                        <strong>someday_settings</strong> — name, currency, monthly_budget, strategy,
                        user
                      </li>
                    </ul>
                    <p>
                      Set list/view/create/update/delete rules to{' '}
                      <code>@request.auth.id != "" && user = @request.auth.id</code> on each
                      collection, then create an account in the form.
                    </p>
                  </div>
                </details>
              </>
            )}
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <span className="settings-icon">
                <Database size={18} />
              </span>
              <div>
                <h2>Your data</h2>
                <p>Take it with you, start over, or play with a sample.</p>
              </div>
            </div>

            <div className="data-actions">
              <div className="data-action-row">
                <div>
                  <strong>Export everything</strong>
                  <span>Items, savings history, and preferences as a JSON file.</span>
                </div>
                <button className="button ghost small" type="button" onClick={handleExport} disabled={exportBusy}>
                  <Download size={14} /> Export
                </button>
              </div>
              <div className="data-action-row">
                <div>
                  <strong>Import a backup</strong>
                  <span>
                    {mode === 'cloud'
                      ? 'Switch to your local workspace to import a file.'
                      : 'Replace your local list with a Someday backup.'}
                  </span>
                </div>
                <button
                  className="button ghost small"
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={mode === 'cloud'}
                >
                  <Upload size={14} /> Choose file
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => handleImport(event.target.files?.[0])}
                />
              </div>
              {mode === 'local' && (
                <div className="data-action-row">
                  <div>
                    <strong>Try the sample list</strong>
                    <span>Six lovely things and a little savings history.</span>
                  </div>
                  <button className="button ghost small" type="button" onClick={() => setConfirmSample(true)}>
                    <Sparkles size={14} /> Load sample
                  </button>
                </div>
              )}
              <div className="data-action-row danger-row">
                <div>
                  <strong>{mode === 'cloud' ? 'Clear cloud list' : 'Reset this workspace'}</strong>
                  <span>
                    {mode === 'cloud'
                      ? 'Deletes every item and contribution from PocketBase. Your account stays.'
                      : 'Removes every item, contribution, and preference from this browser.'}
                  </span>
                </div>
                <button className="button ghost small danger-text" type="button" onClick={() => setConfirmReset(true)}>
                  <Trash2 size={14} /> {mode === 'cloud' ? 'Clear list' : 'Reset'}
                </button>
              </div>
            </div>
          </section>
        </div>

        <aside className="settings-side">
          <section className="settings-side-card">
            <span className="mini-label light">At the moment</span>
            <div className="side-stat">
              <strong>{activeCount}</strong>
              <span>open wishes</span>
            </div>
            <div className="side-stat">
              <strong>{formatMoney(settings.monthlyBudget, settings.currency)}</strong>
              <span>set aside each month</span>
            </div>
            <div className="side-stat">
              <strong>{formatMoney(savings.reduce((sum, entry) => sum + entry.amount, 0), settings.currency)}</strong>
              <span>saved over time</span>
            </div>
            <div className="side-divider" />
            <p>
              Someday is local-first. Without PocketBase, everything lives in this browser only —
              export a backup now and then.
            </p>
          </section>

          <section className="card about-card">
            <span className="mini-label">
              <KeyRound size={14} /> How it works
            </span>
            <h3>A wishlist with a gentle engine.</h3>
            <p>
              Every item has a price and a priority. Your monthly amount is turned into a simple
              funding order, then shown as a timeline of possible purchase months. Nothing is
              locked in.
            </p>
            <ul>
              <li><Check size={13} /> Priority, deadline, or balanced pacing</li>
              <li><Check size={13} /> Target-date math and a finish-by solver</li>
              <li><Check size={13} /> Savings history you can edit or remove</li>
              <li><Check size={13} /> Optional PocketBase sync, no lock-in</li>
            </ul>
          </section>

          <p className="settings-version">
            Someday · built for the long, patient want · {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(`${currentMonthKey()}-01T12:00:00`))}
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmReset}
        tone="danger"
        title={mode === 'cloud' ? 'Clear your cloud list?' : 'Reset this workspace?'}
        description={
          mode === 'cloud'
            ? 'Every item and savings contribution in your PocketBase account will be deleted. This cannot be undone.'
            : 'Every item, contribution, and preference in this browser will be removed. Export a backup first if you might want it back.'
        }
        confirmLabel={mode === 'cloud' ? 'Clear everything' : 'Reset everything'}
        onConfirm={() => void handleReset()}
        onClose={() => setConfirmReset(false)}
        busy={resetBusy}
      />
      <ConfirmDialog
        open={confirmSample}
        tone="danger"
        title="Replace your list with the sample?"
        description="This will overwrite your current local items, savings, and preferences. Export a backup first if you want to keep them."
        confirmLabel="Load the sample"
        onConfirm={handleSample}
        onClose={() => setConfirmSample(false)}
        busy={sampleBusy}
      />
    </div>
  )
}
