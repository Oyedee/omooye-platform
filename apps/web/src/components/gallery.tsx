'use client';

import { Car, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { VehicleImage } from './vehicle-image';

interface Photo {
  id: string;
  url: string;
  alt: string;
}

/**
 * WEB-007. The primary photo loads first; thumbnails after the first three load only when
 * scrolled into view, to stay inside the page-weight budget (AM-08).
 */
export function Gallery({
  photos,
  videoUrl,
  title,
}: {
  photos: Photo[];
  videoUrl: string | null;
  title: string;
}) {
  const [index, setIndex] = useState(0);
  const current = photos[index];

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-sky">
        {current ? (
          <VehicleImage
            key={current.id}
            src={current.url}
            alt={current.alt}
            fill
            priority={index === 0}
            sizes="(min-width: 1024px) 640px, 100vw"
            className="object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-ink-muted">
            <Car aria-hidden size={48} />
            <p className="text-body-sm">Photos of this {title} are coming soon</p>
          </div>
        )}
        {photos.length > 1 && (
          <p className="absolute right-3 bottom-3 rounded-sm bg-ink/75 px-2 py-1 font-ui text-caption text-white">
            {index + 1} / {photos.length}
          </p>
        )}
      </div>

      {photos.length > 1 && (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Photos">
          {photos.map((photo, i) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}: ${photo.alt}`}
                aria-current={i === index}
                className={`relative block aspect-[4/3] w-full overflow-hidden rounded-sm border-2 ${
                  i === index ? 'border-brand-navy' : 'border-transparent'
                }`}
              >
                <VehicleImage
                  src={photo.url}
                  alt=""
                  fill
                  sizes="120px"
                  loading={i < 3 ? 'eager' : 'lazy'}
                  className="object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {videoUrl && (
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener"
          className="flex w-fit items-center gap-2 font-ui text-label font-semibold text-link underline"
        >
          <PlayCircle aria-hidden size={20} />
          Watch the walkaround video
        </a>
      )}
    </div>
  );
}
