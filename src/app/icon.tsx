/**
 * BROWSER TAB SEAL (FAVICON):
 * Modify this file (`src/app/icon.tsx`) to change the icon/seal shown in the browser tab.
 * To change the overall UI seal logo used across the Navbar, Homepage, and Auth pages
 * (Login, Register, Reset Password), modify `src/components/LogoSeal.tsx`.
 */
import { ImageResponse } from 'next/og'

export const size = {
  width: 32,
  height: 32,
}
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          background: '#184729',
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 7,
        }}
      >
        <svg width="26" height="26" viewBox="0 0 100 100" fill="none">
          <path d="M16 22 H36 V88 H16 Z" fill="#84CC16" />
          <path d="M16 88 L36 60 V88 Z" fill="#FFFFFF" />
          <path d="M59 22 H79 V88 H59 Z" fill="#E8B923" />
          <path d="M35 58 C48 56, 59 44, 72 26 L68 23 C55 39, 46 47, 36 47 Z" fill="#F5B81E" />
          <path d="M47 6 C36 17, 36 32, 47 41 C58 32, 58 17, 47 6 Z" fill="#A3E635" />
          <path d="M72 24 L86 52 L71 67 L46 73" stroke="#FBBF24" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="72" cy="24" r="6" fill="#FBBF24" />
          <circle cx="86" cy="52" r="6" fill="#FBBF24" />
          <circle cx="71" cy="67" r="6" fill="#FBBF24" />
          <circle cx="46" cy="73" r="5.5" fill="#FBBF24" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  )
}
