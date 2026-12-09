'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@businessportal/db';
import { auth } from '../../lib/auth';

export async function createCompany(formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');

  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 2 || name.length > 80) throw new Error('Company name must be 2-80 characters');

  const existing = await prisma.membership.findFirst({
    where: { userId: session.user.id, role: 'owner', tenant: { name } },
  });
  if (existing) redirect('/dashboard');

  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'company';
  const slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;

  await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({ data: { name, slug } });
    await tx.membership.create({
      data: { tenantId: tenant.id, userId: session.user.id, role: 'owner' },
    });
    await tx.auditEvent.create({
      data: {
        tenantId: tenant.id,
        actorUserId: session.user.id,
        action: 'tenant.create',
        entity: 'tenant',
        entityId: tenant.id,
        after: { name, slug },
      },
    });
  });

  redirect('/dashboard');
}
