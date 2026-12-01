import { cn } from '@barber/ui';
import { Scissors } from 'lucide-react';
import Image from 'next/image';

/**
 * A shop's cover photo (first of `shops.photos`). Seeded shops use Pexels stand-ins from /public/shops until salons
 * upload their own; a shop with no photo gets a quiet mint tile instead of a broken image.
 * Remote photos (e.g. Supabase Storage) will need their host in next.config.mjs `images.remotePatterns`.
 */
export function ShopPhoto({
  photos,
  alt,
  sizes,
  className,
  priority = false,
}: {
  photos: readonly string[];
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  const src = photos[0];
  return (
    <span className={cn('relative block overflow-hidden rounded-md bg-ok-bg', className)}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <Scissors aria-hidden className="absolute inset-0 m-auto size-6 text-ok" />
      )}
    </span>
  );
}
