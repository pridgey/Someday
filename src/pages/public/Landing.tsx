import { Link } from 'react-router-dom'
import { Gift, ListChecks, PiggyBank } from 'lucide-react'
import { Logo } from '../../components/Logo'

// A deliberately small landing page; phase 6 of docs/redesign.md replaces it.
export function Landing() {
  return (
    <div className="landing">
      <header className="landing-top">
        <Logo />
        <nav className="landing-nav">
          <Link className="button ghost small" to="/login">
            Sign in
          </Link>
          <Link className="button primary small" to="/signup">
            Get started
          </Link>
        </nav>
      </header>

      <main className="landing-hero">
        <p className="eyebrow">Someday</p>
        <h1>
          Everything you want someday, and an easy answer when people <em>ask.</em>
        </h1>
        <p className="landing-lede">
          Keep one list of the things you want. Save toward the big ones, and send a gift link for
          birthdays and holidays so nobody doubles up.
        </p>
        <div className="landing-actions">
          <Link className="button primary" to="/signup">
            Create your list
          </Link>
          <Link className="button ghost" to="/login">
            I have an account
          </Link>
        </div>

        <ul className="landing-points">
          <li>
            <ListChecks size={18} />
            <span>
              <strong>Track</strong> what you want, organised into your own lists.
            </span>
          </li>
          <li>
            <PiggyBank size={18} />
            <span>
              <strong>Save</strong> for it with a gentle monthly plan.
            </span>
          </li>
          <li>
            <Gift size={18} />
            <span>
              <strong>Share</strong> a gift link that shows where to buy each thing.
            </span>
          </li>
        </ul>
      </main>
    </div>
  )
}
