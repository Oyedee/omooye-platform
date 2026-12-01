import Image from 'next/image';
import Link from 'next/link';

/** ADM-002: sign-in and password pages, outside the signed-in shell. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12">
      <Link href="/" aria-label="OMO-OYE Enterprise website">
        <Image
          src="/brand/omooye-logo-compact.png"
          alt="OMO-OYE Enterprise"
          width={158}
          height={96}
          priority
        />
      </Link>
      <div className="w-full max-w-sm rounded-lg bg-surface-raised p-6 shadow-card">{children}</div>
    </main>
  );
}
