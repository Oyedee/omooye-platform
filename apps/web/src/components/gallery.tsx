'use client';

import {
  Car,
  ChevronLeft,
  ChevronRight,
  Expand,
  PlayCircle,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import { VehicleImage } from './vehicle-image';

interface Photo {
  id: string;
  url: string;
  alt: string;
}

const ZOOM = 2.5;

/** A round arrow button laid over a photo. */
function Arrow({
  direction,
  onClick,
  label,
  size = 'md',
}: {
  direction: 'prev' | 'next';
  onClick: () => void;
  label: string;
  size?: 'md' | 'lg';
}) {
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  const place =
    direction === 'prev'
      ? size === 'lg'
        ? 'left-3 md:left-6'
        : 'left-3'
      : size === 'lg'
        ? 'right-3 md:right-6'
        : 'right-3';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`pressable absolute top-1/2 z-10 grid -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-lift backdrop-blur-sm hover:bg-white ${place} ${
        size === 'lg' ? 'size-12 md:size-14' : 'size-11'
      }`}
    >
      <Icon aria-hidden size={size === 'lg' ? 26 : 22} />
    </button>
  );
}

/**
 * Full-screen viewer: a native <dialog> (focus trap and Escape for free) holding a
 * scroll-snap track, so swiping and the arrows glide between photos. Click or tap a photo to
 * zoom in, move the pointer (or drag) to look around, and click again to zoom out.
 */
function Viewer({
  photos,
  title,
  start,
  onClose,
  onIndex,
}: {
  photos: Photo[];
  title: string;
  start: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);
  const [seen, setSeen] = useState(() => new Set([start - 1, start, start + 1]));
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  // Where a press started, so dragging a zoomed photo doesn't count as a click.
  const pressRef = useRef<{ x: number; y: number } | null>(null);

  const goTo = useCallback(
    (next: number, smooth = true) => {
      const track = trackRef.current;
      if (!track) return;
      const target = Math.max(0, Math.min(photos.length - 1, next));
      setZoomed(false);
      track.scrollTo({ left: target * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    },
    [photos.length],
  );

  // Open as a modal at the chosen photo, and stop the page behind from scrolling.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    goTo(start, false);
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = previous;
    };
  }, [goTo, start]);

  function onScroll() {
    const track = trackRef.current;
    if (!track) return;
    const current = Math.round(track.scrollLeft / track.clientWidth);
    if (current !== index) {
      setIndex(current);
      onIndex(current);
      setSeen((prev) => new Set([...prev, current - 1, current, current + 1]));
    }
  }

  // Zooming locks the track, so first settle it on the photo, even mid-swipe.
  function toggleZoom(at: number) {
    const track = trackRef.current;
    if (!zoomed && track) {
      track.scrollTo({ left: at * track.clientWidth, behavior: 'auto' });
      setIndex(at);
      onIndex(at);
    }
    setZoomed((z) => !z);
  }

  function aim(event: MouseEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 100;
    const y = ((event.clientY - box.top) / box.height) * 100;
    setOrigin(`${x}% ${y}%`);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Photos of the ${title}`}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        goTo(index + (event.key === 'ArrowRight' ? 1 : -1));
      }}
      className="viewer m-0 h-dvh max-h-none w-dvw max-w-none bg-navy-950 p-0 text-white backdrop:bg-black/70"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
          <p className="min-w-0 truncate font-ui text-label font-semibold">
            {title}
            <span className="ml-3 font-normal text-white/70 tabular-nums" aria-live="polite">
              {index + 1} / {photos.length}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOrigin('50% 50%');
                toggleZoom(index);
              }}
              aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
              aria-pressed={zoomed}
              className="pressable grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20"
            >
              {zoomed ? <ZoomOut aria-hidden size={20} /> : <ZoomIn aria-hidden size={20} />}
            </button>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close photos"
              className="pressable grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20"
            >
              <X aria-hidden size={22} />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            ref={trackRef}
            onScroll={onScroll}
            className={`flex h-full snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              zoomed ? 'overflow-hidden' : 'overflow-x-auto overscroll-x-contain'
            }`}
          >
            {photos.map((photo, i) => (
              <div
                key={photo.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${photos.length}`}
                className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden"
              >
                {seen.has(i) && (
                  <button
                    type="button"
                    tabIndex={i === index ? 0 : -1}
                    aria-label={zoomed && i === index ? 'Zoom out' : `Zoom in on photo ${i + 1}`}
                    onPointerDown={(event) => {
                      pressRef.current = { x: event.clientX, y: event.clientY };
                    }}
                    onClick={(event) => {
                      const press = pressRef.current;
                      const dragged =
                        press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8;
                      if (dragged && zoomed) return;
                      aim(event);
                      toggleZoom(i);
                    }}
                    onPointerMove={(event) => {
                      if (zoomed && i === index) aim(event);
                    }}
                    className={`absolute inset-0 ${
                      zoomed && i === index ? 'cursor-zoom-out touch-none' : 'cursor-zoom-in'
                    }`}
                  >
                    <VehicleImage
                      src={photo.url}
                      alt={photo.alt}
                      fill
                      sizes="100vw"
                      priority={i === start}
                      style={{
                        transform: zoomed && i === index ? `scale(${ZOOM})` : 'scale(1)',
                        transformOrigin: origin,
                      }}
                      className="object-contain transition-transform duration-300 ease-out motion-reduce:transition-none"
                    />
                  </button>
                )}
              </div>
            ))}
          </div>
          {photos.length > 1 && !zoomed && (
            <>
              {index > 0 && (
                <Arrow
                  direction="prev"
                  size="lg"
                  label="Previous photo"
                  onClick={() => goTo(index - 1)}
                />
              )}
              {index < photos.length - 1 && (
                <Arrow
                  direction="next"
                  size="lg"
                  label="Next photo"
                  onClick={() => goTo(index + 1)}
                />
              )}
            </>
          )}
        </div>

        {photos.length > 1 && (
          <ul
            className="flex justify-start gap-2 overflow-x-auto px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [scrollbar-width:none] md:justify-center"
            aria-label="Jump to a photo"
          >
            {photos.map((photo, i) => (
              <li key={photo.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Photo ${i + 1}`}
                  aria-current={i === index}
                  className={`pressable relative block h-12 w-16 overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-navy-950 ${
                    i === index
                      ? 'ring-brand-orange'
                      : 'opacity-60 ring-transparent hover:opacity-100'
                  }`}
                >
                  <VehicleImage
                    src={photo.url}
                    alt=""
                    fill
                    sizes="64px"
                    loading="lazy"
                    className="object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

/**
 * WEB-007. The primary photo loads first; thumbnails after the first three load only when
 * scrolled into view, to stay inside the page-weight budget (AM-08). Clicking the photo
 * opens the full-screen viewer, which loads each large photo as it is reached.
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
  const [viewing, setViewing] = useState(false);
  const current = photos[index];
  const step = (by: number) => setIndex((i) => (i + by + photos.length) % photos.length);

  return (
    <div className="flex flex-col gap-3">
      <div
        className="photo-edge group relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-sunken"
        onKeyDown={(event) => {
          if (photos.length < 2) return;
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        {current ? (
          <button
            type="button"
            onClick={() => setViewing(true)}
            aria-label={`Open photo ${index + 1} of ${photos.length} full screen`}
            className="absolute inset-0 cursor-zoom-in"
          >
            <VehicleImage
              key={current.id}
              src={current.url}
              alt={current.alt}
              fill
              priority={index === 0}
              sizes="(min-width: 1024px) 640px, 100vw"
              className="photo-in object-contain"
            />
            <span
              aria-hidden
              className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-ink/70 px-3 py-1.5 font-ui text-caption font-semibold text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 ease-out group-hover:opacity-100 group-focus-within:opacity-100"
            >
              <Expand size={14} />
              Click to zoom
            </span>
          </button>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-ink-muted">
            <Car aria-hidden size={48} />
            <p className="text-body-sm">Photos of this {title} are coming soon</p>
          </div>
        )}
        {photos.length > 1 && (
          <>
            <Arrow direction="prev" label="Previous photo" onClick={() => step(-1)} />
            <Arrow direction="next" label="Next photo" onClick={() => step(1)} />
            <p className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-ink/70 px-3 py-1 font-ui text-caption font-semibold text-white tabular-nums backdrop-blur-sm">
              {index + 1} / {photos.length}
            </p>
          </>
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
                className={`pressable relative block aspect-[4/3] w-full overflow-hidden rounded-md ring-2 ring-offset-2 ring-offset-canvas ${
                  i === index ? 'ring-brand-navy' : 'opacity-75 ring-transparent hover:opacity-100'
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
          className="pressable flex min-h-11 w-fit items-center gap-2 rounded-full bg-surface px-4 py-2 font-ui text-label font-semibold shadow-card hover:shadow-lift"
        >
          <PlayCircle aria-hidden size={20} />
          Watch the walkaround video
        </a>
      )}

      {viewing && photos.length > 0 && (
        <Viewer
          photos={photos}
          title={title}
          start={index}
          onIndex={setIndex}
          onClose={() => setViewing(false)}
        />
      )}
    </div>
  );
}
