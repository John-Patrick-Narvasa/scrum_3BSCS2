// src/app/layout.tsx
// Browser tab seal (favicon) is generated in `src/app/icon.tsx`.
// Overall UI seal logo (Navbar, Homepage, Auth pages) is defined in `src/components/LogoSeal.tsx`.
import './globals.css'
import React from 'react'
import type { Metadata } from 'next'
import ThemeMotionInit from '@/components/ThemeMotionInit'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <ThemeMotionInit />
        {children}
      </body>
    </html>
  )
}

export const metadata: Metadata = {
  title: 'Hope, Inc. ERP',
  description: 'Enterprise Resource Planning & Operations Portal',
  verification: {
    google: 'PASTE_YOUR_SEARCH_CONSOLE_CONTENT_TOKEN_HERE',
  },
}
