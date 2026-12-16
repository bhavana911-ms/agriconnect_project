// Everything about crops: listing, saving, photo upload, delete/hide, farmer stats.
import { supabase } from '../lib/supabaseClient'
import { resizeImage } from '../lib/image'

const BUCKET = 'crop-images'

export async function fetchCategories() {
  const { data, error } = await supabase.from('crop_categories').select('id, name').order('id')
  if (error) throw new Error('Could not load categories: ' + error.message)
  return data
}

// The farmer's own crops, with "total kg ordered" from valid (paid, not cancelled) orders.
export async function fetchMyCrops(farmerId) {
  const { data: crops, error } = await supabase
    .from('crops')
    .select('*, crop_categories(name)')
    .eq('farmer_id', farmerId)
    .order('created_at', { ascending: false })
  if (error) throw new Error('Could not load your crops: ' + error.message)

  const { data: stats } = await supabase.from('v_my_crop_stats').select('crop_id, total_ordered_kg')
  const orderedById = Object.fromEntries((stats || []).map((s) => [s.crop_id, Number(s.total_ordered_kg)]))
  return crops.map((c) => ({ ...c, total_ordered_kg: orderedById[c.id] ?? 0 }))
}

export async function fetchCrop(id, farmerId) {
  const { data, error } = await supabase
    .from('crops').select('*').eq('id', id).eq('farmer_id', farmerId).single()
  if (error) throw new Error('Could not load this crop: ' + error.message)
  return data
}

async function uploadCropImage(file, farmerId) {
  const blob = await resizeImage(file)
  const path = `${farmerId}/${crypto.randomUUID()}.jpg` // folder = farmer id (required by storage policy)
  const { error } = await supabase.storage
    .from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '3600' })
  if (error) throw new Error('Photo upload failed: ' + error.message)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

async function removeImage(url) {
  const marker = `/${BUCKET}/`
  const i = url ? url.indexOf(marker) : -1
  if (i >= 0) await supabase.storage.from(BUCKET).remove([url.slice(i + marker.length)])
}

// Insert (no id) or update (with id). A new photo replaces the old one.
export async function saveCrop({ id, farmerId, fields, imageFile, oldImageUrl }) {
  let imageUrl = oldImageUrl ?? null
  if (imageFile) imageUrl = await uploadCropImage(imageFile, farmerId)
  const row = { ...fields, image_url: imageUrl }

  if (id) {
    const { error } = await supabase.from('crops').update(row).eq('id', id).eq('farmer_id', farmerId)
    if (error) throw new Error('Could not save the crop: ' + error.message)
    if (imageFile && oldImageUrl) await removeImage(oldImageUrl).catch(() => {})
  } else {
    const { error } = await supabase.from('crops').insert({ ...row, farmer_id: farmerId })
    if (error) throw new Error('Could not save the crop: ' + error.message)
  }
}

export async function setCropActive(id, farmerId, isActive) {
  const { error } = await supabase
    .from('crops').update({ is_active: isActive }).eq('id', id).eq('farmer_id', farmerId)
  if (error) throw new Error('Could not update the crop: ' + error.message)
}

// Crops that already have orders cannot be deleted (order history must stay), so we hide them instead.
export async function deleteCrop(crop, farmerId) {
  const { error } = await supabase.from('crops').delete().eq('id', crop.id).eq('farmer_id', farmerId)
  if (error) {
    if (error.code === '23503') {
      await setCropActive(crop.id, farmerId, false)
      return { archived: true }
    }
    throw new Error('Could not delete the crop: ' + error.message)
  }
  await removeImage(crop.image_url).catch(() => {})
  return { archived: false }
}

export async function fetchFarmerStats() {
  const { data, error } = await supabase.rpc('farmer_dashboard_stats')
  if (error) throw new Error('Could not load your statistics: ' + error.message)
  return data
}
