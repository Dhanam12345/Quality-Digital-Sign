export const STATUSES = ['Job Entered', 'Assigned', 'Accepted', 'Processing', 'Finishing', 'Completed', 'Delivered'];

export const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0
}).format(Number(value) || 0);

export const dateInput = date => new Date(date).toISOString().slice(0, 10);
export const formatDate = date => date ? new Date(date).toLocaleDateString('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
}) : '—';
export const formatDateTime = date => date ? new Date(date).toLocaleString('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short'
}) : '—';
export const makeId = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
export const jobIdNumber = id => Number((id || '').match(/(\d{4})$/)?.[1] || 0);
export const fiscalYear = date => {
  const value = new Date(date);
  const start = value.getMonth() >= 3 ? value.getFullYear() : value.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
};
