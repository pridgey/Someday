import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Logo } from './Logo'

export function BootScreen({ message = 'Gathering your someday list…' }: { message?: string }) {
  return (
    <div className="boot-screen">
      <div className="boot-mark">
        <Logo />
        <span className="boot-line" />
        <p>{message}</p>
      </div>
    </div>
  )
}

/** Only for signed-in people; everyone else goes to /login and comes back after. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { ready, user } = useAuth()
  const location = useLocation()
  if (!ready) return <BootScreen />
  if (!user) {
    const next = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  return <>{children}</>
}

/** Landing and auth pages: signed-in people go straight to the app. */
export function PublicOnly({ children }: { children: ReactNode }) {
  const { ready, user } = useAuth()
  if (!ready) return <BootScreen />
  if (user) return <Navigate to="/app" replace />
  return <>{children}</>
}
