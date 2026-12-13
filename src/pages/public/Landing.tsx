import { Link } from 'react-router-dom'
import { ArrowRight, Check, EyeOff, Gift, Link2, ListChecks, Lock, PiggyBank, RefreshCw, Smartphone } from 'lucide-react'
import { Logo } from '../../components/Logo'
import { ANDROID_APK_URL } from '../../lib/android'

export function Landing() {
  return (
    <div className="landing">
      <header className="landing-top">
        <Logo />
        <nav className="landing-nav" aria-label="Account">
          <Link className="button ghost small" to="/login">
            Sign in
          </Link>
          <Link className="button primary small" to="/signup">
            Get started
          </Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="eyebrow">A wishlist that keeps the surprise</p>
            <h1>
              Everything you want someday, and an easy answer when people <em>ask.</em>
            </h1>
            <p className="landing-lede">
              Keep one list of the things you want. Send a gift link for birthdays and holidays — people can say
              what they’re getting, and you’ll never see it. Save up for the big ones yourself.
            </p>
            <div className="landing-actions">
              <Link className="button primary" to="/signup">
                Create your list <ArrowRight size={16} />
              </Link>
              <Link className="button ghost" to="/login">
                I have an account
              </Link>
            </div>
            <p className="landing-fineprint">No ads, no tracking, no affiliate links.</p>
          </div>

          <div className="landing-preview" aria-hidden="true">
            <div className="preview-window">
              <p className="preview-eyebrow">Christmas</p>
              <p className="preview-title">
                Sam’s <em>wants.</em>
              </p>
              <div className="preview-card">
                <span className="preview-photo tone-a" />
                <div>
                  <span className="preview-note">Really wants this</span>
                  <div className="preview-line">
                    <strong>Chef’s knife</strong>
                    <span>$80</span>
                  </div>
                  <div className="preview-stores">
                    <span>Amazon</span>
                    <span>Sur La Table</span>
                  </div>
                  <span className="preview-claim">
                    <Gift size={12} /> I’m getting this
                  </span>
                </div>
              </div>
              <div className="preview-card">
                <span className="preview-photo tone-b" />
                <div>
                  <div className="preview-line">
                    <strong>Wool socks</strong>
                    <span>$24</span>
                  </div>
                  <div className="preview-stores">
                    <span className="search">Search Target · Walmart · Amazon</span>
                  </div>
                  <span className="preview-claim">
                    <Gift size={12} /> I’m getting this
                  </span>
                </div>
              </div>
              <div className="preview-card taken">
                <span className="preview-photo tone-c" />
                <div>
                  <div className="preview-line">
                    <strong>Board game</strong>
                    <span>$45</span>
                  </div>
                  <span className="preview-taken">
                    <Check size={12} /> Aunt Jo’s getting this
                  </span>
                </div>
              </div>
            </div>
            <div className="preview-float">
              <PiggyBank size={16} />
              <div>
                <strong>New bike</strong>
                <span>$310 of $900 · covered by June</span>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-steps" aria-labelledby="how-title">
          <h2 id="how-title">
            How it <em>works.</em>
          </h2>
          <div className="landing-step-grid">
            <article>
              <span className="landing-step-icon">
                <ListChecks size={20} />
              </span>
              <h3>Keep one list</h3>
              <p>
                Add anything you want, sorted into lists like Kitchen or Books. Paste where to buy it, add a photo,
                note the size or colour.
              </p>
            </article>
            <article>
              <span className="landing-step-icon">
                <Link2 size={20} />
              </span>
              <h3>Send a gift link</h3>
              <p>
                Pick which lists to include and a price limit. Someday makes the link — family see store buttons, or
                quick searches at the usual retailers.
              </p>
            </article>
            <article>
              <span className="landing-step-icon">
                <PiggyBank size={20} />
              </span>
              <h3>Save for the big ones</h3>
              <p>
                Switch on “Saving for this” and name a monthly amount. Someday works out what comes first and when
                each thing is within reach.
              </p>
            </article>
          </div>
        </section>

        <section className="landing-promise" aria-labelledby="promise-title">
          <div>
            <p className="eyebrow light">The surprise stays a surprise</p>
            <h2 id="promise-title">Nobody doubles up. You never peek.</h2>
          </div>
          <ul>
            <li>
              <EyeOff size={18} />
              <span>
                <strong>Claims are hidden from you.</strong> Givers mark what they’re getting on the link; your
                list never shows it.
              </span>
            </li>
            <li>
              <Lock size={18} />
              <span>
                <strong>Private stays private.</strong> Keep anything off every link with one switch. Your notes are
                never shared.
              </span>
            </li>
            <li>
              <RefreshCw size={18} />
              <span>
                <strong>Links you can take back.</strong> Reset them all in one click, and every old link stops
                working.
              </span>
            </li>
          </ul>
        </section>

        <section className="landing-cta">
          <h2>
            Start with the next thing you <em>want.</em>
          </h2>
          <div className="landing-actions">
            <Link className="button primary" to="/signup">
              Create your list <ArrowRight size={16} />
            </Link>
            <a className="button ghost" href={ANDROID_APK_URL}>
              <Smartphone size={16} /> Get the Android app
            </a>
          </div>
          <p className="landing-fineprint">The Android app installs straight from GitHub. Android 9 or newer.</p>
        </section>
      </main>

      <footer className="landing-footer">
        <Logo />
        <span>Made for the things worth waiting for.</span>
      </footer>
    </div>
  )
}
