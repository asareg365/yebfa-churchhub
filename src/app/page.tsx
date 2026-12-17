import type { Metadata } from 'next';
import LandingPage from './landing-page';

export const metadata: Metadata = {
  alternates: {
    canonical: 'https://yebfachurch.com/',
  },
};

export default function HomePage() {
  return <LandingPage />;
}
