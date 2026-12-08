export const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;

export function createJobPriceDraft(job) {
  const legacyTotal = Number(job.totalPrice);
  const basePrice = job.basePrice !== undefined && job.basePrice !== null && job.basePrice !== ''
    ? String(job.basePrice)
    : job.totalPrice !== undefined && job.totalPrice !== null && job.totalPrice !== ''
      && Number.isFinite(legacyTotal) && legacyTotal >= 0
      ? String(legacyTotal)
      : '';
  const addonPrices = Array.isArray(job.addonPrices)
    ? job.addonPrices.map(line => ({
      name: String(line?.name || ''),
      amount: line?.amount === undefined || line?.amount === null ? '' : String(line.amount)
    }))
    : [];
  const addonNames = new Set(addonPrices.map(line => line.name.trim().toLowerCase()).filter(Boolean));
  (Array.isArray(job.details) ? job.details : []).forEach(detail => {
    const name = String(detail || '').trim();
    const normalized = name.toLowerCase();
    if (name && !addonNames.has(normalized)) {
      addonPrices.push({ name, amount: '' });
      addonNames.add(normalized);
    }
  });
  return { basePrice, addonPrices };
}

export function getDraftPriceBreakdown(draft) {
  if (!draft || draft.basePrice === '') return null;
  const basePrice = Number(draft.basePrice);
  if (!Number.isFinite(basePrice) || basePrice < 0 || !Array.isArray(draft.addonPrices)) return null;
  const addons = draft.addonPrices.map(line => ({
    label: String(line.name || '').trim(),
    amount: line.amount === '' ? NaN : Number(line.amount)
  }));
  if (addons.some(line => !line.label || !Number.isFinite(line.amount) || line.amount < 0)) return null;
  return [{ label: 'Base product price', amount: basePrice }, ...addons];
}

export function getDraftJobAmount(draft) {
  const breakdown = getDraftPriceBreakdown(draft);
  return breakdown ? roundMoney(breakdown.reduce((sum, line) => sum + line.amount, 0)) : null;
}

export function normalizeJobPriceUpdate(draft) {
  const breakdown = getDraftPriceBreakdown(draft);
  if (!breakdown) return null;
  return {
    basePrice: breakdown[0].amount,
    addonPrices: breakdown.slice(1).map(line => ({ name: line.label, amount: line.amount }))
  };
}

export function getJobPriceBreakdown(job) {
  const hasBasePrice = job.basePrice !== undefined && job.basePrice !== null && job.basePrice !== '';
  if (!hasBasePrice) {
    const totalPrice = Number(job.totalPrice);
    return job.totalPrice !== undefined && job.totalPrice !== null && job.totalPrice !== ''
      && Number.isFinite(totalPrice) && totalPrice >= 0
      ? [{ label: 'Stored total', amount: totalPrice }]
      : null;
  }
  const basePrice = Number(job.basePrice);
  if (!Number.isFinite(basePrice) || basePrice < 0
    || (job.addonPrices != null && !Array.isArray(job.addonPrices))) return null;
  const addons = (job.addonPrices || []).map(line => ({
    label: String(line.name || 'Additional detail'),
    amount: Number(line.amount)
  }));
  if (addons.some(line => !Number.isFinite(line.amount) || line.amount < 0)) return null;
  return [{ label: 'Base product price', amount: basePrice }, ...addons];
}

export function getJobAmount(job) {
  const breakdown = getJobPriceBreakdown(job);
  return breakdown
    ? roundMoney(breakdown.reduce((sum, line) => sum + line.amount, 0))
    : null;
}

export function getJobCompletionDate(job, auditLog = []) {
  const completedAt = job.completedAt || auditLog.find(entry =>
    entry.jobId === job.id && entry.to === 'Completed'
  )?.timestamp;
  const deliveredAt = job.status === 'Delivered'
    ? job.deliveredAt || auditLog.find(entry =>
      entry.jobId === job.id && ['Delivered', 'Successfully Delivered'].includes(entry.to)
    )?.timestamp
    : '';
  return completedAt || deliveredAt ? String(completedAt || deliveredAt).slice(0, 10) : '';
}

export function getJobPeriodicDate(job, auditLog = []) {
  return getJobCompletionDate(job, auditLog)
    || (job.createdAt ? String(job.createdAt).slice(0, 10) : '');
}

export const isPeriodicCustomer = customer => customer?.isPeriodic === true || customer?.periodic === true;

export function getInvoiceBalance(invoice) {
  return roundMoney(Math.max(0,
    Number(invoice.total || 0) - Number(invoice.paid || 0) - Number(invoice.carriedForwardAmount || 0)
  ));
}

export function getNextInvoiceNumber(invoices, gst, date = new Date()) {
  const prefix = gst ? 'GST' : 'NGST';
  const year = date.getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  const sequence = invoices.reduce((max, invoice) => {
    const match = String(invoice.number || '').match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  return `${prefix}-${year}-${String(sequence).padStart(3, '0')}`;
}

export function getNextPeriodicInvoiceNumber(invoices, gst, date = new Date()) {
  const prefix = gst ? 'PER-GST' : 'PER-NGST';
  const year = date.getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  const sequence = invoices.reduce((max, invoice) => {
    const match = String(invoice.number || '').match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  return `${prefix}-${year}-${String(sequence).padStart(3, '0')}`;
}

export function invoiceShareMessage(invoice) {
  const currency = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  });
  const lines = (invoice.lines || []).map(line => {
    const date = line.date ? `${String(line.date).slice(0, 10)} · ` : '';
    const breakdown = line.priceBreakdown?.length
      ? ` (${line.priceBreakdown.map(item => `${item.label} ${currency.format(Number(item.amount) || 0)}`).join(' + ')})`
      : '';
    return `${date}${line.jobId ? `${line.jobId} · ` : ''}${line.product || 'Statement item'}${breakdown}: ${currency.format(Number(line.amount) || 0)}`;
  });
  const due = getInvoiceBalance(invoice);
  const dateSummary = invoice.periodic
    ? `Period: ${String(invoice.periodStart || '').slice(0, 10)} – ${String(invoice.periodEnd || '').slice(0, 10)}`
    : invoice.billingDate ? `Date: ${String(invoice.billingDate).slice(0, 10)}` : '';
  return [
    `Hi ${invoice.customerName || 'there'},`,
    `${invoice.periodic ? 'Periodic statement' : 'Invoice'} ${invoice.number}`,
    dateSummary,
    ...lines,
    `Total: ${currency.format(Number(invoice.total) || 0)}`,
    `Paid: ${currency.format(Number(invoice.paid) || 0)}`,
    `Balance due: ${currency.format(due)}`,
    invoice.carriedForwardTo ? `Remaining balance carried to: ${invoice.carriedForwardTo}` : ''
  ].filter(Boolean).join('\n');
}
