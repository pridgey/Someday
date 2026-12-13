import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { UserInfo } from '../types'
import {
  changePassword as changePasswordRequest,
  currentUser,
  mapUser,
  newShareKey,
  pb,
  refreshSession,
  requestPasswordReset,
  signIn as signInRequest,
  signOut as signOutRequest,
  signUp as signUpRequest,
  updateUser,
} from '../lib/pocketbase'

interface AuthContextValue {
  /** False until the saved session has been checked. */
  ready: boolean
  user: UserInfo | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signOut: () => void
  requestReset: (email: string) => Promise<void>
  updateName: (name: string) => Promise<void>
  changePassword: (oldPassword: string, password: string) => Promise<void>
  regenerateShareKey: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<UserInfo | null>(() => currentUser())

  useEffect(() => {
    let active = true
    void refreshSession().then((validated) => {
      if (!active) return
      setUser(validated)
      setReady(true)
    })
    // Follows sign-in and sign-out in this tab and (through storage events) in other tabs.
    const off = pb.authStore.onChange((_token, record) => {
      setUser(pb.authStore.isValid ? mapUser(record) : null)
    })
    return () => {
      active = false
      off()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    setUser(await signInRequest(email, password))
  }, [])

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setUser(await signUpRequest(name, email, password))
  }, [])

  const signOut = useCallback(() => {
    signOutRequest()
    setUser(null)
  }, [])

  const requestReset = useCallback(async (email: string) => {
    await requestPasswordReset(email)
  }, [])

  const requireUser = useCallback(() => {
    if (!user) throw new Error('Sign in to continue.')
    return user
  }, [user])

  const updateName = useCallback(
    async (name: string) => {
      setUser(await updateUser(requireUser().id, { name }))
    },
    [requireUser],
  )

  const changePassword = useCallback(
    async (oldPassword: string, password: string) => {
      await changePasswordRequest(requireUser(), oldPassword, password)
      setUser(currentUser())
    },
    [requireUser],
  )

  const regenerateShareKey = useCallback(async () => {
    setUser(await updateUser(requireUser().id, { shareKey: newShareKey() }))
  }, [requireUser])

  return (
    <AuthContext.Provider
      value={{
        ready,
        user,
        signIn,
        signUp,
        signOut,
        requestReset,
        updateName,
        changePassword,
        regenerateShareKey,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
