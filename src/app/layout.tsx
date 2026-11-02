import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/frontend/styles/globals.css';

export const metadata: Metadata = {
  title: 'BarberFlow',
  description: 'SaaS multi-tenant para la gestión de reservas de barberías.',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
