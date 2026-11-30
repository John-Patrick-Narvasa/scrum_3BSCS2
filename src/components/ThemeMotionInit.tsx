'use client'

import { useEffect } from 'react'

/**
 * Applies saved appearance and reduced-motion preferences from localStorage
 * to document.documentElement on initial load across all routes.
 */
export default function ThemeMotionInit() {
  useEffect(() => {
    const root = document.documentElement
    const savedTheme = localStorage.getItem('hope_theme') || 'light'
    const savedContrast = localStorage.getItem('hope_contrast') === 'true'
    const savedDensity = localStorage.getItem('hope_density') || 'normal'
    const savedMotion = localStorage.getItem('hope_reduced_motion') === 'true'

    if (savedTheme === 'dark') {
      root.classList.add('dark')
    } else if (savedTheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      root.classList.toggle('dark', prefersDark)
    } else {
      root.classList.remove('dark')
    }

    root.classList.toggle('high-contrast', savedContrast)
    root.dataset.density = savedDensity
    root.classList.toggle('reduced-motion', savedMotion)
  }, [])

  return null
}
