import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Copy, EyeOff, Gift, Lock, Share2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { currencySymbol, formatMoney, parseMoney } from '../lib/money'
import {
  TITLE_MAX,
  describeGiftLink,
  giftLinkUrl,
  itemMatches,
  type GiftLinkOptions,
} from '../lib/giftLinks'
import { PageHeader } from '../components/PageHeader'

type PriceChoice = 'any' | '25' | '50' | '100' | 'custom'
const STEPS = ['Lists', 'Price', 'Your link'] as const
const TITLE_SUGGESTIONS = ['Birthday', 'Christmas', 'Holidays', 'Housewarming']

export function ShareWizard() {
  const { lists, items, settings } = useApp()
  const { user } = useAuth()
  const { toast } = useToast()
  const [step, setStep] = useState(0)
  const [allLists, setAllLists] = useState(true)
  const [selected, setSelected] = useState<string[]>(() => lists.map((list) => list.slug))
  const [price, setPrice] = useState<PriceChoice>('any')
  const [customMax, setCustomMax] = useState('')
  const [title, setTitle] = useState('')
  const [copied, setCopied] = useState(false)
  const currency = settings.currency
  const symbol = currencySymbol(currency)

  const max = useMemo(() => {
    if (price === 'any') return null
    if (price === 'custom') {
      const cents = parseMoney(customMax)
      return cents > 0 ? Math.ceil(cents / 100) : null
    }
    return Number(price)
  }, [price, customMax])

  const options: GiftLinkOptions = useMemo(
    () => ({
      // Keep list order stable so the same choices make the same link.
      lists: allLists ? null : lists.filter((list) => selected.includes(list.slug)).map((list) => list.slug),
      max,
      title,
    }),
    [allLists, lists, selected, max, title],
  )

  const url = user?.shareKey ? giftLinkUrl(window.location.origin, user.shareKey, options) : ''
  // The only feedback about contents: whether the link would be empty.
  const empty = useMemo(() => !items.some((item) => itemMatches(item, lists, options)), [items, lists, options])
  const listStepValid = allLists || selected.length > 0
  const priceStepValid = price !== 'custom' || max !== null
  const canNext = step === 0 ? listStepValid : step === 1 ? priceStepValid : true

  function toggleList(slug: string) {
    setSelected((current) => (current.includes(slug) ? current.filter((value) => value !== slug) : [...current, slug]))
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast('Link copied. Send it to whoever asked.')
      window.setTimeout(() => setCopied(false), 2400)
    } catch {
      toast('Couldn’t copy automatically. Select the link and copy it.', 'error')
    }
  }

  async function share() {
    try {
      await navigator.share({ title: title ? `${settings.name || 'My'} wants · ${title}` : 'My wants', url })
    } catch {
      // Cancelled.
    }
  }

  return (
    <div className="page share-page">
      <PageHeader
        eyebrow="Gift link"
        title={
          <>
            Make a <em>gift link.</em>
          </>
        }
        description="Choose what people see. You won’t see the result here — that keeps the surprise."
      />

      <div className="wizard card">
        <ol className="wizard-steps" aria-label="Steps">
          {STEPS.map((label, index) => (
            <li key={label} className={index === step ? 'current' : index < step ? 'done' : ''} aria-current={index === step ? 'step' : undefined}>
              <span className="wizard-step-dot">{index < step ? <Check size={13} /> : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <section className="wizard-panel" aria-labelledby="wizard-lists">
            <h2 id="wizard-lists">Which lists should it include?</h2>
            <label className="wizard-option wide">
              <input type="checkbox" checked={allLists} onChange={(event) => setAllLists(event.target.checked)} />
              <span>
                <strong>All my lists</strong>
                <small>Lists you make later are included too.</small>
              </span>
            </label>
            {!allLists && (
              <div className="wizard-options">
                {lists.map((list) => (
                  <label className="wizard-option" key={list.id}>
                    <input type="checkbox" checked={selected.includes(list.slug)} onChange={() => toggleList(list.slug)} />
                    <span>
                      <strong>{list.name}</strong>
                    </span>
                  </label>
                ))}
              </div>
            )}
            {!listStepValid && <p className="wizard-hint warn">Pick at least one list.</p>}
          </section>
        )}

        {step === 1 && (
          <section className="wizard-panel" aria-labelledby="wizard-price">
            <h2 id="wizard-price">Any price limit?</h2>
            <div className="wizard-options price" role="radiogroup" aria-label="Price limit">
              {(['any', '25', '50', '100', 'custom'] as PriceChoice[]).map((choice) => (
                <label className="wizard-option" key={choice}>
                  <input type="radio" name="price" checked={price === choice} onChange={() => setPrice(choice)} />
                  <span>
                    <strong>
                      {choice === 'any'
                        ? 'Any price'
                        : choice === 'custom'
                          ? 'Custom'
                          : `Under ${formatMoney(Number(choice) * 100, currency)}`}
                    </strong>
                  </span>
                </label>
              ))}
            </div>
            {price === 'custom' && (
              <div className="field wizard-custom">
                <span className="field-label">Up to</span>
                <div className="money-input">
                  <span className="money-prefix">{symbol}</span>
                  <input
                    className="text-input"
                    value={customMax}
                    onChange={(event) => setCustomMax(event.target.value)}
                    placeholder="75"
                    inputMode="decimal"
                    aria-label="Maximum price"
                    autoFocus
                  />
                </div>
              </div>
            )}
            <p className="wizard-hint">Items priced at the limit are included.</p>
          </section>
        )}

        {step === 2 && (
          <section className="wizard-panel" aria-labelledby="wizard-link">
            <h2 id="wizard-link">Name it and send it.</h2>
            <label className="field">
              <span className="field-label">
                Title <span className="optional">optional, shown at the top</span>
              </span>
              <input
                className="text-input"
                value={title}
                onChange={(event) => setTitle(event.target.value.slice(0, TITLE_MAX))}
                placeholder="Christmas"
                maxLength={TITLE_MAX}
              />
            </label>
            <div className="title-suggestions">
              {TITLE_SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" className="list-chip" onClick={() => setTitle(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>

            <div className="link-summary">
              <Gift size={18} />
              <div>
                <span className="mini-label">This link shows</span>
                <strong>{describeGiftLink(options, lists, currency)}</strong>
              </div>
            </div>

            {empty && (
              <div className="wizard-warning" role="alert">
                <AlertTriangle size={16} />
                <span>Nothing on your lists matches yet, so this link would show an empty page.</span>
              </div>
            )}

            <div className="link-box">
              <input className="text-input" value={url} readOnly aria-label="Gift link" onFocus={(event) => event.target.select()} />
              <button className="button primary" type="button" onClick={() => void copy()} disabled={!url}>
                {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy link'}
              </button>
              {typeof navigator.share === 'function' && (
                <button className="button ghost" type="button" onClick={() => void share()} disabled={!url}>
                  <Share2 size={16} /> Share
                </button>
              )}
            </div>

            <ul className="wizard-notes">
              <li>
                <Lock size={14} /> Items marked private never appear.
              </li>
              <li>
                <EyeOff size={14} /> People can mark things they’re getting. Opening the link yourself will show you
                what’s been claimed.
              </li>
              <li>
                <ArrowRight size={14} /> Changed your mind about every link you’ve sent?{' '}
                <Link to="/app/settings">Reset your gift links</Link> in Settings.
              </li>
            </ul>
          </section>
        )}

        <div className="wizard-footer">
          {step > 0 ? (
            <button className="button ghost" type="button" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 && (
            <button className="button primary" type="button" onClick={() => setStep(step + 1)} disabled={!canNext}>
              Next <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
