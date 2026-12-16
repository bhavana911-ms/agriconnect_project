import { THEMES } from '../../lib/themes'
import { Spinner } from './Spinner'

export default function Button({ theme = 'farmer', loading = false, className = '', children, ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${THEMES[theme].button} ${className}`}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  )
}
