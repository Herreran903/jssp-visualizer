import type { Metadata, Viewport } from 'next'
import { Patrick_Hand_SC } from 'next/font/google'
import './globals.css'

const hand = Patrick_Hand_SC({ weight: '400', subsets: ['latin'], variable: '--font-hand', display: 'swap' })

export const metadata: Metadata = {
  title: 'Job Shop',
  description: 'Un taller que sigue el horario de un solver de restricciones, o el tuyo.',
}

export const viewport: Viewport = { themeColor: '#1b477f' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={hand.variable}>{children}</body>
    </html>
  )
}
