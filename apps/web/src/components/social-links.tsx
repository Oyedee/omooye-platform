import type { PublicSettings } from '@/lib/types';

const NAMES = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  x: 'X',
} as const;

/** CMS-005: the dealership's social media, as set in the dashboard. Words, not brand logos. */
export function SocialLinks({
  links,
  tone = 'light',
  heading,
}: {
  links: PublicSettings['socialLinks'];
  tone?: 'light' | 'navy';
  /** Shown before the links, only when there are some. */
  heading?: string;
}) {
  const entries = (Object.keys(NAMES) as (keyof typeof NAMES)[]).filter((key) => links[key]);
  if (!entries.length) return null;
  return (
    <nav aria-label="Social media" className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
      {heading && <p className="font-ui text-label font-semibold">{heading}</p>}
      <ul className="flex flex-wrap gap-x-4 gap-y-2 font-ui text-label">
        {entries.map((key) => (
          <li key={key}>
            <a
              href={links[key]}
              target="_blank"
              rel="noopener me"
              className={tone === 'navy' ? 'hover:underline' : 'text-link underline'}
            >
              {NAMES[key]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
