import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@businessportal/db';
import { auth } from '../../../lib/auth';
import { isMember } from '../../../lib/membership';
import { withTenant } from '../../../lib/tenant-db';
import { addCustomer } from './actions';

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(id, session.user.id))) redirect('/dashboard');

  const tenant = await prisma.tenant.findUnique({ where: { id }, select: { name: true } });
  const customers = await withTenant(id, (db) =>
    db.customer.findMany({ orderBy: { createdAt: 'desc' } }),
  );

  return (
    <main className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <a href="/dashboard" className="text-sm underline">Back to companies</a>
        <h1 className="text-2xl font-bold text-foreground">{tenant?.name}</h1>

        <h2 className="text-lg font-semibold text-foreground">Customers</h2>
        {customers.length === 0 ? (
          <p className="text-muted-foreground">No customers yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {customers.map((c) => (
              <li key={c.id} className="flex justify-between px-4 py-3">
                <span className="font-medium text-foreground">{c.name}</span>
                <span className="text-sm text-muted-foreground">{c.email ?? ''}</span>
              </li>
            ))}
          </ul>
        )}

        <form action={addCustomer.bind(null, id)} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input name="name" required minLength={2} maxLength={120} placeholder="Customer name"
            className="rounded-md border border-border bg-background px-3 py-2" />
          <input name="email" type="email" placeholder="Email (optional)"
            className="rounded-md border border-border bg-background px-3 py-2" />
          <button type="submit" className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">
            Add customer
          </button>
        </form>
      </div>
    </main>
  );
}
