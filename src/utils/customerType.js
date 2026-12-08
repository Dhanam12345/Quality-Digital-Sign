export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0091') && digits.length === 14) return digits.slice(4);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

export function isValidPhone(phone) {
  const value = String(phone || '').trim();
  const digits = value.replace(/\D/g, '');
  return /^[\d\s()+.-]+$/.test(value) && normalizePhone(value).length === 10
    && [10, 11, 12, 14].includes(digits.length);
}

export function findCustomerByPhone(customers, phone) {
  if (!isValidPhone(phone)) return null;
  const normalizedPhone = normalizePhone(phone);
  return customers.find(customer => normalizePhone(customer.phone) === normalizedPhone) || null;
}

export function getCustomerType(customer, jobs, customers = [customer]) {
  const phone = normalizePhone(customer.phone);
  const matchingCustomerIds = new Set(
    customers
      .filter(item => item.id === customer.id || (phone && normalizePhone(item.phone) === phone))
      .map(item => item.id)
  );
  const completedJobs = jobs.filter(job =>
    matchingCustomerIds.has(job.customerId) && ['Completed', 'Delivered'].includes(job.status)
  ).length;

  return completedJobs >= 2 ? 'Regular Customer' : 'One-Time Customer';
}
