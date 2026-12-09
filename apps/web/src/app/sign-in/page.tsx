'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@businessportal/ui';
import { authClient } from '../../lib/auth-client';

export default function SignIn() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const { data: session, isPending } = authClient.useSession();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const name = String(form.get('name') ?? '');
    const result =
      mode === 'sign-up'
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? 'Something went wrong');
      return;
    }
    setSignedInAs(email);
    window.location.assign('/dashboard');
  }

  if (isPending) return null;
  const currentEmail = session?.user.email ?? signedInAs;

  if (currentEmail) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
        <div className="space-y-4 text-center">
          <h1 className="text-3xl font-bold text-foreground">Signed in</h1>
          <p className="text-muted-foreground">{currentEmail}</p>
          <Button variant="outline" onClick={() => authClient.signOut().then(() => setSignedInAs(null))}>
            Sign out
          </Button>
          <div>
            <Link href="/" className="text-sm underline">
              Back to home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-3xl font-bold text-foreground text-center">
          {mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </h1>
        <form onSubmit={onSubmit} className="space-y-3">
          {mode === 'sign-up' && (
            <input
              name="name"
              placeholder="Full name"
              required
              className="w-full rounded-md border border-border bg-background px-3 py-2"
            />
          )}
          <input
            name="email"
            type="email"
            placeholder="Email"
            required
            className="w-full rounded-md border border-border bg-background px-3 py-2"
          />
          <input
            name="password"
            type="password"
            placeholder="Password (12+ characters)"
            required
            minLength={12}
            className="w-full rounded-md border border-border bg-background px-3 py-2"
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {mode === 'sign-in' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
        <div className="flex justify-between text-sm">
          <button
            type="button"
            className="underline"
            onClick={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
          >
            {mode === 'sign-in' ? 'Create an account' : 'Have an account? Sign in'}
          </button>
          <Link href="/" className="underline">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
