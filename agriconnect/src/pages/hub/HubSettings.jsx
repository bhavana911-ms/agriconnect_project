// Edit the store's exact location (with a draggable pin), opening hours and details.
import { useState } from 'react'
import DashboardShell from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import LocationField from '../../components/common/LocationField'
import { SelectField, TextField } from '../../components/common/TextField'
import { useAuth } from '../../context/useAuth'
import { updateMyHub } from '../../services/hubService'
import { HUB_NAV } from '../../lib/navItems'
import { isValidIndianMobile, normalizePhone, validateRequired } from '../../lib/validators'

const FACILITIES = ['Counter pickup', 'Counter pickup + cold storage', 'Apartment collection point']

export default function HubSettings() {
  const { account, refreshAccount } = useAuth()
  const hub = account.roleData

  const [values, setValues] = useState({
    storeName: hub.store_name,
    phone: hub.phone,
    facility: FACILITIES.includes(hub.pickup_facility) ? hub.pickup_facility : FACILITIES[0],
    opensAt: hub.opens_at.slice(0, 5),
    closesAt: hub.closes_at.slice(0, 5),
    isActive: hub.is_active,
  })
  const [location, setLocation] = useState({ address: hub.address, lat: hub.lat, lng: hub.lng, source: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setSaved(false)
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    const errs = { ...validateRequired(values.storeName, 'storeName', 'Enter the store name.') }
    if (!isValidIndianMobile(values.phone)) errs.phone = 'Enter a valid 10-digit Indian mobile number.'
    if (!values.opensAt) errs.opensAt = 'Enter the opening time.'
    if (!values.closesAt) errs.closesAt = 'Enter the closing time.'
    if (values.opensAt && values.closesAt && values.opensAt >= values.closesAt) {
      errs.closesAt = 'Closing time must be later than opening time.'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    setServerError('')
    setSaved(false)
    try {
      await updateMyHub(hub.id, {
        store_name: values.storeName.trim(),
        phone: normalizePhone(values.phone),
        pickup_facility: values.facility,
        opens_at: values.opensAt,
        closes_at: values.closesAt,
        is_active: values.isActive,
        address: location.address,
        lat: location.lat,
        lng: location.lng,
      })
      await refreshAccount()
      setSaved(true)
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardShell theme="hub" name={account.profile.full_name} navItems={HUB_NAV}>
      <h1 className="mb-4 text-2xl font-bold text-slate-900">Store settings</h1>
      <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {serverError && <Alert type="error">{serverError}</Alert>}
        {saved && <Alert type="success">Store settings saved.</Alert>}

        <TextField label="Store name" name="storeName" value={values.storeName} onChange={onChange} error={errors.storeName} />
        <TextField label="Contact number" name="phone" type="tel" value={values.phone} onChange={onChange} error={errors.phone} />

        <LocationField label="Exact store location" value={location}
          onChange={(loc) => { setSaved(false); setLocation(loc) }} showMap />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Opening time" name="opensAt" type="time" value={values.opensAt} onChange={onChange} error={errors.opensAt} />
          <TextField label="Closing time" name="closesAt" type="time" value={values.closesAt} onChange={onChange} error={errors.closesAt} />
        </div>

        <SelectField label="Pickup facility" name="facility" value={values.facility} onChange={onChange} options={FACILITIES} />

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isActive" checked={values.isActive} onChange={onChange}
            className="h-4 w-4 rounded border-slate-300" />
          Store is active (visible to customers)
        </label>

        <Button type="submit" theme="hub" loading={saving}>Save settings</Button>
      </form>
    </DashboardShell>
  )
}
