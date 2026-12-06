import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const backendBase = (
      process.env.BACKEND_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_BACKEND_URL ||
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    const cookie = request.headers.get('cookie');
    if (cookie) {
      headers.cookie = cookie;
    }

    const auth = request.headers.get('auth');
    if (auth) {
      headers.auth = auth;
    }

    const forwardedFor = request.headers.get('x-forwarded-for');
    if (forwardedFor) {
      headers['x-forwarded-for'] = forwardedFor;
    }

    const res = await fetch(`${backendBase}/waitlist`, {
      method: 'POST',
      headers,
      body,
    });

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { message: 'Failed to join waitlist' },
      { status: 500 }
    );
  }
}
