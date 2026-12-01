import { ContactBand } from '@/components/contact-band';
import { SiteHeader } from '@/components/site-header';

export default function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <ContactBand />
    </div>
  );
}
