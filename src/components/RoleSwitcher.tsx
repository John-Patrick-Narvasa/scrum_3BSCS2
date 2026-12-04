'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setPreviewRoleAction, PreviewRolePreset } from '@/lib/actions/role-preview.actions'

interface Props {
  currentPreset: string
  actualRole: string
}

export default function RoleSwitcher({ currentPreset, actualRole }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleChange(nextPreset: PreviewRolePreset) {
    startTransition(async () => {
      await setPreviewRoleAction(nextPreset)
      router.refresh()
    })
  }

  const isPreviewing = currentPreset !== 'ACTUAL'

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="role-switcher" className="text-[11px] font-medium text-gray-500 hidden sm:inline">
        Role View:
      </label>
      <select
        id="role-switcher"
        disabled={isPending}
        value={currentPreset}
        onChange={(e) => handleChange(e.target.value as PreviewRolePreset)}
        className={`px-2.5 py-1.5 rounded border text-xs font-mono transition cursor-pointer ${
          isPreviewing
            ? 'bg-amber-50 border-amber-400 text-amber-900 font-semibold'
            : 'bg-gray-50 border-gray-300 text-gray-800'
        }`}
      >
        <option value="ACTUAL">Actual ({actualRole})</option>
        <option value="USER">Standard User (View Only)</option>
        <option value="HR_ADMIN">HR Admin</option>
        <option value="CUST_ADMIN">Customer Admin</option>
        <option value="PROD_ADMIN">Product Admin</option>
        <option value="SALES_ADMIN">Sales Admin</option>
        <option value="ADMIN">Admin</option>
        <option value="SUPERADMIN">Superadmin (All)</option>
      </select>
    </div>
  )
}
