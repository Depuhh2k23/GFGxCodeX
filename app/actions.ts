'use server';

import { redirect } from 'next/navigation';
import { supabase } from '../lib/supabase';

async function authClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    redirect('/login?message=setup');
  }
  return (await supabase()).auth;
}

export async function authenticate(form: FormData) {
  const intent = form.get('intent');
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length > 72) {
    redirect('/login?message=invalid');
  }
  const auth = await authClient();
  if (intent === 'recover' || intent === 'signup') {
    const origin = process.env.APP_URL;
    if (!origin) redirect('/login?message=setup');
    const callback = new URL('/auth/confirm', origin).href;
    if (intent === 'recover') {
      await auth.resetPasswordForEmail(email, { redirectTo: callback });
      redirect('/login?message=check');
    }
    if (password.length < 8) redirect('/login?message=invalid');
    const { error, data } = await auth.signUp({ email, password, options: { emailRedirectTo: callback } });
    if (error) redirect('/login?message=failed');
    redirect(data.session ? '/workspace' : '/login?message=check');
  }
  if (intent !== 'login' || !password) redirect('/login?message=invalid');
  const { error } = await auth.signInWithPassword({ email, password });
  redirect(error ? '/login?message=failed' : '/workspace');
}

export async function signOut() {
  const { error } = await (await authClient()).signOut();
  redirect(error ? '/workspace?message=signout' : '/login');
}

export async function updatePassword(form: FormData) {
  const auth = await authClient();
  const { data, error } = await auth.getUser();
  if (error || !data.user) redirect('/login');
  const password = String(form.get('password') ?? '');
  if (password.length < 8 || password.length > 72) redirect('/reset?message=invalid');
  const result = await auth.updateUser({ password });
  redirect(result.error ? '/reset?message=failed' : '/workspace');
}
