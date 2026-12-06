import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_WELL_KNOWN_PREFIXES = new Set([
  'oauth-protected-resource',
  'oauth-authorization-server',
  'openid-configuration',
  'openai-apps-challenge',
  'muse-challenge',
]);

const RESPONSE_HEADERS = [
  'content-type',
  'cache-control',
  'access-control-allow-origin',
  'access-control-allow-methods',
  'access-control-allow-headers',
  'access-control-max-age',
];

async function proxyWellKnown(
  request: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  if (!slug?.length || !ALLOWED_WELL_KNOWN_PREFIXES.has(slug[0])) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const backendBase = (
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');

  const targetUrl = `${backendBase}/.well-known/${slug.join('/')}${request.nextUrl.search}`;

  try {
    const forwardHeaders: Record<string, string> = {};
    for (const header of [
      'accept',
      'origin',
      'access-control-request-method',
      'access-control-request-headers',
    ]) {
      const value = request.headers.get(header);
      if (value) {
        forwardHeaders[header] = value;
      }
    }

    const backendRes = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      cache: 'no-store',
    });

    const responseHeaders = new Headers();
    for (const header of RESPONSE_HEADERS) {
      const value = backendRes.headers.get(header);
      if (value) {
        responseHeaders.set(header, value);
      }
    }

    if (backendRes.status === 204 || backendRes.status === 304) {
      return new NextResponse(null, {
        status: backendRes.status,
        headers: responseHeaders,
      });
    }

    const body = await backendRes.text();
    return new NextResponse(body, {
      status: backendRes.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to reach OAuth metadata endpoint' },
      { status: 502 }
    );
  }
}

export const GET = proxyWellKnown;
export const OPTIONS = proxyWellKnown;
