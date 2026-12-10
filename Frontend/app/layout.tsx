import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import { AppSidebar } from '@/components/app-sidebar'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'Centinela Traxion | Torre de control',
  description: 'MVP de monitoreo preventivo de envíos de última milla con datos simulados.',
  applicationName: 'Centinela Traxion',
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
}

// Mantiene la navegación común y el contenido de cada ruta en un marco adaptable.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className="bg-background">
      <body className={`${geist.variable} ${geistMono.variable} font-sans antialiased`}>
        <div className="min-h-screen md:flex"><AppSidebar /><div className="min-w-0 flex-1">{children}</div></div>
      </body>
    </html>
  )
}
