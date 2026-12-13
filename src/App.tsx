import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { PublicOnly, RequireAuth } from './components/Guards'
import { UiProvider } from './context/UiContext'
import { Dashboard } from './pages/Dashboard'
import { Wants } from './pages/Wants'
import { Savings } from './pages/Savings'
import { SettingsPage } from './pages/Settings'
import { AuthPage } from './pages/public/AuthPage'
import { Landing } from './pages/public/Landing'
import { GiftPage } from './pages/public/GiftPage'
import { ShareWizard } from './pages/ShareWizard'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
      <Route path="/login" element={<PublicOnly><AuthPage key="login" mode="login" /></PublicOnly>} />
      <Route path="/signup" element={<PublicOnly><AuthPage key="signup" mode="signup" /></PublicOnly>} />
      <Route path="/reset" element={<AuthPage key="reset" mode="reset" />} />
      <Route path="/u/:key" element={<GiftPage />} />
      <Route
        path="/app"
        element={
          <RequireAuth>
            <UiProvider>
              <AppShell />
            </UiProvider>
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="wants" element={<Wants />} />
        <Route path="lists/:listId" element={<Wants />} />
        <Route path="wishlist" element={<Navigate to="/app/wants" replace />} />
        <Route path="savings" element={<Savings />} />
        <Route path="plan" element={<Navigate to="/app/savings" replace />} />
        <Route path="activity" element={<Navigate to="/app/savings" replace />} />
        <Route path="share" element={<ShareWizard />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
