import { signOut } from '../actions';

export default async function Workspace({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const { message } = await searchParams;
  return (
    <section className="panel">
      <h1>Your creator workspace</h1>
      <p>You’re signed in to ViralForge AI.</p>
      {message === 'signout' && <p role="status">Could not sign out. Try again.</p>}
      <form action={signOut}><button>Sign out</button></form>
    </section>
  );
}
