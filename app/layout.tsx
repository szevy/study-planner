import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Study Planner',
  description:
    'Generate a structured study plan, per-module tutorials, and a printable cheat sheet for any topic. Runs on free open models.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
