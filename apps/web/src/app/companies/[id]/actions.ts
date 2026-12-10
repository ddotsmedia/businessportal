'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { auth } from '../../../lib/auth';
import { isMember } from '../../../lib/membership';
import { withTenant } from '../../../lib/tenant-db';

export async function addCustomer(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim() || null;
  if (name.length < 2 || name.length > 120) throw new Error('Customer name must be 2-120 characters');

  await withTenant(tenantId, (db) =>
    db.customer.create({ data: { tenantId, name, email } }),
  );
  revalidatePath(`/companies/${tenantId}`);
}

export async function addQuotation(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const customerId = String(formData.get('customerId') ?? '');
  const title = String(formData.get('title') ?? '').trim();
  const amount = Number(formData.get('amount'));
  if (!customerId) throw new Error('Choose a customer');
  if (title.length < 2 || title.length > 160) throw new Error('Title must be 2-160 characters');
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) {
    throw new Error('Amount must be a positive number');
  }

  await withTenant(tenantId, async (db) => {
    // RLS limits this lookup to the tenant's own customers.
    const customer = await db.customer.findFirst({ where: { id: customerId } });
    if (!customer) throw new Error('Customer not found');
    await db.quotation.create({
      data: { tenantId, customerId, title, amount: amount.toFixed(2) },
    });
  });
  revalidatePath(`/companies/${tenantId}`);
}

export async function setQuotationStatus(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const quotationId = String(formData.get('quotationId') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!['accepted', 'rejected'].includes(status)) throw new Error('Invalid status');

  await withTenant(tenantId, async (db) => {
    // RLS limits this update to the tenant's own quotations.
    await db.quotation.update({ where: { id: quotationId }, data: { status } });
  });
  revalidatePath(`/companies/${tenantId}`);
}
