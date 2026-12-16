// Add a new crop, or edit an existing one (route: /farmer/crops/new and /farmer/crops/:id/edit).
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import DashboardShell from '../../components/common/DashboardShell'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import { Spinner } from '../../components/common/Spinner'
import { SelectField, TextAreaField, TextField } from '../../components/common/TextField'
import { useAuth } from '../../context/useAuth'
import { fetchCategories, fetchCrop, saveCrop } from '../../services/cropService'
import { validateImage } from '../../lib/image'
import { todayIST } from '../../lib/format'
import { FARMER_NAV } from '../../lib/navItems'

const FRESHNESS = [
  { value: '', label: 'Select freshness' },
  { value: 'Harvested today', label: 'Harvested today' },
  { value: 'Harvested 1-2 days ago', label: 'Harvested 1-2 days ago' },
  { value: 'Harvested 3-5 days ago', label: 'Harvested 3-5 days ago' },
]
const GRADES = [
  { value: 'A', label: 'A (Premium)' },
  { value: 'B', label: 'B (Good)' },
  { value: 'C', label: 'C (Standard)' },
]

function validate(v, isEdit) {
  const e = {}
  const name = v.name.trim()
  if (name.length < 2 || name.length > 60) e.name = 'Enter the crop name (2 to 60 characters).'
  if (!v.categoryId) e.categoryId = 'Choose a category.'
  const price = Number(v.price)
  if (!v.price || !(price > 0) || price > 100000) e.price = 'Enter a price per kg greater than 0.'
  const qty = Number(v.qty)
  if (v.qty === '' || Number.isNaN(qty) || qty < 0 || qty > 100000) e.qty = 'Enter the total kg available.'
  else if (!isEdit && qty === 0) e.qty = 'Enter a quantity greater than 0.'
  const minD = Number(v.minDispatch || 0)
  if (Number.isNaN(minD) || minD < 0) e.minDispatch = 'Enter 0 or more.'
  const km = Number(v.maxKm)
  if (!(km >= 1 && km <= 500)) e.maxKm = 'Enter a distance between 1 and 500 km.'
  if (v.harvestDate && v.harvestDate > todayIST()) e.harvestDate = 'Harvest date cannot be in the future.'
  if (v.description.length > 1000) e.description = 'Keep the description under 1000 characters.'
  return e
}

export default function CropForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { account, user } = useAuth()
  const farm = account.roleData

  const [values, setValues] = useState({
    name: '', categoryId: '', description: '', harvestDate: '', freshness: '', isOrganic: false,
    grade: 'A', price: '', qty: '', minDispatch: '0', maxKm: String(farm.max_delivery_km), isActive: true,
  })
  const [categories, setCategories] = useState([])
  const [existingImage, setExistingImage] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [imageError, setImageError] = useState('')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const preview = useMemo(() => (imageFile ? URL.createObjectURL(imageFile) : null), [imageFile])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const cats = await fetchCategories()
        if (cancelled) return
        setCategories(cats)
        if (id) {
          const c = await fetchCrop(id, user.id)
          if (cancelled) return
          setExistingImage(c.image_url)
          setValues({
            name: c.name, categoryId: c.category_id ? String(c.category_id) : '',
            description: c.description || '', harvestDate: c.harvest_date || '',
            freshness: c.freshness || '', isOrganic: c.is_organic, grade: c.grade,
            price: String(c.price_per_kg), qty: String(c.available_qty),
            minDispatch: String(c.min_dispatch_qty),
            maxKm: String(c.max_delivery_km ?? farm.max_delivery_km), isActive: c.is_active,
          })
        }
      } catch (e) {
        if (!cancelled) setServerError(e.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, user.id, farm.max_delivery_km])

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  function onPickImage(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const problem = validateImage(file)
    setImageError(problem || '')
    setImageFile(problem ? null : file)
  }

  async function onSubmit(e) {
    e.preventDefault()
    const errs = validate(values, isEdit)
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    setServerError('')
    try {
      await saveCrop({
        id,
        farmerId: user.id,
        imageFile,
        oldImageUrl: existingImage,
        fields: {
          name: values.name.trim(),
          category_id: Number(values.categoryId),
          description: values.description.trim() || null,
          harvest_date: values.harvestDate || null,
          freshness: values.freshness || null,
          is_organic: values.isOrganic,
          grade: values.grade,
          price_per_kg: Number(values.price),
          available_qty: Number(values.qty),
          min_dispatch_qty: Number(values.minDispatch || 0),
          max_delivery_km: Number(values.maxKm),
          is_active: values.isActive,
        },
      })
      navigate('/farmer/crops', { state: { notice: isEdit ? 'Crop updated.' : 'Crop added. Customers near your delivery range can now see it.' } })
    } catch (err) {
      setServerError(err.message)
      setSaving(false)
    }
  }

  const shownImage = preview || existingImage
  const catOptions = [{ value: '', label: 'Select category' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]

  return (
    <DashboardShell theme="farmer" name={account.profile.full_name} navItems={FARMER_NAV}>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{isEdit ? 'Edit crop' : 'Add a crop'}</h1>
        <Link to="/farmer/crops" className="text-sm text-slate-500 hover:text-slate-800">← Back to my crops</Link>
      </div>

      {loading ? (
        <div className="text-farm-600"><Spinner /></div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {serverError && <Alert type="error">{serverError}</Alert>}

          <section className="space-y-4">
            <h2 className="font-semibold text-slate-900">Photo</h2>
            <div className="flex items-center gap-4">
              <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-4xl">
                {shownImage ? <img src={shownImage} alt="Crop preview" className="h-full w-full object-cover" /> : '🥬'}
              </div>
              <div>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPickImage}
                  className="block text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-farm-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-farm-700" />
                <p className="mt-1 text-xs text-slate-500">A clear, bright photo sells better. JPG, PNG or WebP. Large photos are shrunk automatically.</p>
                {imageError && <p className="mt-1 text-xs text-red-600">{imageError}</p>}
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-semibold text-slate-900">Crop details</h2>
            <TextField label="Crop name" name="name" value={values.name} onChange={onChange}
              error={errors.name} placeholder="e.g. Tomatoes" />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Category" name="categoryId" value={values.categoryId} onChange={onChange}
                options={catOptions} error={errors.categoryId} />
              <SelectField label="Quality grade" name="grade" value={values.grade} onChange={onChange} options={GRADES} />
            </div>
            <TextAreaField label="Description (optional)" name="description" value={values.description}
              onChange={onChange} error={errors.description} placeholder="Variety, how it was grown, taste..." />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Harvest date" name="harvestDate" type="date" max={todayIST()}
                value={values.harvestDate} onChange={onChange} error={errors.harvestDate} />
              <SelectField label="Freshness" name="freshness" value={values.freshness} onChange={onChange} options={FRESHNESS} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isOrganic" checked={values.isOrganic} onChange={onChange}
                className="h-4 w-4 rounded border-slate-300" />
              This crop is organic
            </label>
          </section>

          <section className="space-y-4">
            <h2 className="font-semibold text-slate-900">Price and stock</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Price per kg (₹)" name="price" type="number" min="0" step="0.5"
                value={values.price} onChange={onChange} error={errors.price} />
              <TextField label="Total kg available to sell" name="qty" type="number" min="0" step="0.5"
                value={values.qty} onChange={onChange} error={errors.qty}
                hint="This goes down automatically as customers order." />
              <div>
                <TextField label="Minimum dispatch quantity (kg)" name="minDispatch" type="number" min="0" step="0.5"
                  value={values.minDispatch} onChange={onChange} error={errors.minDispatch}
                  hint="The group total you prefer before a delivery trip. 0 = no minimum." />
                <div className="mt-2 flex flex-wrap gap-2">
                  {[0, 20, 30, 40, 50].map((n) => (
                    <button key={n} type="button"
                      onClick={() => setValues((prev) => ({ ...prev, minDispatch: String(n) }))}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${Number(values.minDispatch) === n ? 'bg-farm-600 text-white' : 'border border-slate-300 hover:bg-slate-50'}`}>
                      {n === 0 ? 'None' : `${n} kg`}
                    </button>
                  ))}
                  <span className="self-center text-xs text-slate-400">or type any number</span>
                </div>
              </div>
              <TextField label="Maximum delivery distance (km)" name="maxKm" type="number" min="1" max="500"
                value={values.maxKm} onChange={onChange} error={errors.maxKm}
                hint={`Never more than your farm radius (${farm.max_delivery_km} km). Only stores within this distance see this crop.`} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" checked={values.isActive} onChange={onChange}
                className="h-4 w-4 rounded border-slate-300" />
              Available: show this crop to customers
            </label>
          </section>

          <section className="rounded-lg bg-farm-50 p-3 text-sm text-farm-800">
            <b>Contact shown to customers:</b> {farm.contact_phone || account.profile.phone}
            <br />
            <span className="text-xs">Farm: {farm.farm_address}</span>
          </section>

          <div className="flex gap-3">
            <Button type="submit" theme="farmer" loading={saving}>{isEdit ? 'Save changes' : 'Add crop'}</Button>
            <Link to="/farmer/crops" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-50">Cancel</Link>
          </div>
        </form>
      )}
    </DashboardShell>
  )
}
