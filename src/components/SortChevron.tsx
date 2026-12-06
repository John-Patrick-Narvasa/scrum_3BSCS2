'use client'

import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'

interface SortChevronProps {
  active: boolean
  ascending: boolean
}

export function SortChevron({ active, ascending }: SortChevronProps) {
  if (!active) {
    return <ChevronsUpDown className="w-3.5 h-3.5 opacity-40 shrink-0" />
  }
  return ascending ? (
    <ChevronUp className="w-3.5 h-3.5 text-primary-green dark:text-leaf-green shrink-0" />
  ) : (
    <ChevronDown className="w-3.5 h-3.5 text-primary-green dark:text-leaf-green shrink-0" />
  )
}
