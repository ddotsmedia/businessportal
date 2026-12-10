import { headers } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { auth } from '../../../../../../lib/auth';
import { isMember } from '../../../../../../lib/membership';
import { renderQuotePdf } from '../../../../../../lib/quote-pdf';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; quoteId: string }> }) {
  const { id: tenantId, quoteId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');
  const buffer = await renderQuotePdf(tenantId, quoteId);
  if (!buffer) notFound();
  return new Response(new Uint8Array(buffer), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="quote-${quoteId}.pdf"` },
  });
}
