import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Check, ExternalLink, Gift, LoaderCircle, Search, Undo2, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { formatMoney } from '../../lib/money'
import { cleanTitle } from '../../lib/giftLinks'
import { retailerSearches, storeName } from '../../lib/stores'
import {
  PublicApiError,
  claimItem,
  fetchGiftPage,
  publicImageSrc,
  unclaimItem,
  type GiftPageData,
  type PublicItem,
} from '../../lib/publicApi'
import { Logo } from '../../components/Logo'

type PriceBand = 'all' | 'under25' | '25to75' | 'over75'
const BANDS: Array<{ value: PriceBand; label: string; test: (price: number) => boolean }> = [
  { value: 'all', label: 'Everything', test: () => true },
  { value: 'under25', label: 'Under 25', test: (price) => price < 25 },
  { value: '25to75', label: '25–75', test: (price) => price >= 25 && price <= 75 },
  { value: 'over75', label: '75+', test: (price) => price > 75 },
]

const PRIORITY_NOTE: Record<PublicItem['priority'], string> = {
  high: 'Really wants this',
  medium: '',
  low: '',
}

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

export function GiftPage() {
  const { key = '' } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const [data, setData] = useState<GiftPageData | null>(null)
  const [error, setError] = useState<PublicApiError | null>(null)
  const [band, setBand] = useState<PriceBand>('all')
  const [claiming, setClaiming] = useState<PublicItem | null>(null)
  const [notice, setNotice] = useState('')
  const [ownerConfirmed, setOwnerConfirmed] = useState(false)
  const title = cleanTitle(params.get('title') ?? '')
  const isOwner = Boolean(user?.shareKey && user.shareKey === key)
  useNoIndex()

  const query = params.toString()
  const load = useCallback(async () => {
    try {
      setData(await fetchGiftPage(key, new URLSearchParams(query)))
      setError(null)
    } catch (caught) {
      setError(caught instanceof PublicApiError ? caught : new PublicApiError('Something went wrong.', 500))
    }
  }, [key, query])

  useEffect(() => {
    if (isOwner && !ownerConfirmed) return
    void load()
  }, [load, isOwner, ownerConfirmed])

  const ownerName = data?.owner.name || ''
  useEffect(() => {
    const who = ownerName ? `${ownerName}’s wants` : 'Wants'
    document.title = title ? `${who} · ${title}` : who
  }, [ownerName, title])

  const currency = data?.currency ?? 'USD'
  const visible = useMemo(() => {
    if (!data) return []
    const test = BANDS.find((entry) => entry.value === band)?.test ?? (() => true)
    // Still-open things first; the server already sorts by how much they're wanted.
    return data.items
      .filter((item) => test(item.price))
      .sort((a, b) => Number(a.claimed && !a.claimedByYou) - Number(b.claimed && !b.claimedByYou))
  }, [data, band])
  const bandsInUse = BANDS.filter((entry) => entry.value === 'all' || data?.items.some((item) => entry.test(item.price)))

  async function handleUndo(item: PublicItem) {
    try {
      await unclaimItem(key, item.id)
      setNotice(`Okay — ${item.name} is up for grabs again.`)
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'Couldn’t undo that.')
    }
    await load()
  }

  if (isOwner && !ownerConfirmed) {
    return (
      <GiftShell>
        <div className="gift-state">
          <Gift size={28} />
          <h1>This is your own gift link.</h1>
          <p>
            Opening it shows which things people have said they’re getting. If you’d like to keep the surprise, head
            back to your list.
          </p>
          <div className="gift-state-actions">
            <Link className="button primary" to="/app">
              Back to my list
            </Link>
            <button className="button ghost" type="button" onClick={() => setOwnerConfirmed(true)}>
              Show me anyway
            </button>
          </div>
        </div>
      </GiftShell>
    )
  }

  if (error) {
    return (
      <GiftShell>
        <div className="gift-state">
          <Gift size={28} />
          <h1>{error.status === 404 ? 'This link isn’t active.' : 'Something went wrong.'}</h1>
          <p>
            {error.status === 404
              ? 'It may have been replaced with a new one. Ask whoever sent it for a fresh link.'
              : error.message}
          </p>
          {error.status !== 404 && (
            <button className="button primary" type="button" onClick={() => void load()}>
              Try again
            </button>
          )}
        </div>
      </GiftShell>
    )
  }

  if (!data) {
    return (
      <GiftShell>
        <div className="gift-state">
          <LoaderCircle size={24} className="spin" />
          <p>Opening the list…</p>
        </div>
      </GiftShell>
    )
  }

  const openCount = data.items.filter((item) => !item.claimed).length

  return (
    <GiftShell>
      <header className="gift-header">
        <p className="eyebrow">{title || 'A gift list'}</p>
        <h1>
          {ownerName ? (
            <>
              {ownerName}’s <em>wants.</em>
            </>
          ) : (
            <>
              Things they <em>want.</em>
            </>
          )}
        </h1>
        <p className="gift-lede">
          {data.items.length === 0
            ? 'Nothing here right now.'
            : `${openCount} of ${data.items.length} still up for grabs. Tap “I’m getting this” so nobody doubles up — ${ownerName || 'they'} won’t be told.`}
        </p>
      </header>

      {notice && (
        <div className="gift-notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {bandsInUse.length > 2 && (
        <nav className="gift-bands" aria-label="Price">
          {bandsInUse.map((entry) => (
            <button
              key={entry.value}
              type="button"
              className={`list-chip ${band === entry.value ? 'active' : ''}`}
              onClick={() => setBand(entry.value)}
              aria-pressed={band === entry.value}
            >
              {entry.value === 'all' ? entry.label : bandLabel(entry.value, currency)}
            </button>
          ))}
        </nav>
      )}

      <div className="gift-grid">
        {visible.map((item) => (
          <GiftCard
            key={item.id}
            item={item}
            currency={currency}
            onClaim={() => setClaiming(item)}
            onUndo={() => void handleUndo(item)}
          />
        ))}
      </div>

      {claiming && (
        <ClaimSheet
          item={claiming}
          onClose={() => setClaiming(null)}
          onClaim={async (name) => {
            try {
              await claimItem(key, claiming.id, name)
              setNotice(`Thanks! ${claiming.name} is marked as yours.`)
            } catch (caught) {
              setNotice(
                caught instanceof PublicApiError && caught.status === 409
                  ? 'Someone else just said they’re getting that one.'
                  : caught instanceof Error
                    ? caught.message
                    : 'Couldn’t save that.',
              )
            }
            setClaiming(null)
            await load()
          }}
        />
      )}
    </GiftShell>
  )
}

function bandLabel(band: PriceBand, currency: string): string {
  const money = (value: number) => formatMoney(value * 100, currency)
  if (band === 'under25') return `Under ${money(25)}`
  if (band === '25to75') return `${money(25)}–${money(75)}`
  return `${money(75)}+`
}

function GiftShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="gift-page">
      <div className="gift-wrap">{children}</div>
      <footer className="gift-footer">
        <Link to="/" aria-label="Someday">
          <Logo />
        </Link>
        <span>Make your own list — it’s free.</span>
      </footer>
    </div>
  )
}

function GiftCard({
  item,
  currency,
  onClaim,
  onUndo,
}: {
  item: PublicItem
  currency: string
  onClaim: () => void
  onUndo: () => void
}) {
  const [failed, setFailed] = useState(false)
  const image = publicImageSrc(item)
  const takenByOther = item.claimed && !item.claimedByYou
  const note = PRIORITY_NOTE[item.priority]

  return (
    <article className={`gift-card ${takenByOther ? 'is-taken' : ''} ${item.claimedByYou ? 'is-yours' : ''}`}>
      {image && !failed && (
        <div className="gift-photo">
          <img src={image} alt="" loading="lazy" onError={() => setFailed(true)} />
        </div>
      )}
      <div className="gift-card-body">
        {note && !item.claimed && <span className="gift-note">{note}</span>}
        <div className="gift-card-title">
          <h2>{item.name}</h2>
          <span className="gift-price">{formatMoney(Math.round(item.price * 100), currency)}</span>
        </div>
        {item.details && <p className="gift-details">{item.details}</p>}

        {!takenByOther && (
          <div className="gift-stores">
            {item.links.length > 0 ? (
              item.links.map((link) => (
                <a key={link} className="store-button" href={link} target="_blank" rel="noreferrer noopener nofollow">
                  {storeName(link)} <ExternalLink size={12} />
                </a>
              ))
            ) : (
              <>
                <span className="gift-search-label">
                  <Search size={12} /> Search for it at
                </span>
                {retailerSearches(item.name).map((store) => (
                  <a
                    key={store.name}
                    className="store-button subtle"
                    href={store.url}
                    target="_blank"
                    rel="noreferrer noopener nofollow"
                  >
                    {store.name}
                  </a>
                ))}
              </>
            )}
          </div>
        )}

        <div className="gift-card-footer">
          {item.claimedByYou ? (
            <>
              <span className="gift-status yours">
                <Check size={15} /> You’re getting this
              </span>
              <button className="text-button" type="button" onClick={onUndo}>
                <Undo2 size={13} /> Undo
              </button>
            </>
          ) : takenByOther ? (
            <span className="gift-status taken">
              <Gift size={15} /> {item.claimedBy ? `${item.claimedBy}’s getting this` : 'Someone’s getting this'}
            </span>
          ) : (
            <button className="button primary small" type="button" onClick={onClaim}>
              <Gift size={14} /> I’m getting this
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

function ClaimSheet({
  item,
  onClose,
  onClaim,
}: {
  item: PublicItem
  onClose: () => void
  onClaim: (name: string) => Promise<void>
}) {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('someday.claims.name') ?? ''
    } catch {
      return ''
    }
  })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      localStorage.setItem('someday.claims.name', name.trim())
    } catch {
      // Remembering the name is optional.
    }
    await onClaim(name)
  }

  return (
    <div className="dialog-layer" role="presentation">
      <button className="dialog-scrim" type="button" onClick={busy ? undefined : onClose} aria-label="Close" />
      <form className="dialog claim-dialog" role="dialog" aria-modal="true" aria-label="I’m getting this" onSubmit={handleSubmit}>
        <button className="dialog-close" type="button" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={17} />
        </button>
        <h3>You’re getting {item.name}?</h3>
        <p>We’ll mark it so nobody else buys it too. They won’t be told.</p>
        <label className="field">
          <span className="field-label">
            Your name <span className="optional">optional, shown to other givers</span>
          </span>
          <input
            className="text-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder="e.g. Aunt Sam"
            autoFocus
          />
        </label>
        <div className="dialog-actions">
          <button className="button ghost" type="button" onClick={onClose} disabled={busy}>
            Not yet
          </button>
          <button className="button primary" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Yes, I’m getting it'}
          </button>
        </div>
      </form>
    </div>
  )
}
