import { notFound } from 'next/navigation';
import { withTenant } from '../../../lib/tenant-db';
import { resolveShareToken } from '../../../lib/quote-share';
import { decideFromLink } from './actions';

export default async function CustomerQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await resolveShareToken(token);
  if (!target) notFound();

  const quote = await withTenant(target.tenantId, (db) =>
    db.quotation.findFirst({
      where: { id: target.quotationId },
      include: { customer: { select: { name: true } }, lines: { orderBy: { createdAt: 'asc' } } },
    }),
  );
  if (!quote) notFound();

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-bold text-foreground">{quote.title}</h1>
      <p className="text-muted-foreground">For {quote.customer.name} · Status: {quote.status}</p>
      <ul className="divide-y divide-border rounded-md border border-border">
        {quote.lines.map((l) => (
          <li key={l.id} className="flex justify-between px-4 py-2 text-sm">
            <span>{l.description}</span>
            <span>{l.quantity.toString()} × {l.unitPrice.toString()}</span>
          </li>
        ))}
      </ul>
      <p className="font-semibold">Total (incl. {quote.vatRate.toString()}% VAT): {quote.currency} {quote.amount.toString()}</p>
      <a className="text-sm underline" href={`/q/${token}/pdf`}>Download PDF</a>
      {quote.status === 'draft' && (
        <form className="flex gap-3">
          <button formAction={decideFromLink.bind(null, token)} name="status" value="accepted"
            className="rounded-md bg-primary px-4 py-2 text-primary-foreground">Accept quote</button>
          <button formAction={decideFromLink.bind(null, token)} name="status" value="rejected"
            className="rounded-md border border-border px-4 py-2">Reject</button>
        </form>
      )}
    </main>
  );
}
