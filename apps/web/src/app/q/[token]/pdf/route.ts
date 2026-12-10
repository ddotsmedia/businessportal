import { notFound } from 'next/navigation';
import { resolveShareToken } from '../../../../lib/quote-share';
import { renderQuotePdf } from '../../../../lib/quote-pdf';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await resolveShareToken(token);
  if (!target) notFound();
  const buffer = await renderQuotePdf(target.tenantId, target.quotationId);
  if (!buffer) notFound();
  return new Response(new Uint8Array(buffer), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="quote.pdf"' },
  });
}
