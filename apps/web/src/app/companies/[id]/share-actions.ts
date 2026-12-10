'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '../../../lib/auth';
import { isMember } from '../../../lib/membership';
import { withTenant } from '../../../lib/tenant-db';
import { createShareLinkRecord } from '../../../lib/quote-share';

export async function createQuoteShareLink(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const quotationId = String(formData.get('quotationId') ?? '');
  const token = await withTenant(tenantId, async (db) => {
    const quotation = await db.quotation.findFirst({ where: { id: quotationId } });
    if (!quotation) throw new Error('Quotation not found');
    return createShareLinkRecord(db, tenantId, quotationId);
  });
  redirect(`/companies/${tenantId}?share=${token}`);
}
