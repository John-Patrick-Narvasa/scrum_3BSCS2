'use client'

/**
 * OVERALL UI SEAL LOGO:
 * Modify this component (`src/components/LogoSeal.tsx`) to change the Hope, Inc. seal logo
 * rendered in the Navbar (`src/components/Navbar.tsx`), Homepage (`src/app/page.tsx`),
 * and Auth pages (`src/app/auth/login/page.tsx`, `register/page.tsx`, `reset-password/page.tsx`).
 *
 * BROWSER TAB SEAL (FAVICON):
 * To change the seal icon shown in the browser tab, modify `src/app/icon.tsx`.
 */
import React, { useState, useEffect, useId } from 'react'

export type LogoSealSize = 'sm' | 'navbar' | 'md' | 'lg' | 'xl' | 'hero'

interface LogoSealProps {
  size?: LogoSealSize
  className?: string
  iconClassName?: string
}

const SIZE_MAP: Record<LogoSealSize, { container: string; icon: string }> = {
  sm: { container: 'w-8 h-8 rounded-md p-0.5', icon: 'w-full h-full' },
  navbar: { container: 'w-10 h-10 rounded-lg p-1', icon: 'w-full h-full' },
  md: { container: 'w-10 h-10 rounded-lg p-1', icon: 'w-full h-full' },
  lg: { container: 'w-14 h-14 rounded-xl p-1.5', icon: 'w-full h-full' },
  xl: { container: 'w-20 h-20 rounded-2xl p-2', icon: 'w-full h-full' },
  hero: { container: 'w-44 h-44 sm:w-56 sm:h-56 rounded-3xl p-3 shadow-2xl', icon: 'w-full h-full' },
}

export default function LogoSeal({ size = 'md', className = '', iconClassName = '' }: LogoSealProps) {
  const uid = useId().replace(/:/g, '')
  const leftGreenId = `hopeLeftGreen-${uid}`
  const goldBarId = `hopeGoldBar-${uid}`
  const leafId = `hopeLeaf-${uid}`
  const [customLogo, setCustomLogo] = useState<string | null>(null)
  const [logoZoom, setLogoZoom] = useState<number>(100)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem('hope_custom_logo')
    if (saved) setCustomLogo(saved)

    const savedZoom = localStorage.getItem('hope_logo_zoom')
    if (savedZoom && !isNaN(Number(savedZoom))) {
      setLogoZoom(Number(savedZoom))
    }

    function handleLogoChange() {
      const updated = localStorage.getItem('hope_custom_logo')
      setCustomLogo(updated)
      const updatedZoom = localStorage.getItem('hope_logo_zoom')
      if (updatedZoom && !isNaN(Number(updatedZoom))) {
        setLogoZoom(Number(updatedZoom))
      }
    }

    window.addEventListener('hope_logo_change', handleLogoChange)
    return () => window.removeEventListener('hope_logo_change', handleLogoChange)
  }, [])

  const currentSize = SIZE_MAP[size] || SIZE_MAP.md
  const sealMotionClass =
    size === 'hero'
      ? 'animate-seal-float transition-all duration-300 ease-out hover:scale-105'
      : 'animate-seal-enter transition-transform duration-200 ease-out hover:scale-105'

  if (mounted && customLogo) {
    return (
      <div
        data-testid="logo-seal"
        className={`${currentSize.container} ${sealMotionClass} overflow-hidden shadow-sm flex items-center justify-center shrink-0 relative ${className}`}
      >
        <img
          src={customLogo}
          alt="Organization Seal"
          style={{ transform: `scale(${logoZoom / 100})` }}
          className="w-full h-full object-cover transition-transform duration-150"
          onError={() => setCustomLogo(null)}
        />
      </div>
    )
  }

  return (
    <div
      data-testid="logo-seal"
      className={`${currentSize.container} ${sealMotionClass} bg-[#184729] border border-[#E8B923]/35 flex items-center justify-center shadow-sm shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Hope, Inc. Logo"
        className={`${currentSize.icon} ${iconClassName}`}
      >
        <defs>
          <linearGradient id={leftGreenId} x1="18" y1="22" x2="36" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9AE635" />
            <stop offset="100%" stopColor="#5EA822" />
          </linearGradient>
          <linearGradient id={goldBarId} x1="58" y1="22" x2="76" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F6C932" />
            <stop offset="100%" stopColor="#D99B16" />
          </linearGradient>
          <linearGradient id={leafId} x1="38" y1="8" x2="56" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B8F14B" />
            <stop offset="100%" stopColor="#72BD28" />
          </linearGradient>
        </defs>

        {/* Left vertical pillar of H */}
        <path d="M18 23 H36 V86 H18 Z" fill={`url(#${leftGreenId})`} />
        {/* Crisp white diagonal accent facets on left pillar */}
        <path d="M18 86 L36 60 V86 Z" fill="#FFFFFF" />
        <path d="M24 30 L34 45 V62 L24 47 Z" fill="#FFFFFF" opacity="0.95" />

        {/* Right vertical pillar of H */}
        <path d="M59 23 H77 V86 H59 Z" fill={`url(#${goldBarId})`} />
        <path d="M59 54 L77 32 V50 L59 72 Z" fill="#FDE047" opacity="0.35" />

        {/* Sweeping gold bridge / crossbar of H */}
        <path
          d="M35 58 C48 56, 59 44, 72 26 L68 23 C55 39, 46 47, 36 47 Z"
          fill="#F5B81E"
        />

        {/* Sweeping green stem + sprouting leaf above H */}
        <path
          d="M18 82 C20 62, 34 52, 46 38 C49 34, 49 27, 48 21 L44 21 C44 27, 43 32, 39 37 C28 50, 18 58, 18 74 Z"
          fill="#A3E635"
        />
        {/* Leaf crown */}
        <path
          d="M47 8 C37 18, 37 32, 47 40 C57 32, 57 18, 47 8 Z"
          fill={`url(#${leafId})`}
        />
        <path d="M47 10 V39" stroke="#184729" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />

        {/* Connected gold network/data nodes */}
        <path
          d="M72 24 L85 52 L71 67 L46 73"
          stroke="#FBBF24"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="72" cy="24" r="5.5" fill="#FBBF24" />
        <circle cx="85" cy="52" r="5.5" fill="#FBBF24" />
        <circle cx="71" cy="67" r="5.8" fill="#FBBF24" />
        <circle cx="71" cy="67" r="2.6" fill="#184729" />
        <circle cx="46" cy="73" r="5.2" fill="#FBBF24" />
      </svg>
    </div>
  )
}
