import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Scrobble Race',
  description: 'An animated bar-chart race of your Last.fm listening history.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#141017' }}>{children}</body>
    </html>
  );
}
