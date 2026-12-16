// Login / register pages: logged-in users are sent straight to their own dashboard.
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { dashboardPath } from './paths'
import { FullPageSpinner } from '../components/common/Spinner'

export default function PublicOnlyRoute({ children }) {
  const { session, account, accountError, loading, signOut } = useAuth()
  if (loading) return <FullPageSpinner />
  if (account) return <Navigate to={dashboardPath(account.profile.role)} replace />

  // Logged in, but the account details could not be loaded: show the real reason.
  if (session && accountError) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          We could not load your account: {accountError}
        </p>
        <button onClick={signOut} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium">
          Log out
        </button>
      </div>
    )
  }
  return children
}