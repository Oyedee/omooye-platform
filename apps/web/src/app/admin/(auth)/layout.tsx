import Image from 'next/image';
import Link from 'next/link';

/** ADM-002: sign-in and password pages, outside the signed-in shell. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-8 overflow-hidden px-4 py-12">
      {/* A quiet navy wash at the top, the flyers' colour without the noise */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(0,23,120,0.12),transparent)]"
      />
      <Link href="/" aria-label="OMO-OYE Enterprise website">
        <Image
          src="/brand/omooye-logo-compact.png"
          alt="OMO-OYE Enterprise"
          width={132}
          height={80}
          priority
          className="h-20 w-auto"
        />
      </Link>
      <div className="w-full max-w-sm rounded-xl bg-surface-raised p-6 shadow-lift md:p-8">
        {children}
      </div>
    </main>
  );
}
