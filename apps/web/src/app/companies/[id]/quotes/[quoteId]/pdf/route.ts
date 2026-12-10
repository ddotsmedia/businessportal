import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { renderToBuffer, Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { createElement } from 'react';
import { auth } from '../../../../../../lib/auth';
import { isMember } from '../../../../../../lib/membership';
import { withTenant } from '../../../../../../lib/tenant-db';

export const runtime = 'nodejs';

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 11, fontFamily: 'Helvetica' },
  h1: { fontSize: 18, marginBottom: 12 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#e5e7eb', paddingVertical: 6 },
  cell: { flex: 1 },
  right: { flex: 1, textAlign: 'right' },
  total: { marginTop: 16, textAlign: 'right', fontSize: 13 },
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; quoteId: string }> }) {
  const { id: tenantId, quoteId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const quote = await withTenant(tenantId, (db) =>
    db.quotation.findFirst({
      where: { id: quoteId },
      include: { customer: { select: { name: true } }, lines: { orderBy: { createdAt: 'asc' } } },
    }),
  );
  if (!quote) notFound();

  const subtotal = quote.lines.reduce(
    (s, l) => s + Math.round(Number(l.quantity) * 100) * Math.round(Number(l.unitPrice) * 100) / 100,
    0,
  );
  const vat = Math.round((subtotal * Number(quote.vatRate)) / 100);
  const fmt = (fils: number) => (fils / 100).toFixed(2);

  const doc = createElement(
    Document,
    null,
    createElement(
      Page,
      { size: 'A4', style: styles.page },
      createElement(Text, { style: styles.h1 }, `Quotation: ${quote.title}`),
      createElement(Text, null, `Customer: ${quote.customer.name}`),
      createElement(Text, null, `Status: ${quote.status}`),
      createElement(Text, { style: { marginTop: 14, marginBottom: 6, fontWeight: 700 } }, 'Items'),
      ...quote.lines.map((l) =>
        createElement(
          View,
          { key: l.id, style: styles.row },
          createElement(Text, { style: styles.cell }, l.description),
          createElement(Text, { style: styles.cell }, `${l.quantity.toString()} x ${l.unitPrice.toString()}`),
          createElement(Text, { style: styles.right }, fmt(Math.round(Number(l.quantity) * 100) * Math.round(Number(l.unitPrice) * 100) / 100)),
        ),
      ),
      createElement(Text, { style: styles.total }, `Subtotal: ${quote.currency} ${fmt(subtotal)}`),
      createElement(Text, { style: styles.total }, `VAT ${quote.vatRate.toString()}%: ${quote.currency} ${fmt(vat)}`),
      createElement(Text, { style: { ...styles.total, fontWeight: 700 } }, `Total: ${quote.currency} ${fmt(subtotal + vat)}`),
    ),
  );

  const buffer = await renderToBuffer(doc as any);
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="quote-${quote.id}.pdf"`,
    },
  });
}
