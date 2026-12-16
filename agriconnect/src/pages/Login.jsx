import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/common/AuthLayout'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import { TextField } from '../components/common/TextField'
import { loginUser } from '../services/authService'
import { isValidEmail } from '../lib/validators'

export default function Login() {
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const onChange = (e) => setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = {}
    if (!isValidEmail(values.email)) errs.email = 'Enter a valid email address.'
    if (!values.password) errs.password = 'Enter your password.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    setServerError('')
    try {
      await loginUser(values.email, values.password)
      // On success the PublicOnlyRoute wrapper sends the user to the right dashboard automatically.
       } catch (err) {
      setServerError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in with the email and password you registered with.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Email" name="email" type="email" value={values.email} onChange={onChange}
          error={errors.email} autoComplete="email" />
        <TextField label="Password" name="password" type="password" value={values.password}
          onChange={onChange} error={errors.password} autoComplete="current-password" />
        <Button type="submit" loading={submitting} className="w-full">Log in</Button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-600">
        <p className="mb-2">New to AgriConnect? Register as:</p>
        <div className="flex flex-wrap gap-3">
          <Link className="font-semibold text-farm-700 hover:underline" to="/register/farmer">Farmer</Link>
          <Link className="font-semibold text-shop-700 hover:underline" to="/register/customer">Customer</Link>
          <Link className="font-semibold text-hub-700 hover:underline" to="/register/hub">Hub Partner</Link>
        </div>
      </div>
    </AuthLayout>
  )
}
