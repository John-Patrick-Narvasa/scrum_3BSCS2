'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { requireRight, requireRole } from '@/lib/services/auth.service'

export type CascadeEntity = 'customer' | 'employee' | 'department' | 'job' | 'product' | 'sales'

const CASCADE_RIGHT_MAP: Record<CascadeEntity, string> = {
  customer: 'CUST_DEL',
  employee: 'EMP_DEL',
  department: 'DEPT_DEL',
  job: 'JOB_DEL',
  product: 'PROD_DEL',
  sales: 'SALE_DEL',
}

export async function previewDeleteImpactAction(entity: CascadeEntity, key: string) {
  try {
    await requireRight(CASCADE_RIGHT_MAP[entity])
    const serviceClient = createServiceClient()
    const { data, error } = await serviceClient.rpc('preview_delete_impact', {
      p_entity: entity,
      p_key: key,
    })
    if (error) return { success: false, error: error.message }
    return { success: true, impact: (data ?? {}) as Record<string, number> }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Access denied.' }
  }
}

export async function cascadeDeleteAction(entity: CascadeEntity, key: string) {
  try {
    await requireRight(CASCADE_RIGHT_MAP[entity])
    const supabase = await createClient()
    const { error } = await supabase.rpc('cascade_soft_delete', {
      p_entity: entity,
      p_key: key,
    })
    if (error) return { success: false, error: error.message }
    revalidatePath('/dashboard', 'layout')
    return { success: true, message: `${entity.toUpperCase()} (${key}) and related records soft-deleted.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Access denied.' }
  }
}

export async function cascadeRestoreAction(entity: CascadeEntity, key: string) {
  try {
    await requireRole(['admin', 'superadmin'])
    await requireRight(CASCADE_RIGHT_MAP[entity])
    const supabase = await createClient()
    const { error } = await supabase.rpc('cascade_restore', {
      p_entity: entity,
      p_key: key,
    })
    if (error) return { success: false, error: error.message }
    revalidatePath('/dashboard', 'layout')
    return { success: true, message: `${entity.toUpperCase()} (${key}) and related records restored.` }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Access denied.' }
  }
}