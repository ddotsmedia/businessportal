'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { withTenant } from '../../../lib/tenant-db';
import { resolveShareToken } from '../../../lib/quote-share';
import { createContractFromQuote } from '../../../lib/contracts';

// Customer decision through a secure link. No login; the token is the credential.
export async function decideFromLink(token: string, formData: FormData) {
  const status = String(formData.get('status') ?? '');
  if (!['accepted', 'rejected'].includes(status)) throw new Error('Invalid status');
  const target = await resolveShareToken(token);
  if (!target) throw new Error('This link is invalid or has expired');

  await withTenant(target.tenantId, async (db) => {
    const quotation = await db.quotation.findFirst({
      where: { id: target.quotationId },
      include: { lines: { orderBy: { createdAt: 'asc' } } },
    });
    if (!quotation) throw new Error('Quotation not found');
    if (quotation.status !== 'draft') throw new Error('Quotation is already decided');
    await db.quotation.update({ where: { id: target.quotationId }, data: { status } });

    if (status === 'accepted') {
      await createContractFromQuote(db, target.tenantId, quotation);
      const count = await db.quotationVersion.count({ where: { quotationId: target.quotationId } });
      await db.quotationVersion.create({
        data: {
          tenantId: target.tenantId,
          quotationId: target.quotationId,
          versionNo: count + 1,
          amount: quotation.amount.toFixed(2),
          vatRate: quotation.vatRate.toFixed(2),
          snapshot: {
            title: quotation.title,
            currency: quotation.currency,
            lines: quotation.lines.map((l: any) => ({
              description: l.description,
              quantity: l.quantity.toString(),
              unitPrice: l.unitPrice.toString(),
            })),
          },
        },
      });
    }
  });
  revalidatePath(`/q/${token}`);
  redirect(`/q/${token}`);
}
