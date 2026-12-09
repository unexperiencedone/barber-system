import { notFound } from 'next/navigation';
import { MotionPreview } from './preview';

export const metadata = { title: 'Motion' };

/** Dev only: replay the intro and the "booked" moment (with its sound) without making a booking. */
export default function Motion() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <MotionPreview />;
}
