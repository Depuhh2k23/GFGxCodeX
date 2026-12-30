import Link from 'next/link';
import { authenticate } from '../actions';

const messages = {
  setup: 'Connect Supabase Auth to use this workspace.',
  invalid: 'Check your email address and password. New passwords must have 8–72 characters.',
  check: 'Check your inbox for an email from ViralForge AI.',
  failed: 'Could not continue. Check your details and try again.',
  expired: 'This email link is invalid or expired. Request a fresh link.',
};

export default async function Login({ searchParams }: { searchParams: Promise<{ mode?: string; message?: string }> }) {
  const { mode, message } = await searchParams;
  const intent = mode === 'signup' || mode === 'recover' ? mode : 'login';
  return (
    <section className="panel">
      <h1>{intent === 'signup' ? 'Create your account' : intent === 'recover' ? 'Reset your password' : 'Sign in'}</h1>
      {message && Object.hasOwn(messages, message) && <p role="status">{messages[message as keyof typeof messages]}</p>}
      <form action={authenticate}>
        <input type="hidden" name="intent" value={intent}/>
        <label>Email <input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
        {intent !== 'recover' && <label>Password <input name="password" type="password" autoComplete={intent === 'signup' ? 'new-password' : 'current-password'} required minLength={intent === 'signup' ? 8 : 1} maxLength={72}/></label>}
        <button>{intent === 'signup' ? 'Create account' : intent === 'recover' ? 'Send reset link' : 'Sign in'}</button>
      </form>
      <nav aria-label="Account options">
        {intent === 'login' ? <><Link href="/login?mode=signup">Create an account</Link><Link href="/login?mode=recover">Forgot password?</Link></> : <Link href="/login">Back to sign in</Link>}
      </nav>
    </section>
  );
}
