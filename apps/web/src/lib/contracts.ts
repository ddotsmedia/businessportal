// Contract and renewal helpers. Callers pass a db handle already scoped by withTenant.

export const REMINDER_OFFSETS = [60, 30, 14, 7];
const DAY = 24 * 60 * 60 * 1000;

export async function createContractFromQuote(db: any, tenantId: string, quotation: any) {
  return db.contract.upsert({
    where: { quotationId: quotation.id },
    update: {},
    create: {
      tenantId,
      quotationId: quotation.id,
      customerId: quotation.customerId,
      title: quotation.title,
      amount: quotation.amount.toFixed(2),
      currency: quotation.currency,
      startDate: new Date(),
    },
  });
}

// One reminder row per (asset, renewal date, offset); the unique index makes this idempotent.
export async function generateReminders(db: any, tenantId: string, assetId: string, renewalDate: Date) {
  await db.renewalReminder.createMany({
    data: REMINDER_OFFSETS.map((offsetDays) => ({
      tenantId,
      assetId,
      dueDate: renewalDate,
      offsetDays,
    })),
    skipDuplicates: true,
  });
}

export function reminderFireDate(dueDate: Date, offsetDays: number) {
  return new Date(dueDate.getTime() - offsetDays * DAY);
}
