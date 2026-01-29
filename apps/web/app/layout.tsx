import './globals.css';
import type { Metadata } from 'next';
import { ReactNode } from 'react';

import { Navbar } from './components/navbar';

export const metadata: Metadata = {
  title: 'ArogyaOne | Care that moves fast',
  description: 'Customer-facing experience for catalog, search, cart, and checkout backed by the BFF.'
};

export default function RootLayout({ children }: { children: ReactNode }): JSX.Element {
  return (
    <html lang="en">
      <body>
        <Navbar />
        {children}
      </body>
    </html>
  );
}
