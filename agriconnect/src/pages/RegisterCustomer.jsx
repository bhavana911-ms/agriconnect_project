import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/common/AuthLayout'
import AccountFields from '../components/common/AccountFields'
import LocationField from '../components/common/LocationField'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import { registerUser } from '../services/authService'
import { EMPTY_LOCATION } from '../services/locationService'
import { normalizePhone, validateAccount } from '../lib/validators'

export default function RegisterCustomer() {
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [location, setLocation] = useState(EMPTY_LOCATION)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)

  const onChange = (e) => setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = validateAccount(values)
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    setServerError('')
    try {
      const result = await registerUser({
        email: values.email,
        password: values.password,
        role: 'customer',
        details: {
          full_name: values.fullName.trim(),
          phone: normalizePhone(values.phone),
          address: location.address || null,
          lat: location.lat,
          lng: location.lng,
        },
      })
      if (result.needsEmailConfirmation) setNeedsConfirm(true)
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (needsConfirm) {
    return (
      <AuthLayout theme="customer" title="Check your email">
        <Alert type="success">
          We sent a confirmation link to {values.email}. Click it, then <Link className="font-semibold underline" to="/login">log in</Link>.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout theme="customer" title="Register as a Customer"
      subtitle="Create your account to buy fresh produce from farms near you.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert type="error">{serverError}</Alert>}
        <AccountFields values={values} onChange={onChange} errors={errors} />
        <LocationField label="Your location (optional)" value={location} onChange={setLocation} />
        <p className="text-xs text-slate-500">
          You can skip this now. We will ask for your location again when you browse, so we can show nearby pickup stores.
        </p>
        <Button type="submit" theme="customer" loading={submitting} className="w-full">Create customer account</Button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        Already registered? <Link className="font-semibold text-shop-700 hover:underline" to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}
