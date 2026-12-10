import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@businessportal/db';
import { auth } from '../../../lib/auth';
import { isMember } from '../../../lib/membership';
import { withTenant } from '../../../lib/tenant-db';
import { addCustomer, addQuotation, addQuotationLine, setQuotationStatus, setQuotationVatRate } from './actions';
import { createQuoteShareLink } from './share-actions';
import { addRenewalAsset } from './actions';

export default async function CompanyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ share?: string }> }) {
  const { share } = await searchParams;
  const { id } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(id, session.user.id))) redirect('/dashboard');

  const tenant = await prisma.tenant.findUnique({ where: { id }, select: { name: true } });
  const { customers, quotations, contracts, dueReminders } = await withTenant(id, async (db) => ({
    customers: await db.customer.findMany({ orderBy: { createdAt: 'desc' } }),
    contracts: await db.contract.findMany({
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true } }, assets: { orderBy: { renewalDate: 'asc' } } },
    }),
    dueReminders: await db.renewalReminder.findMany({
      where: { sentAt: null },
      include: { asset: { select: { name: true, kind: true } } },
      orderBy: { dueDate: 'asc' },
      take: 50,
    }),
    quotations: await db.quotation.findMany({
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true } }, lines: { orderBy: { createdAt: 'asc' } }, versions: { select: { versionNo: true } } },
    }),
  }));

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

        {share && (
          <p className="rounded-md border border-border p-3 text-sm">
            Customer link (shown once): <code>{`/q/${share}`}</code>
          </p>
        )}
        <h2 className="text-lg font-semibold text-foreground">Contracts</h2>
        {contracts.length === 0 ? (
          <p className="text-muted-foreground">No contracts yet. Accepting a quote creates one.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {contracts.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <p className="font-medium text-foreground">{c.title} · {c.customer.name}</p>
                <p className="text-sm text-muted-foreground">{c.currency} {c.amount.toString()} · {c.status}</p>
                <ul className="mt-1 text-sm">
                  {c.assets.map((a) => (
                    <li key={a.id}>{a.kind.toUpperCase()}: {a.name} · renews {a.renewalDate.toISOString().slice(0, 10)}</li>
                  ))}
                </ul>
                <form action={addRenewalAsset.bind(null, id)} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="contractId" value={c.id} />
                  <select name="kind" className="rounded-md border border-border bg-background px-2 py-1 text-sm">
                    <option value="domain">Domain</option>
                    <option value="ssl">SSL</option>
                    <option value="hosting">Hosting</option>
                    <option value="amc">AMC</option>
                  </select>
                  <input name="name" required minLength={2} maxLength={120} placeholder="Name e.g. example.ae"
                    className="rounded-md border border-border bg-background px-2 py-1 text-sm" />
                  <input name="renewalDate" type="date" required
                    className="rounded-md border border-border bg-background px-2 py-1 text-sm" />
                  <button type="submit" className="text-sm underline">Add asset</button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <h2 className="text-lg font-semibold text-foreground">Renewal reminders (60/30/14/7 days before)</h2>
        {dueReminders.length === 0 ? (
          <p className="text-muted-foreground">No pending reminders.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border text-sm">
            {dueReminders.map((r) => (
              <li key={r.id} className="flex justify-between px-4 py-2">
                <span>{r.asset.kind.toUpperCase()}: {r.asset.name}</span>
                <span className="text-muted-foreground">{r.offsetDays} days before {r.dueDate.toISOString().slice(0, 10)}</span>
              </li>
            ))}
          </ul>
        )}

        <h2 className="text-lg font-semibold text-foreground">Quotations</h2>
        {quotations.length === 0 ? (
          <p className="text-muted-foreground">No quotations yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {quotations.map((q) => (
              <li key={q.id} className="flex justify-between px-4 py-3">
                <span className="font-medium text-foreground">
                  {q.title} · {q.customer.name}
                  {q.lines.map((l) => (
                    <span key={l.id} className="block text-sm font-normal text-muted-foreground">
                      {l.description}: {l.quantity.toString()} × {l.unitPrice.toString()}
                    </span>
                  ))}
                  {q.status === 'draft' && (
                    <form action={addQuotationLine.bind(null, id)} className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="quotationId" value={q.id} />
                      <input name="description" required minLength={2} maxLength={200} placeholder="Line item"
                        className="rounded-md border border-border bg-background px-2 py-1 text-sm" />
                      <input name="quantity" type="number" step="0.01" min="0.01" required placeholder="Qty"
                        className="w-20 rounded-md border border-border bg-background px-2 py-1 text-sm" />
                      <input name="unitPrice" type="number" step="0.01" min="0" required placeholder="Unit price"
                        className="w-28 rounded-md border border-border bg-background px-2 py-1 text-sm" />
                      <button type="submit" className="text-sm underline">Add line</button>
                    </form>
                  )}
                  {q.status === 'draft' && (
                    <form action={setQuotationVatRate.bind(null, id)} className="mt-2 flex items-center gap-2 text-sm">
                      <input type="hidden" name="quotationId" value={q.id} />
                      <label className="text-muted-foreground">VAT</label>
                      <select name="vatRate" defaultValue={q.vatRate.toString() === '0' ? '0' : '5'}
                        className="rounded-md border border-border bg-background px-2 py-1">
                        <option value="5">5%</option>
                        <option value="0">0%</option>
                      </select>
                      <button type="submit" className="underline">Save VAT</button>
                    </form>
                  )}
                </span>
                <span className="flex items-center gap-3 text-sm text-muted-foreground">
                  {q.currency} {q.amount.toString()} incl. {q.vatRate.toString()}% VAT · {q.status}
                  {q.versions.length > 0 && <span className="block text-xs">Frozen as v{q.versions.length}</span>}
                  <a className="block text-xs underline" href={`/companies/${id}/quotes/${q.id}/pdf`} target="_blank" rel="noreferrer">Download PDF</a>
                  <form action={createQuoteShareLink.bind(null, id)}>
                    <input type="hidden" name="quotationId" value={q.id} />
                    <button type="submit" className="text-xs underline">Create customer link</button>
                  </form>
                  {q.status === 'draft' && (
                    <form action={setQuotationStatus.bind(null, id)} className="flex gap-2">
                      <input type="hidden" name="quotationId" value={q.id} />
                      <button name="status" value="accepted" className="underline">Accept</button>
                      <button name="status" value="rejected" className="underline">Reject</button>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        {customers.length > 0 && (
          <form action={addQuotation.bind(null, id)} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <select name="customerId" required className="rounded-md border border-border bg-background px-3 py-2">
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input name="title" required minLength={2} maxLength={160} placeholder="Quote title"
              className="rounded-md border border-border bg-background px-3 py-2" />
            <input name="amount" type="number" step="0.01" min="0.01" required placeholder="Amount (AED)"
              className="rounded-md border border-border bg-background px-3 py-2" />
            <button type="submit" className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">
              Create quote
            </button>
          </form>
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
