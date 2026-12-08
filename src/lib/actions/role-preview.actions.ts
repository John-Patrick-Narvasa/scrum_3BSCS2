'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getCurrentAuthUserContext } from '@/lib/services/auth.service'

export type PreviewRolePreset =
  | 'ACTUAL'
  | 'USER'
  | 'HR_ADMIN'
  | 'CUST_ADMIN'
  | 'PROD_ADMIN'
  | 'SALES_ADMIN'
  | 'ADMIN'
  | 'SUPERADMIN'

export async function setPreviewRoleAction(preset: PreviewRolePreset) {
  const ctx = await getCurrentAuthUserContext()
  if (!ctx?.user || ctx.actualRole !== 'superadmin') {
    throw new Error('Access denied. Only Superadmin can switch preview roles.')
  }

  const cookieStore = await cookies()
  if (preset === 'ACTUAL') {
    cookieStore.delete('hope_preview_role')
  } else {
    cookieStore.set('hope_preview_role', preset, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
    })
  }
  revalidatePath('/dashboard', 'layout')
}