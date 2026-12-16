import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/common/AuthLayout'
import AccountFields from '../components/common/AccountFields'
import LocationField from '../components/common/LocationField'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import { TextField } from '../components/common/TextField'
import { registerUser } from '../services/authService'
import { EMPTY_LOCATION } from '../services/locationService'
import { normalizePhone, validateAccount, validateLocation, validateRadius } from '../lib/validators'

export default function RegisterFarmer() {
  const [values, setValues] = useState({
    fullName: '', email: '', phone: '', password: '', confirmPassword: '', maxKm: '20',
  })
  const [location, setLocation] = useState(EMPTY_LOCATION)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)

  const onChange = (e) => setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = { ...validateAccount(values), ...validateLocation(location, true), ...validateRadius(values.maxKm) }
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    setServerError('')
    try {
      const result = await registerUser({
        email: values.email,
        password: values.password,
        role: 'farmer',
        details: {
          full_name: values.fullName.trim(),
          phone: normalizePhone(values.phone),
          farm_address: location.address,
          lat: location.lat,
          lng: location.lng,
          max_delivery_km: Number(values.maxKm),
        },
      })
      if (result.needsEmailConfirmation) setNeedsConfirm(true)
      // Otherwise the user is logged in and PublicOnlyRoute opens the farmer dashboard.
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (needsConfirm) {
    return (
      <AuthLayout theme="farmer" title="Check your email">
        <Alert type="success">
          We sent a confirmation link to {values.email}. Click it, then <Link className="font-semibold underline" to="/login">log in</Link>.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout theme="farmer" title="Register as a Farmer"
      subtitle="Create your account to start listing crops for customers near you.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert type="error">{serverError}</Alert>}
        <AccountFields values={values} onChange={onChange} errors={errors} />
        <LocationField label="Farm location" value={location} onChange={setLocation} error={errors.location} showMap />
        <TextField label="Maximum delivery distance (km)" name="maxKm" type="number" min="1" max="500"
          value={values.maxKm} onChange={onChange} error={errors.maxKm}
          hint="Only pickup hubs within this distance of your farm can order from you." />
        <Button type="submit" theme="farmer" loading={submitting} className="w-full">Create farmer account</Button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        Already registered? <Link className="font-semibold text-farm-700 hover:underline" to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}
