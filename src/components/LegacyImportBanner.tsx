import { useState } from 'react'
import { HardDriveUpload, LoaderCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { friendlyError } from '../lib/pocketbase'
import { ConfirmDialog } from './ConfirmDialog'

/** Offers to move a list left in this browser by Someday 1.x into the account. */
export function LegacyImportBanner() {
  const { legacyCount, importLegacy, dismissLegacy, lists } = useApp()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  if (legacyCount === 0) return null
  const target = lists[0]?.name ?? 'General'

  async function handleImport() {
    setBusy(true)
    try {
      const result = await importLegacy()
      toast(
        `Moved ${result.items} item${result.items === 1 ? '' : 's'} and ${result.savings} contribution${
          result.savings === 1 ? '' : 's'
        } into ${target}.`,
      )
    } catch (error) {
      toast(friendlyError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="legacy-banner" aria-label="Bring over your old list">
      <span className="legacy-banner-icon">
        <HardDriveUpload size={18} />
      </span>
      <div>
        <strong>
          This browser still has {legacyCount} item{legacyCount === 1 ? '' : 's'} from the old Someday.
        </strong>
        <span>Bring them and their savings history into “{target}”? They’ll be removed from this browser afterwards.</span>
      </div>
      <div className="legacy-banner-actions">
        <button className="button primary small" type="button" onClick={() => void handleImport()} disabled={busy}>
          {busy && <LoaderCircle size={14} className="spin" />}
          Bring them over
        </button>
        <button className="button ghost small" type="button" onClick={() => setConfirmDiscard(true)} disabled={busy}>
          Discard
        </button>
      </div>
      <ConfirmDialog
        open={confirmDiscard}
        tone="danger"
        title="Discard the old list?"
        description={`The ${legacyCount} item${legacyCount === 1 ? '' : 's'} and savings history stored in this browser will be deleted for good.`}
        confirmLabel="Discard"
        onConfirm={() => {
          dismissLegacy()
          setConfirmDiscard(false)
        }}
        onClose={() => setConfirmDiscard(false)}
      />
    </section>
  )
}
