import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@businessportal/db';
import { auth } from '../../lib/auth';
import Link from 'next/link';
import { createCompany } from './actions';

export default async function Dashboard() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');

  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id, status: 'active' },
    include: { tenant: true },
    orderBy: { createdAt: 'asc' },
  });

  return (
    <main className="min-h-screen bg-background p-6">
      <header className="mx-auto flex max-w-4xl items-center justify-between border-b border-border pb-4">
        <span className="font-semibold text-foreground">Ddotsmedia Business Portal</span>
        <span className="text-sm text-muted-foreground">{session.user.email}</span>
      </header>

      <section className="mx-auto mt-10 max-w-4xl space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Your companies</h1>

        {memberships.length === 0 ? (
          <p className="text-muted-foreground">No companies yet. Create your first one below.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {memberships.map((m) => (
              <li key={m.id} className="flex items-center justify-between px-4 py-3">
                <Link href={`/companies/${m.tenantId}`} className="font-medium text-foreground underline">{m.tenant.name}</Link>
                <span className="text-sm capitalize text-muted-foreground">{m.role}</span>
              </li>
            ))}
          </ul>
        )}

        <form action={createCompany} className="flex gap-3">
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            placeholder="Company name"
            className="flex-1 rounded-md border border-border bg-background px-3 py-2"
          />
          <button type="submit" className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">
            Create company
          </button>
        </form>
      </section>
    </main>
  );
}
