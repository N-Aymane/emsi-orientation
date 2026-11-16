import type { Metadata } from 'next';
import '@fontsource-variable/geist';
import './globals.css';
export const metadata: Metadata = {
  title: 'EMSI Orientation | Explore your engineering path',
  description:
    'Discover six engineering paths through practical missions and a source-grounded conversation. Explore in French or English.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
