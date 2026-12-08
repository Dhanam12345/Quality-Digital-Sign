export const canViewFinancials = role => role === 'Super Admin';

function isAssignedTo(job, operator) {
  if (!operator) return false;
  const identity = typeof operator === 'string' ? { name: operator } : operator;
  if (job.operatorId) return Boolean(identity.id && identity.id === job.operatorId);
  if (job.operatorEmail) return Boolean(identity.email
    && identity.email.toLowerCase() === job.operatorEmail.toLowerCase());
  return Boolean(identity.name && job.operator === identity.name);
}

export function selectJobsForRole(jobs, role, operator) {
  const scopedJobs = role === 'Printing Operator'
    ? jobs.filter(job => isAssignedTo(job, operator))
    : role === 'Delivery Staff'
      ? jobs.filter(job => ['Delivery Pending', 'Delivery Failed', 'Rescheduled', 'Delivered'].includes(job.deliveryStatus))
      : jobs;

  if (canViewFinancials(role)) return scopedJobs;

  return scopedJobs.map(({ basePrice, addonPrices, totalPrice, ...job }) => job);
}

export function canTransition(role, job, nextStatus, operator) {
  if (role === 'Super Admin') return true;
  if (role === 'Admin') return job.status === 'Completed' && nextStatus === 'Delivered';
  if (role === 'Printing Operator') {
    return isAssignedTo(job, operator) && (
      (job.status === 'Assigned' && nextStatus === 'Accepted')
      || (job.status === 'Accepted' && nextStatus === 'Processing')
      || (job.status === 'Processing' && nextStatus === 'Finishing')
      || (job.status === 'Finishing' && nextStatus === 'Completed')
    );
  }
  return role === 'Delivery Staff' && job.status === 'Completed' && nextStatus === 'Delivered';
}

export const FINANCIAL_ROLES = ['Super Admin'];
