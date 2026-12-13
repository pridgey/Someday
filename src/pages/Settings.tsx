import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  Database,
  Download,
  Gift,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Smartphone,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { CURRENCIES } from '../types'
import { currentMonthKey, todayISO } from '../lib/dates'
import { currencySymbol, formatMoney } from '../lib/money'
import { makeExport } from '../lib/storage'
import { friendlyError } from '../lib/pocketbase'
import { ANDROID_APK_URL } from '../lib/android'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PageHeader } from '../components/PageHeader'

export function SettingsPage() {
  const { items, savings, settings, updateSettings, importBackup, exportData, clearAll } = useApp()
  const { user, changePassword, signOut, regenerateShareKey } = useAuth()
  const { toast } = useToast()
  const [name, setName] = useState(settings.name)
  const [currency, setCurrency] = useState(settings.currency)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [importBusy, setImportBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetBusy, setResetBusy] = useState(false)
  const [confirmKey, setConfirmKey] = useState(false)
  const [keyBusy, setKeyBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setName(settings.name)
    setCurrency(settings.currency)
  }, [settings.name, settings.currency])

  const activeCount = items.filter((item) => item.status === 'planned').length
  const symbol = currencySymbol(currency)

  async function savePreferences(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      toast('Your name is shown on gift links, so it can’t be empty.', 'error')
      return
    }
    setSavingPrefs(true)
    try {
      await updateSettings({ name: name.trim(), currency })
      toast('Saved.')
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setSavingPrefs(false)
    }
  }

  async function handlePassword(event: FormEvent) {
    event.preventDefault()
    setPasswordError('')
    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for your new password.')
      return
    }
    setPasswordBusy(true)
    try {
      await changePassword(oldPassword, newPassword)
      setOldPassword('')
      setNewPassword('')
      toast('Password changed.')
    } catch (error) {
      setPasswordError(friendlyError(error))
    } finally {
      setPasswordBusy(false)
    }
  }

  function handleExport() {
    const payload = JSON.stringify(makeExport(exportData()), null, 2)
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
  }

  function handleImport(file: File | undefined) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (fileRef.current) fileRef.current.value = ''
      if (typeof reader.result !== 'string') return
      const raw = reader.result
      setImportBusy(true)
      void importBackup(raw)
        .then((result) =>
          toast(
            `Added ${result.items} item${result.items === 1 ? '' : 's'} and ${result.savings} contribution${
              result.savings === 1 ? '' : 's'
            }.`,
          ),
        )
        .catch((error) => toast(friendlyError(error), 'error'))
        .finally(() => setImportBusy(false))
    }
    reader.onerror = () => toast('Could not read that file.', 'error')
    reader.readAsText(file)
  }

  async function handleRegenerate() {
    setKeyBusy(true)
    try {
      await regenerateShareKey()
      setConfirmKey(false)
      toast('Done. Every gift link you sent before has stopped working.')
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setKeyBusy(false)
    }
  }

  async function handleReset() {
    setResetBusy(true)
    try {
      await clearAll()
      setConfirmReset(false)
      toast('Every item and contribution has been deleted.')
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setResetBusy(false)
    }
  }

  return (
    <div className="page settings-page">
      <PageHeader
        eyebrow="Settings"
        title={
          <>
            Make it <em>yours.</em>
          </>
        }
        description="Your account, your currency, your data."
      />

      <div className="settings-grid">
        <div className="settings-main">
          <section className="card settings-card">
            <div className="settings-card-head">
              <span className="settings-icon">
                <UserRound size={18} />
              </span>
              <div>
                <h2>Your account</h2>
                <p>Signed in as {user?.email}.</p>
              </div>
            </div>
            <form onSubmit={savePreferences} className="stack-form">
              <div className="form-row">
                <label className="field">
                  <span className="field-label">Your name</span>
                  <input
                    className="text-input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your first name"
                    maxLength={60}
                    autoComplete="name"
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
                  Your first name appears on gift links. Changing currency doesn’t convert prices.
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
                <Gift size={18} />
              </span>
              <div>
                <h2>Gift links</h2>
                <p>Links you send are built from your private share key.</p>
              </div>
            </div>
            <div className="data-actions">
              <div className="data-action-row">
                <div>
                  <strong>Make a gift link</strong>
                  <span>Pick lists and a price limit, then copy the link.</span>
                </div>
                <Link className="button ghost small" to="/app/share">
                  <Gift size={14} /> Open
                </Link>
              </div>
              <div className="data-action-row danger-row">
                <div>
                  <strong>Reset all gift links</strong>
                  <span>Every link you’ve sent stops working. Claims on your items stay put.</span>
                </div>
                <button className="button ghost small danger-text" type="button" onClick={() => setConfirmKey(true)}>
                  Reset links
                </button>
              </div>
            </div>
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <span className="settings-icon">
                <LockKeyhole size={18} />
              </span>
              <div>
                <h2>Password</h2>
                <p>You’ll stay signed in on this device.</p>
              </div>
            </div>
            <form onSubmit={handlePassword} className="stack-form">
              {passwordError && <div className="form-error">{passwordError}</div>}
              <div className="form-row">
                <label className="field">
                  <span className="field-label">Current password</span>
                  <input
                    className="text-input"
                    type="password"
                    value={oldPassword}
                    onChange={(event) => setOldPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </label>
                <label className="field">
                  <span className="field-label">New password</span>
                  <input
                    className="text-input"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </label>
              </div>
              <div className="settings-save-row">
                <span className="field-hint">At least 8 characters.</span>
                <button className="button ghost small" type="submit" disabled={passwordBusy}>
                  {passwordBusy && <LoaderCircle size={15} className="spin" />}
                  Change password
                </button>
              </div>
            </form>
          </section>

          <section className="card settings-card">
            <div className="settings-card-head">
              <span className="settings-icon">
                <Database size={18} />
              </span>
              <div>
                <h2>Your data</h2>
                <p>Take it with you or start over.</p>
              </div>
            </div>

            <div className="data-actions">
              <div className="data-action-row">
                <div>
                  <strong>Export everything</strong>
                  <span>Lists, items, savings history, and preferences as a JSON file.</span>
                </div>
                <button className="button ghost small" type="button" onClick={handleExport}>
                  <Download size={14} /> Export
                </button>
              </div>
              <div className="data-action-row">
                <div>
                  <strong>Import a backup</strong>
                  <span>Adds the items from a Someday backup to your account. Nothing is replaced.</span>
                </div>
                <button
                  className="button ghost small"
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={importBusy}
                >
                  {importBusy ? <LoaderCircle size={14} className="spin" /> : <Upload size={14} />} Choose file
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(event) => handleImport(event.target.files?.[0])}
                />
              </div>
              <div className="data-action-row danger-row">
                <div>
                  <strong>Delete every item</strong>
                  <span>Removes all items and contributions. Your account and lists stay.</span>
                </div>
                <button className="button ghost small danger-text" type="button" onClick={() => setConfirmReset(true)}>
                  <Trash2 size={14} /> Delete items
                </button>
              </div>
              <div className="data-action-row">
                <div>
                  <strong>Sign out</strong>
                  <span>Your list stays safe in your account.</span>
                </div>
                <button className="button ghost small" type="button" onClick={signOut}>
                  <LogOut size={14} /> Sign out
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
            <p>Your list is saved to your account and stays in step across your devices.</p>
          </section>

          <section className="card about-card">
            <span className="mini-label">
              <Smartphone size={14} /> On your phone
            </span>
            <h3>Someday for Android.</h3>
            <p>The same list, savings and gift links in a native app. It updates itself when there’s a new build.</p>
            <a className="button ghost small" href={ANDROID_APK_URL}>
              <Download size={14} /> Download the app
            </a>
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
              <li><Check size={13} /> Synced live between your devices</li>
            </ul>
          </section>

          <p className="settings-version">
            Someday · built for the long, patient want · {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(`${currentMonthKey()}-01T12:00:00`))}
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmKey}
        tone="danger"
        title="Reset all gift links?"
        description="Anyone holding a link you’ve sent will see “This link isn’t active.” You can make new links straight away."
        confirmLabel="Reset links"
        onConfirm={() => void handleRegenerate()}
        onClose={() => setConfirmKey(false)}
        busy={keyBusy}
      />
      <ConfirmDialog
        open={confirmReset}
        tone="danger"
        title="Delete every item?"
        description="Every item and savings contribution in your account will be deleted. This can’t be undone. Export a backup first if you might want it back."
        confirmLabel="Delete everything"
        onConfirm={() => void handleReset()}
        onClose={() => setConfirmReset(false)}
        busy={resetBusy}
      />
    </div>
  )
}
