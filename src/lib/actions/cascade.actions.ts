'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export type CascadeEntity = 'customer' | 'employee' | 'department' | 'job' | 'product' | 'sales'

export async function previewDeleteImpactAction(entity: CascadeEntity, key: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('preview_delete_impact', {
    p_entity: entity,
    p_key: key,
  })
  if (error) return { success: false, error: error.message }
  return { success: true, impact: (data ?? {}) as Record<string, number> }
}

export async function cascadeDeleteAction(entity: CascadeEntity, key: string) {
  const supabase = await createClient()
  const { error } = await supabase.rpc('cascade_soft_delete', {
    p_entity: entity,
    p_key: key,
  })
  if (error) return { success: false, error: error.message }
  revalidatePath('/dashboard', 'layout')
  return { success: true, message: `${entity.toUpperCase()} (${key}) and related records soft-deleted.` }
}

export async function cascadeRestoreAction(entity: CascadeEntity, key: string) {
  const supabase = await createClient()
  const { error } = await supabase.rpc('cascade_restore', {
    p_entity: entity,
    p_key: key,
  })
  if (error) return { success: false, error: error.message }
  revalidatePath('/dashboard', 'layout')
  return { success: true, message: `${entity.toUpperCase()} (${key}) and related records restored.` }
}