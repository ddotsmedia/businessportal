import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '../../lib/auth';

export default async function Dashboard() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');

  return (
    <main className="min-h-screen bg-background p-6">
      <header className="mx-auto flex max-w-4xl items-center justify-between border-b border-border pb-4">
        <span className="font-semibold text-foreground">Ddotsmedia Business Portal</span>
        <span className="text-sm text-muted-foreground">{session.user.email}</span>
      </header>
      <section className="mx-auto mt-12 max-w-4xl space-y-3 text-center">
        <h1 className="text-2xl font-bold text-foreground">No companies yet</h1>
        <p className="text-muted-foreground">
          Company setup arrives in the next release. Your account is ready.
        </p>
      </section>
    </main>
  );
}
