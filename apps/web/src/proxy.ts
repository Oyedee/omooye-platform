import { type NextRequest, NextResponse } from 'next/server';

const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/**
 * AM-06: a car sold more than `sold_gone_days` ago answers 410 Gone, which tells search
 * engines to drop it for good. Pages can't set that status, so the proxy asks the API and
 * rewrites to the "sold" page with 410. Any other answer, or an API failure, lets the page
 * render as usual.
 */
export async function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split('/')[2];
  if (!slug) return NextResponse.next();
  try {
    const response = await fetch(`${API_URL}/vehicles/${encodeURIComponent(slug)}`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(3000),
    });
    if (response.status === 410) {
      return NextResponse.rewrite(new URL('/vehicle-gone', request.url), { status: 410 });
    }
  } catch {
    // Let the page handle it.
  }
  return NextResponse.next();
}

export const config = { matcher: '/vehicles/:slug' };
