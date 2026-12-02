import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { getSettings } from '@/lib/api';
import { contactFrom } from '@/lib/site';

export default async function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSettings();
  const contact = contactFrom(settings);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader contact={contact} />
      <main className="flex-1">{children}</main>
      <SiteFooter contact={contact} socialLinks={settings?.socialLinks} />
    </div>
  );
}
