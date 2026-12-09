import { notFound } from 'next/navigation';
import { MotionPreview } from './preview';
import { PRIVATE } from '@/lib/seo';

export const metadata = { ...PRIVATE, title: 'Motion' }; // never in search (M0-X)

/** Dev only: replay the intro and the "booked" moment (with its sound) without making a booking. */
export default function Motion() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <MotionPreview />;
}
