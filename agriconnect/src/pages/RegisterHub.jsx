import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/common/AuthLayout'
import AccountFields from '../components/common/AccountFields'
import LocationField from '../components/common/LocationField'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import { TextField, SelectField } from '../components/common/TextField'
import { registerUser } from '../services/authService'
import { EMPTY_LOCATION } from '../services/locationService'
import { normalizePhone, validateAccount, validateLocation, validateRequired } from '../lib/validators'

const FACILITIES = ['Counter pickup', 'Counter pickup + cold storage', 'Apartment collection point']

export default function RegisterHub() {
  // fullName = the owner's name
  const [values, setValues] = useState({
    storeName: '', fullName: '', email: '', phone: '', password: '', confirmPassword: '',
    facility: FACILITIES[0], opensAt: '09:00', closesAt: '21:00',
  })
  const [location, setLocation] = useState(EMPTY_LOCATION)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [needsConfirm, setNeedsConfirm] = useState(false)

  const onChange = (e) => setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const errs = {
      ...validateRequired(values.storeName, 'storeName', 'Enter the store name.'),
      ...validateAccount(values),
      ...validateLocation(location, true),
    }
    if (!values.opensAt) errs.opensAt = 'Enter the opening time.'
    if (!values.closesAt) errs.closesAt = 'Enter the closing time.'
    if (values.opensAt && values.closesAt && values.opensAt >= values.closesAt) {
      errs.closesAt = 'Closing time must be later than opening time.'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSubmitting(true)
    setServerError('')
    try {
      const result = await registerUser({
        email: values.email,
        password: values.password,
        role: 'hub',
        details: {
          full_name: values.fullName.trim(),
          owner_name: values.fullName.trim(),
          store_name: values.storeName.trim(),
          phone: normalizePhone(values.phone),
          address: location.address,
          lat: location.lat,
          lng: location.lng,
          pickup_facility: values.facility,
          opens_at: values.opensAt,
          closes_at: values.closesAt,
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
      <AuthLayout theme="hub" title="Check your email">
        <Alert type="success">
          We sent a confirmation link to {values.email}. Click it, then <Link className="font-semibold underline" to="/login">log in</Link>.
        </Alert>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout theme="hub" title="Register as a Hub Partner"
      subtitle="Register your Kirana store or apartment collection point as a pickup hub.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField label="Store name" name="storeName" value={values.storeName} onChange={onChange}
          error={errors.storeName} />
        <AccountFields values={values} onChange={onChange} errors={errors} nameLabel="Owner name" />
        <LocationField label="Exact store location" value={location} onChange={setLocation}
          error={errors.location} showMap />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Opening time" name="opensAt" type="time" value={values.opensAt}
            onChange={onChange} error={errors.opensAt} />
          <TextField label="Closing time" name="closesAt" type="time" value={values.closesAt}
            onChange={onChange} error={errors.closesAt} />
        </div>
        <SelectField label="Pickup facility" name="facility" value={values.facility} onChange={onChange}
          options={FACILITIES} />
        <Button type="submit" theme="hub" loading={submitting} className="w-full">Create hub account</Button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        Already registered? <Link className="font-semibold text-hub-700 hover:underline" to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}
