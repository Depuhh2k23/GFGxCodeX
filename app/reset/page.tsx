import { updatePassword } from '../actions';

export default async function Reset({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const { message } = await searchParams;
  return (
    <section className="panel">
      <h1>Choose a new password</h1>
      {message && <p role="status">Could not update your password. Use 8–72 characters and try again.</p>}
      <form action={updatePassword}>
        <label>New password <input type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={72}/></label>
        <button>Update password</button>
      </form>
    </section>
  );
}
