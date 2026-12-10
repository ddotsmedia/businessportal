'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { auth } from '../../../lib/auth';
import { isMember } from '../../../lib/membership';
import { withTenant } from '../../../lib/tenant-db';
import { createContractFromQuote, generateReminders } from '../../../lib/contracts';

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
    const quotation = await db.quotation.findFirst({
      where: { id: quotationId },
      include: { lines: { orderBy: { createdAt: 'asc' } } },
    });
    if (!quotation) throw new Error('Quotation not found');
    if (quotation.status !== 'draft') throw new Error('Quotation is already decided');
    await db.quotation.update({ where: { id: quotationId }, data: { status } });

    // Accepting freezes the current content as an immutable version.
    if (status === 'accepted') {
      await createContractFromQuote(db, tenantId, quotation);
      const count = await db.quotationVersion.count({ where: { quotationId } });
      await db.quotationVersion.create({
        data: {
          tenantId,
          quotationId,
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
  revalidatePath(`/companies/${tenantId}`);
}

export async function addQuotationLine(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const quotationId = String(formData.get('quotationId') ?? '');
  const description = String(formData.get('description') ?? '').trim();
  const quantity = Number(formData.get('quantity'));
  const unitPrice = Number(formData.get('unitPrice'));
  if (description.length < 2 || description.length > 200) throw new Error('Description must be 2-200 characters');
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) throw new Error('Quantity must be positive');
  if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 999_999_999) throw new Error('Unit price must be zero or more');

  await withTenant(tenantId, async (db) => {
    // RLS limits these reads and writes to the tenant's own rows.
    const quotation = await db.quotation.findFirst({ where: { id: quotationId } });
    if (!quotation) throw new Error('Quotation not found');
    if (quotation.status !== 'draft') throw new Error('Only draft quotations can change');

    await db.quotationLine.create({
      data: { tenantId, quotationId, description, quantity: quantity.toFixed(2), unitPrice: unitPrice.toFixed(2) },
    });

    await recomputeQuotationTotal(db, quotationId);
  });
  revalidatePath(`/companies/${tenantId}`);
}

export async function addRenewalAsset(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const contractId = String(formData.get('contractId') ?? '');
  const kind = String(formData.get('kind') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const renewalDate = new Date(String(formData.get('renewalDate') ?? ''));
  if (!['domain', 'ssl', 'hosting', 'amc'].includes(kind)) throw new Error('Invalid asset type');
  if (name.length < 2 || name.length > 120) throw new Error('Asset name must be 2-120 characters');
  if (Number.isNaN(renewalDate.getTime())) throw new Error('Choose a renewal date');

  await withTenant(tenantId, async (db) => {
    const contract = await db.contract.findFirst({ where: { id: contractId } });
    if (!contract) throw new Error('Contract not found');
    const asset = await db.renewalAsset.create({
      data: { tenantId, contractId, kind, name, renewalDate },
    });
    await generateReminders(db, tenantId, asset.id, renewalDate);
  });
  revalidatePath(`/companies/${tenantId}`);
}

export async function setQuotationVatRate(tenantId: string, formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  if (!(await isMember(tenantId, session.user.id))) redirect('/dashboard');

  const quotationId = String(formData.get('quotationId') ?? '');
  const vatRate = Number(formData.get('vatRate'));
  if (![0, 5].includes(vatRate)) throw new Error('VAT rate must be 0% or 5%');

  await withTenant(tenantId, async (db) => {
    const quotation = await db.quotation.findFirst({ where: { id: quotationId } });
    if (!quotation) throw new Error('Quotation not found');
    if (quotation.status !== 'draft') throw new Error('Only draft quotations can change');
    await db.quotation.update({ where: { id: quotationId }, data: { vatRate: vatRate.toFixed(2) } });
    await recomputeQuotationTotal(db, quotationId);
  });
  revalidatePath(`/companies/${tenantId}`);
}

// Stored amount = subtotal from lines + VAT, all in integer fils (1/100) to avoid float drift.
async function recomputeQuotationTotal(db: any, quotationId: string) {
  const quotation = await db.quotation.findFirst({ where: { id: quotationId } });
  const lines = await db.quotationLine.findMany({ where: { quotationId } });
  const subtotalFils = lines.reduce(
    (sum: number, l: any) => sum + Math.round(Number(l.quantity) * 100) * Math.round(Number(l.unitPrice) * 100) / 100,
    0,
  );
  const vatFils = Math.round((subtotalFils * Number(quotation.vatRate)) / 100);
  await db.quotation.update({
    where: { id: quotationId },
    data: { amount: ((subtotalFils + vatFils) / 100).toFixed(2) },
  });
}
