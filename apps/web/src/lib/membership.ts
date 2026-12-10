import { prisma } from '@businessportal/db';

export async function isMember(tenantId: string, userId: string): Promise<boolean> {
  const m = await prisma.membership.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    select: { status: true },
  });
  return m?.status === 'active';
}
