'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'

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