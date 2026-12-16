// Only lets a logged-in user with the right role see the page.
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { dashboardPath } from './paths'
import { FullPageSpinner } from '../components/common/Spinner'

export default function ProtectedRoute({ role, children }) {
  const { session, account, accountError, loading, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageSpinner />
  if (!session) return <Navigate to="/login" state={{ from: location.pathname }} replace />

  if (!account) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
          {accountError || 'Your account details could not be loaded.'}
        </p>
        <button onClick={signOut} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium">
          Log out
        </button>
      </div>
    )
  }

  // Wrong role (e.g. a customer typing /farmer in the address bar): send them to THEIR dashboard.
  if (account.profile.role !== role) return <Navigate to={dashboardPath(account.profile.role)} replace />

  return children
}
