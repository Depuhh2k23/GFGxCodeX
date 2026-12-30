import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '../../../lib/supabase';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  if (token_hash && (type === 'email' || type === 'recovery')) {
    const { error } = await (await supabase()).auth.verifyOtp({ token_hash, type });
    if (!error) {
      const response = NextResponse.redirect(new URL(type === 'recovery' ? '/reset' : '/workspace', request.url));
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }
  }
  return NextResponse.redirect(new URL('/login?message=expired', request.url));
}
