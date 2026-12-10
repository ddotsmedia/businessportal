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
