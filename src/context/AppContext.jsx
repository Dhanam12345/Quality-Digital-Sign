import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { initialData } from '../data/mockData';
import { makeId } from '../utils/format';
import {
  getInvoiceBalance, getJobAmount, getJobCompletionDate, getJobPeriodicDate,
  getJobPriceBreakdown, isPeriodicCustomer, normalizeJobPriceUpdate, roundMoney
} from '../utils/billing';
import { canTransition } from '../utils/permissions';
import { normalizePhone } from '../utils/customerType';

const STORAGE_KEY = 'qds-prototype-v2';
const AppContext = createContext(null);

function loadInitialState() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return initialData();
    const persisted = JSON.parse(saved);
    const defaults = initialData();
    const users = (persisted.users || defaults.users).map(user => {
      const defaultUser = defaults.users.find(item => item.id === user.id);
      return { ...defaultUser, ...user, email: user.email || defaultUser?.email || '' };
    });
    const customers = (persisted.customers || defaults.customers).map(customer => {
      const periodic = customer.isPeriodic === undefined ? customer.periodic === true : customer.isPeriodic === true;
      return { ...customer, isPeriodic: periodic, periodic };
    });
    const jobs = (persisted.jobs || []).map(job => {
      const assignedUser = users.find(user => user.id === job.operatorId)
        || users.find(user => user.name === job.operator);
      const assignmentEvent = (persisted.auditLog || []).find(entry =>
        entry.jobId === job.id && entry.from === 'Job Entered' && entry.to === 'Assigned'
      );
      const migratedAssignments = assignedUser && assignmentEvent ? [{
        id: `migrated-${job.id}`,
        fromOperatorId: null,
        fromOperator: '',
        toOperatorId: assignedUser.id,
        toOperator: assignedUser.name,
        toOperatorEmail: assignedUser.email || '',
        user: assignmentEvent.user,
        role: assignmentEvent.role,
        timestamp: assignmentEvent.timestamp
      }] : [];
      return {
        ...job,
        material: job.material || job.product || '',
        priority: job.priority || 'Normal',
        referenceFiles: job.referenceFiles || [],
        deliveryStatus: job.deliveryStatus || (job.status === 'Delivered'
          ? 'Delivered'
          : job.status === 'Completed'
            ? 'Delivery Pending'
            : ''),
        billingStatus: job.billingStatus || (job.billedInvoiceId ? 'BILLED' : ''),
        isBilled: job.isBilled === true || Boolean(job.billedInvoiceId) || job.billingStatus === 'BILLED',
        operatorId: job.operatorId || assignedUser?.id || '',
        operatorEmail: job.operatorEmail || assignedUser?.email || '',
        assignedAt: job.assignedAt || assignmentEvent?.timestamp || null,
        assignmentHistory: job.assignmentHistory?.length ? job.assignmentHistory : migratedAssignments
      };
    });
    const currentUser = users.find(user => user.id === persisted.currentUserId && user.active);
    return {
      ...defaults,
      ...persisted,
      users,
      customers,
      jobs,
      currentUserId: currentUser?.id || '',
      role: currentUser?.role || '',
      operatorId: currentUser?.role === 'Printing Operator' ? currentUser.id : '',
      notifications: persisted.notifications || []
    };
  } catch (error) {
    console.error('Unable to load saved demo data; starting with fresh mock data.', error);
    return initialData();
  }
}

function preparePricedJobs(jobs, priceUpdates) {
  if (!Array.isArray(priceUpdates) || priceUpdates.length !== jobs.length) return null;
  const updatesByJob = new Map(priceUpdates.map(update => [update?.jobId, update]));
  if (updatesByJob.size !== jobs.length || jobs.some(job => !updatesByJob.has(job.id))) return null;
  const pricedJobs = jobs.map(job => {
    const prices = normalizeJobPriceUpdate(updatesByJob.get(job.id));
    return prices ? { ...job, ...prices } : null;
  });
  return pricedJobs.some(job => !job) ? null : pricedJobs;
}

function matchesPriceBreakdown(line, job) {
  const expected = getJobPriceBreakdown(job);
  return Boolean(expected
    && Array.isArray(line?.priceBreakdown)
    && line.priceBreakdown.length === expected.length
    && expected.every((item, index) => line.priceBreakdown[index]?.label === item.label
      && Number.isFinite(Number(line.priceBreakdown[index].amount))
      && Math.abs(Number(line.priceBreakdown[index].amount) - item.amount) <= 0.01));
}

export function reducer(state, action) {
  const timestamp = action.timestamp || new Date().toISOString();
  switch (action.type) {
    case 'AUTHENTICATE': {
      const username = String(action.username || '').trim().toLowerCase();
      const user = state.users.find(item => item.active
        && item.username?.toLowerCase() === username
        && item.password === action.password);
      if (!user) return { ...state, authError: 'Username or password is incorrect.' };
      return {
        ...state,
        currentUserId: user.id,
        role: user.role,
        operatorId: user.role === 'Printing Operator' ? user.id : '',
        authError: ''
      };
    }
    case 'LOGOUT':
      return { ...state, currentUserId: '', role: '', operatorId: '', authError: '' };
    case 'CREATE_CUSTOMER':
      if (!['Super Admin', 'Admin'].includes(state.role)) return state;
      if (state.customers.some(customer => normalizePhone(customer.phone) === normalizePhone(action.customer.phone))) return state;
      return {
        ...state,
        customers: [...state.customers, {
          ...action.customer,
          isPeriodic: action.customer.isPeriodic === undefined
            ? action.customer.periodic === true
            : action.customer.isPeriodic === true,
          periodic: action.customer.isPeriodic === undefined
            ? action.customer.periodic === true
            : action.customer.isPeriodic === true
        }]
      };
    case 'UPDATE_CUSTOMER':
      if (!['Super Admin', 'Admin'].includes(state.role)) return state;
      return { ...state, customers: state.customers.map(customer => {
        if (customer.id !== action.customer.id) return customer;
        const periodic = action.customer.isPeriodic === undefined
          ? action.customer.periodic === true
          : action.customer.isPeriodic === true;
        return { ...action.customer, isPeriodic: periodic, periodic };
      }) };
    case 'CREATE_JOB': {
      if (!['Super Admin', 'Admin'].includes(state.role)) return state;
      const assignedUser = state.users.find(user => user.id === action.job.operatorId && user.role === 'Printing Operator' && user.active);
      if (!assignedUser || !action.job.printer) return state;
      const id = `QDS-${new Date(timestamp).getFullYear()}-${String(state.nextJobNumber).padStart(4, '0')}`;
      const actor = state.users.find(user => user.id === state.currentUserId);
      const assignment = {
        id: makeId('assignment'),
        fromOperatorId: null,
        fromOperator: '',
        toOperatorId: assignedUser.id,
        toOperator: assignedUser.name,
        toOperatorEmail: assignedUser.email || '',
        user: actor?.name || action.user,
        role: actor?.role || state.role,
        timestamp
      };
      const pricing = state.role === 'Super Admin'
        ? {
          basePrice: action.job.basePrice ?? null,
          addonPrices: Array.isArray(action.job.addonPrices) ? action.job.addonPrices : []
        }
        : { basePrice: null, addonPrices: [] };
      const job = {
        ...action.job,
        ...pricing,
        totalPrice: null,
        isBilled: false,
        id,
        operator: assignedUser.name,
        operatorEmail: assignedUser.email || '',
        createdAt: timestamp,
        assignedAt: timestamp,
        assignedBy: actor?.name || action.user,
        status: 'Assigned',
        assignmentHistory: [assignment]
      };
      const audit = { id: makeId('audit'), jobId: id, type: 'status', from: 'Job Entered', to: 'Assigned', user: actor?.name || action.user, role: actor?.role || state.role, timestamp };
      return {
        ...state,
        jobs: [job, ...state.jobs],
        auditLog: [audit, ...state.auditLog],
        nextJobNumber: state.nextJobNumber + 1
      };
    }
    case 'ASSIGN_JOB': {
      const job = state.jobs.find(item => item.id === action.jobId);
      const actor = state.users.find(user => user.id === state.currentUserId);
      const assignedUser = state.users.find(user => user.id === action.operatorId && user.role === 'Printing Operator' && user.active);
      const canAssign = ['Super Admin', 'Admin'].includes(state.role)
        && ['Job Entered', 'Rejected'].includes(job?.status)
        && assignedUser
        && action.printer
        && !(job.status === 'Rejected' && assignedUser.id === job.lastAssignedOperatorId);
      if (!canAssign) return state;
      const assignment = {
        id: makeId('assignment'),
        fromOperatorId: job.lastAssignedOperatorId || job.operatorId || null,
        fromOperator: job.lastAssignedOperator || job.operator || '',
        toOperatorId: assignedUser.id,
        toOperator: assignedUser.name,
        toOperatorEmail: assignedUser.email || '',
        user: actor?.name || action.user,
        role: actor?.role || state.role,
        timestamp,
        reason: job.rejectionReason || ''
      };
      const audit = { id: makeId('audit'), jobId: action.jobId, type: 'status', from: job.status, to: 'Assigned', user: actor?.name || action.user, role: actor?.role || state.role, timestamp };
      return {
        ...state,
        jobs: state.jobs.map(item => item.id === action.jobId ? {
          ...item,
          printer: action.printer,
          operator: assignedUser.name,
          operatorId: assignedUser.id,
          operatorEmail: assignedUser.email || '',
          assignedAt: timestamp,
          assignedBy: actor?.name || action.user,
          status: 'Assigned',
          acceptedBy: '',
          acceptedAt: null,
          assignmentHistory: [...(item.assignmentHistory || []), assignment]
        } : item),
        auditLog: [audit, ...state.auditLog]
      };
    }
    case 'TRANSITION_JOB': {
      const job = state.jobs.find(item => item.id === action.jobId);
      const actor = state.users.find(user => user.id === state.currentUserId && user.active);
      const operator = actor?.role === 'Printing Operator' ? actor : null;
      if (!job || !actor || action.role !== actor.role || !canTransition(actor.role, job, action.to, operator)) return state;
      const updated = {
        ...job,
        status: action.to,
        deliveryStatus: action.to === 'Completed'
          ? 'Delivery Pending'
          : action.to === 'Delivered'
            ? 'Delivered'
            : job.deliveryStatus,
        acceptedBy: action.to === 'Accepted' ? operator?.name || action.user : job.acceptedBy,
        acceptedByEmail: action.to === 'Accepted' ? operator?.email || '' : job.acceptedByEmail,
        acceptedAt: action.to === 'Accepted' ? timestamp : job.acceptedAt,
        completedAt: action.to === 'Completed' ? timestamp : job.completedAt,
        deliveredAt: action.to === 'Delivered' ? timestamp : job.deliveredAt
      };
      return {
        ...state,
        jobs: state.jobs.map(item => item.id === action.jobId ? updated : item),
        auditLog: [{ id: makeId('audit'), jobId: action.jobId, type: 'status', from: job.status, to: action.to, user: actor.name, role: actor.role, timestamp }, ...state.auditLog],
        notifications: actor.role === 'Printing Operator' && action.to === 'Accepted' ? [{
          id: makeId('notification'),
          jobId: job.id,
          type: 'accepted',
          message: `${actor.name} accepted ${job.id} · ${job.customer}`,
          user: actor.name,
          timestamp
        }, ...(state.notifications || [])].slice(0, 30) : state.notifications
      };
    }
    case 'DELIVERY_OUTCOME': {
      const job = state.jobs.find(item => item.id === action.jobId);
      const actor = state.users.find(user => user.id === state.currentUserId && user.active);
      if (!job || !actor || !['Admin', 'Delivery Staff'].includes(actor.role)) return state;

      const retry = action.outcome === 'Retry';
      const delivered = action.outcome === 'Successfully Delivered';
      const failed = action.outcome === 'Customer Not Available';
      const rescheduled = action.outcome === 'Rescheduled';
      if (!retry && !delivered && !failed && !rescheduled) return state;
      if (retry && !['Delivery Failed', 'Rescheduled'].includes(job.deliveryStatus)) return state;
      if (!retry && !['Delivery Pending', 'Rescheduled', 'Delivery Failed'].includes(job.deliveryStatus)) return state;

      const timestamp = action.timestamp || new Date().toISOString();
      const deliveryStatus = retry
        ? 'Delivery Pending'
        : delivered
          ? 'Delivered'
          : failed
            ? 'Delivery Failed'
            : 'Rescheduled';
      const status = retry
        ? 'Completed'
        : deliveryStatus;
      const updated = {
        ...job,
        status,
        deliveryStatus,
        deliveryRemarks: String(action.remarks || '').trim(),
        receivedBy: delivered ? String(action.receivedBy || '').trim() : '',
        deliveredAt: delivered ? timestamp : (retry || failed || rescheduled ? null : job.deliveredAt),
        deliveryFailedAt: failed ? timestamp : (retry ? null : job.deliveryFailedAt),
        rescheduledDate: rescheduled ? String(action.rescheduledDate || '').trim() : (retry ? '' : job.rescheduledDate),
        deliveryAttemptCount: Number(job.deliveryAttemptCount || 0) + (retry ? 1 : 0)
      };
      if (!retry && delivered && !updated.receivedBy) return state;
      if (!retry && rescheduled && !updated.rescheduledDate) return state;

      const audit = {
        id: makeId('audit'),
        jobId: action.jobId,
        type: 'delivery',
        from: job.deliveryStatus || 'Completed',
        to: deliveryStatus,
        user: actor.name,
        role: actor.role,
        timestamp,
        receivedBy: updated.receivedBy,
        remarks: updated.deliveryRemarks,
        rescheduledDate: updated.rescheduledDate
      };
      return {
        ...state,
        jobs: state.jobs.map(item => item.id === action.jobId ? updated : item),
        auditLog: [audit, ...state.auditLog]
      };
    }
    case 'REJECT_JOB': {
      const job = state.jobs.find(item => item.id === action.jobId);
      const operator = state.users.find(user => user.id === state.currentUserId && user.role === 'Printing Operator' && user.active);
      const reason = String(action.reason || '').trim();
      if (!job || !operator || state.role !== 'Printing Operator' || !reason
        || !canTransition(state.role, job, 'Accepted', operator)) return state;
      const updated = {
        ...job,
        status: 'Rejected',
        lastAssignedOperatorId: operator.id,
        lastAssignedOperator: operator.name,
        lastAssignedOperatorEmail: operator.email || '',
        operator: '',
        operatorId: '',
        operatorEmail: '',
        rejectionReason: reason,
        rejectedBy: operator.name,
        rejectedByEmail: operator.email || '',
        rejectedAt: timestamp
      };
      const audit = { id: makeId('audit'), jobId: action.jobId, type: 'status', from: 'Assigned', to: 'Rejected', user: operator.name, role: state.role, note: reason, timestamp };
      return {
        ...state,
        jobs: state.jobs.map(item => item.id === action.jobId ? updated : item),
        auditLog: [audit, ...state.auditLog],
        notifications: [{
          id: makeId('notification'),
          jobId: job.id,
          type: 'rejected',
          message: `${operator.name} rejected ${job.id} · ${job.customer}: ${reason}`,
          user: operator.name,
          timestamp
        }, ...(state.notifications || [])].slice(0, 30)
      };
    }
    case 'EDIT_JOB_PRICE': {
      if (state.role !== 'Super Admin') return state;
      const oldValue = state.jobs.find(item => item.id === action.jobId);
      if (!oldValue || !Number.isFinite(Number(action.basePrice)) || Number(action.basePrice) < 0) return state;
      const next = { ...oldValue, basePrice: Number(action.basePrice), addonPrices: action.addonPrices.map(line => ({ ...line, amount: Number(line.amount) || 0 })) };
      return {
        ...state,
        jobs: state.jobs.map(item => item.id === action.jobId ? next : item),
        auditLog: [{ id: makeId('audit'), jobId: action.jobId, type: 'price', from: oldValue.basePrice, to: next.basePrice, oldAddons: oldValue.addonPrices, newAddons: next.addonPrices, user: action.user, role: action.role, timestamp }, ...state.auditLog]
      };
    }
    case 'STOCK_MOVE': {
      if (!['Super Admin', 'Admin'].includes(state.role)) return state;
      const item = state.inventory.find(stock => stock.id === action.itemId);
      if (!item) return state;
      const quantity = Number(action.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0 || (action.direction === 'out' && quantity > item.balance)) return state;
      const delta = action.direction === 'in' ? quantity : -quantity;
      return {
        ...state,
        inventory: state.inventory.map(stock => stock.id === item.id ? { ...stock, balance: stock.balance + delta } : stock),
        stockTransactions: [{ id: makeId('stock'), itemId: item.id, itemName: item.name, type: action.direction === 'in' ? 'Stock In' : 'Stock Out', quantity, reference: action.reference, date: timestamp }, ...state.stockTransactions]
      };
    }
    case 'IMPORT_STOCK': {
      if (!['Super Admin', 'Admin'].includes(state.role)) return state;
      let inventory = [...state.inventory];
      const transactions = [];
      action.rows.forEach(row => {
        const existing = inventory.find(item => item.name.toLowerCase() === row.name.toLowerCase());
        if (existing) {
          inventory = inventory.map(item => item.id === existing.id ? { ...item, balance: Number(row.balance), reorderLevel: Number(row.reorderLevel), unit: row.unit || item.unit, category: row.category || item.category } : item);
          transactions.push({ id: makeId('stock'), itemId: existing.id, itemName: existing.name, type: 'Import', quantity: Number(row.balance), reference: 'Bulk import', date: timestamp });
        } else {
          const item = { id: makeId('item'), name: row.name, category: row.category || 'General', unit: row.unit || 'units', balance: Number(row.balance), reorderLevel: Number(row.reorderLevel) };
          inventory.push(item);
          transactions.push({ id: makeId('stock'), itemId: item.id, itemName: item.name, type: 'Import', quantity: item.balance, reference: 'Bulk import', date: timestamp });
        }
      });
      return { ...state, inventory, stockTransactions: [...transactions, ...state.stockTransactions] };
    }
    case 'CREATE_INVOICE': {
      if (state.role !== 'Super Admin') return state;
      const invoice = action.invoice;
      if (!invoice || !Array.isArray(invoice.jobIds) || invoice.jobIds.length === 0
        || new Set(invoice.jobIds).size !== invoice.jobIds.length
        || !invoice.customerId || !invoice.billingDate
        || !Array.isArray(invoice.lines)
        || invoice.lines.length !== invoice.jobIds.length
        || state.invoices.some(existing => existing.id === invoice.id
          || existing.number === invoice.number
          || (!existing.periodic && existing.customerId === invoice.customerId
            && String(existing.billingDate || '').slice(0, 10) === invoice.billingDate))) return state;
      const customer = state.customers.find(item => item.id === invoice.customerId);
      if (!customer) return state;
      const eligibleJobs = state.jobs.filter(job =>
        job.customerId === invoice.customerId
        && ['Completed', 'Delivered'].includes(job.status)
        && !job.billedInvoiceId
        && job.isBilled !== true
        && job.billingStatus !== 'BILLED'
        && getJobCompletionDate(job, state.auditLog || []) === invoice.billingDate
      );
      const requestedIds = [...invoice.jobIds].sort();
      const eligibleIds = eligibleJobs.map(job => job.id).sort();
      if (eligibleJobs.length === 0 || requestedIds.length !== eligibleIds.length
        || requestedIds.some((jobId, index) => jobId !== eligibleIds[index])) return state;
      const pricedJobs = preparePricedJobs(eligibleJobs, action.priceUpdates);
      if (!pricedJobs) return state;
      const hasGst = eligibleJobs.some(job => job.gstType === 'GST');
      const validNumber = hasGst
        ? /^GST-\d{4}-\d{3,}$/.test(String(invoice.number))
        : /^NGST-\d{4}-\d{3,}$/.test(String(invoice.number));
      if (!validNumber) return state;
      const pricedJobsById = new Map(pricedJobs.map(job => [job.id, job]));
      const amountsByJob = new Map(pricedJobs.map(job => [job.id, getJobAmount(job)]));
      if ([...amountsByJob.values()].some(amount => !Number.isFinite(amount) || amount < 0)) return state;
      const expectedSubtotal = roundMoney([...amountsByJob.values()].reduce((sum, amount) => sum + amount, 0));
      if (!Number.isFinite(expectedSubtotal) || expectedSubtotal <= 0
        || !Number.isFinite(Number(invoice.subtotal))
        || Math.abs(Number(invoice.subtotal) - expectedSubtotal) > 0.01) return state;
      const linesByJob = new Map(invoice.lines.map(line => [line.jobId, line]));
      if (linesByJob.size !== pricedJobs.length
        || pricedJobs.some(job => {
          const line = linesByJob.get(job.id);
          const amount = amountsByJob.get(job.id);
          return !line || !Number.isFinite(Number(line.amount))
            || Math.abs(Number(line.amount) - amount) > 0.01
            || !matchesPriceBreakdown(line, job);
        })) return state;
      const taxableByRate = new Map();
      eligibleJobs.filter(job => job.gstType === 'GST').forEach(job => {
        const rate = Number(job.taxRate);
        if (Number.isFinite(rate) && rate >= 0) {
          const amount = amountsByJob.get(job.id);
          taxableByRate.set(rate, (taxableByRate.get(rate) || 0) + amount);
        }
      });
      if (hasGst && eligibleJobs.some(job => job.gstType === 'GST'
        && (!Number.isFinite(Number(job.taxRate)) || Number(job.taxRate) < 0))) return state;
      const expectedTax = roundMoney([...taxableByRate.entries()].reduce((sum, [rate, amount]) =>
        sum + roundMoney(amount * rate / 100), 0));
      const expectedBreakdown = [...taxableByRate.entries()].map(([rate, amount]) => {
        const tax = roundMoney(amount * rate / 100);
        const cgst = roundMoney(tax / 2);
        return { rate, taxableAmount: roundMoney(amount), cgst, sgst: roundMoney(tax - cgst) };
      });
      if (!Array.isArray(invoice.taxBreakdown) || invoice.taxBreakdown.length !== expectedBreakdown.length
        || expectedBreakdown.some(expected => {
          const item = invoice.taxBreakdown.find(line => Number(line.rate) === expected.rate);
          return !item || Math.abs(Number(item.taxableAmount) - expected.taxableAmount) > 0.01
            || Math.abs(Number(item.cgst) - expected.cgst) > 0.01
            || Math.abs(Number(item.sgst) - expected.sgst) > 0.01;
        })
        || !Number.isFinite(Number(invoice.taxableSubtotal))
        || Math.abs(Number(invoice.taxableSubtotal) - [...taxableByRate.values()].reduce((sum, amount) => sum + amount, 0)) > 0.01
        || !Number.isFinite(Number(invoice.cgst))
        || Math.abs(Number(invoice.cgst) - expectedBreakdown.reduce((sum, item) => sum + item.cgst, 0)) > 0.01
        || !Number.isFinite(Number(invoice.sgst))
        || Math.abs(Number(invoice.sgst) - expectedBreakdown.reduce((sum, item) => sum + item.sgst, 0)) > 0.01) return state;
      if (!Number.isFinite(Number(invoice.total))
        || Math.abs(Number(invoice.total) - roundMoney(expectedSubtotal + expectedTax)) > 0.01) return state;
      const newJobs = state.jobs.map(job => {
        const pricedJob = pricedJobsById.get(job.id);
        return pricedJob
          ? {
            ...job,
            basePrice: pricedJob.basePrice,
            addonPrices: pricedJob.addonPrices,
            billedInvoiceId: invoice.id,
            isBilled: true,
            billingStatus: 'BILLED'
          }
          : job;
      });
      const savedInvoice = {
        ...invoice,
        subtotal: expectedSubtotal,
        total: roundMoney(expectedSubtotal + expectedTax),
        paid: 0,
        payments: [],
        paymentStatus: 'UNPAID'
      };
      const ledger = { id: makeId('ledger'), partyId: customer.id, partyName: customer.name, date: timestamp, type: 'Invoice', reference: invoice.number, debit: savedInvoice.total, credit: 0, note: 'Invoice generated', invoiceId: invoice.id };
      return {
        ...state,
        jobs: newJobs,
        invoices: [savedInvoice, ...state.invoices],
        ledgerEntries: [ledger, ...state.ledgerEntries]
      };
    }
    case 'CREATE_PERIODIC_BILL': {
      if (state.role !== 'Super Admin') return state;
      const invoice = action.invoice;
      if (!invoice) return state;
      const customer = state.customers.find(item => item.id === invoice.customerId);
      if (!customer || !isPeriodicCustomer(customer)
        || !invoice.periodic || !invoice.id || !invoice.number
        || !Array.isArray(invoice.jobIds) || new Set(invoice.jobIds).size !== invoice.jobIds.length
        || !Array.isArray(invoice.lines)
        || state.invoices.some(item => item.id === invoice.id || item.number === invoice.number)) return state;
      const periodEnd = String(invoice.periodEnd || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(periodEnd)
        || periodEnd > new Date(timestamp).toISOString().slice(0, 10)) return state;
      const eligibleJobs = state.jobs.filter(job => {
        const completedDate = getJobPeriodicDate(job, state.auditLog || []);
        return job.customerId === customer.id
          && ['Completed', 'Delivered'].includes(job.status)
          && !job.billedInvoiceId
          && job.isBilled !== true
          && job.billingStatus !== 'BILLED'
          && completedDate
          && (customer.unbilledJobIds?.includes(job.id)
            || !customer.paidTillDate
            || completedDate >= String(customer.paidTillDate).slice(0, 10))
          && completedDate <= periodEnd;
      });
      const requestedIds = [...invoice.jobIds].sort();
      const eligibleIds = eligibleJobs.map(job => job.id).sort();
      if (!requestedIds.length || requestedIds.some(jobId => !eligibleIds.includes(jobId))) return state;
      const requestedIdSet = new Set(requestedIds);
      const selectedJobs = eligibleJobs.filter(job => requestedIdSet.has(job.id));
      const savedUnbilledJobIds = new Set((customer.unbilledJobIds || []).filter(jobId =>
        state.jobs.some(job => job.id === jobId && !job.billedInvoiceId
          && job.isBilled !== true && job.billingStatus !== 'BILLED')
      ));
      eligibleJobs.forEach(job => {
        if (requestedIdSet.has(job.id)) savedUnbilledJobIds.delete(job.id);
        else savedUnbilledJobIds.add(job.id);
      });
      if (!['GST', 'Non-GST'].includes(invoice.gstType)) return state;
      const hasGst = invoice.gstType === 'GST';
      const validNumber = hasGst
        ? /^PER-GST-\d{4}-\d{3,}$/.test(String(invoice.number))
        : /^PER-NGST-\d{4}-\d{3,}$/.test(String(invoice.number));
      if (!validNumber || (hasGst
        ? Number(invoice.taxRate) !== 18
        : invoice.taxRate !== null && invoice.taxRate !== undefined)) return state;
      const pricedJobs = preparePricedJobs(selectedJobs, action.priceUpdates);
      if (!pricedJobs) return state;
      const pricedJobsById = new Map(pricedJobs.map(job => [job.id, job]));
      const jobAmounts = new Map(pricedJobs.map(job => [job.id, getJobAmount(job)]));
      if ([...jobAmounts.values()].some(amount => !Number.isFinite(amount) || amount < 0)) return state;
      const jobSubtotal = roundMoney([...jobAmounts.values()].reduce((sum, amount) => sum + amount, 0));
      const jobLines = invoice.lines.filter(line => line.type !== 'carry-forward');
      const jobLinesById = new Map(jobLines.map(line => [line.jobId, line]));
      if (jobLinesById.size !== pricedJobs.length
        || pricedJobs.some(job => {
          const line = jobLinesById.get(job.id);
          const amount = jobAmounts.get(job.id);
          return !line || !Number.isFinite(Number(line.amount))
            || Math.abs(Number(line.amount) - amount) > 0.01
            || line.gstType !== invoice.gstType
            || (hasGst ? Number(line.taxRate) !== 18 : line.taxRate !== null && line.taxRate !== undefined)
            || !matchesPriceBreakdown(line, job);
        })) return state;

      const outstandingInvoices = state.invoices.filter(item =>
        item.periodic && item.customerId === customer.id && !item.carriedForwardTo
        && getInvoiceBalance(item) > 0
      );
      const carryForwardLines = invoice.lines.filter(line => line.type === 'carry-forward');
      const carryForwardById = new Map(carryForwardLines.map(line => [line.sourceInvoiceId, line]));
      if ((!selectedJobs.length && !outstandingInvoices.length)
        || invoice.lines.length !== selectedJobs.length + outstandingInvoices.length
        || carryForwardById.size !== outstandingInvoices.length
        || outstandingInvoices.some(item => {
          const line = carryForwardById.get(item.id);
          return !line || !Number.isFinite(Number(line.amount))
            || Math.abs(Number(line.amount) - getInvoiceBalance(item)) > 0.01;
        })) return state;
      const carryForwardTotal = roundMoney(outstandingInvoices.reduce((sum, item) => sum + getInvoiceBalance(item), 0));
      const expectedSubtotal = roundMoney(jobSubtotal + carryForwardTotal);
      if (!Number.isFinite(Number(invoice.subtotal))
        || Math.abs(Number(invoice.subtotal) - expectedSubtotal) > 0.01) return state;

      const expectedTaxableSubtotal = hasGst ? jobSubtotal : 0;
      const expectedNonTaxableSubtotal = roundMoney(jobSubtotal - expectedTaxableSubtotal + carryForwardTotal);
      const expectedTax = hasGst ? roundMoney(jobSubtotal * 0.18) : 0;
      const expectedBreakdown = hasGst ? (() => {
        const cgst = roundMoney(expectedTax / 2);
        return [{
          rate: 18,
          taxableAmount: jobSubtotal,
          cgst,
          sgst: roundMoney(expectedTax - cgst)
        }];
      })() : [];
      if (!Number.isFinite(Number(invoice.taxableSubtotal))
        || Math.abs(Number(invoice.taxableSubtotal) - expectedTaxableSubtotal) > 0.01
        || !Number.isFinite(Number(invoice.nonTaxableSubtotal))
        || Math.abs(Number(invoice.nonTaxableSubtotal) - expectedNonTaxableSubtotal) > 0.01
        || !Array.isArray(invoice.taxBreakdown) || invoice.taxBreakdown.length !== expectedBreakdown.length
        || expectedBreakdown.some(expected => {
          const item = invoice.taxBreakdown.find(line => Number(line.rate) === expected.rate);
          return !item || Math.abs(Number(item.taxableAmount) - expected.taxableAmount) > 0.01
            || Math.abs(Number(item.cgst) - expected.cgst) > 0.01
            || Math.abs(Number(item.sgst) - expected.sgst) > 0.01;
        })
        || !Number.isFinite(Number(invoice.cgst))
        || Math.abs(Number(invoice.cgst) - expectedBreakdown.reduce((sum, item) => sum + item.cgst, 0)) > 0.01
        || !Number.isFinite(Number(invoice.sgst))
        || Math.abs(Number(invoice.sgst) - expectedBreakdown.reduce((sum, item) => sum + item.sgst, 0)) > 0.01) return state;
      if (!Number.isFinite(Number(invoice.total))
        || Math.abs(Number(invoice.total) - roundMoney(expectedSubtotal + expectedTax)) > 0.01) return state;

      const transferredInvoices = new Map(outstandingInvoices.map(item => [
        item.id, getInvoiceBalance(item)
      ]));
      const updatedInvoices = state.invoices.map(item => {
        if (!transferredInvoices.has(item.id)) return item;
        return {
          ...item,
          carriedForwardTo: invoice.id,
          carriedForwardAmount: transferredInvoices.get(item.id)
        };
      });
      const transferEntries = outstandingInvoices.map(item => ({
        id: makeId('ledger'),
        partyId: customer.id,
        partyName: customer.name,
        date: timestamp,
        type: 'Periodic balance transfer',
        reference: item.number,
        debit: 0,
        credit: transferredInvoices.get(item.id),
        note: `Balance carried forward to ${invoice.number}`,
        invoiceId: item.id,
        carriedForwardTo: invoice.id
      }));
      const savedInvoice = {
        ...invoice,
        subtotal: expectedSubtotal,
        total: roundMoney(expectedSubtotal + expectedTax),
        paid: 0,
        payments: [],
        paymentStatus: 'Outstanding'
      };
      const ledger = {
        id: makeId('ledger'), partyId: customer.id, partyName: customer.name, date: timestamp,
        type: 'Periodic invoice', reference: invoice.number, debit: savedInvoice.total, credit: 0,
        note: 'Periodic bill generated', invoiceId: invoice.id
      };
      return {
        ...state,
        customers: state.customers.map(item => item.id === customer.id
          ? {
            ...item,
            carryForwardBalance: getInvoiceBalance(savedInvoice),
            unbilledJobIds: [...savedUnbilledJobIds]
          }
          : item),
        jobs: state.jobs.map(job => {
          const pricedJob = pricedJobsById.get(job.id);
          return pricedJob
            ? {
              ...job,
              basePrice: pricedJob.basePrice,
              addonPrices: pricedJob.addonPrices,
              billedInvoiceId: invoice.id,
              isBilled: true,
              billingStatus: 'BILLED'
            }
            : job;
        }),
        invoices: [savedInvoice, ...updatedInvoices],
        ledgerEntries: [ledger, ...transferEntries, ...state.ledgerEntries]
      };
    }
    case 'RECORD_PAYMENT': {
      if (state.role !== 'Super Admin') return state;
      const invoice = state.invoices.find(item => item.id === action.invoiceId);
      if (!invoice) return state;
      const amount = Number(action.amount);
      const openBalance = getInvoiceBalance(invoice);
      if (!Number.isFinite(amount) || amount <= 0 || amount > openBalance) return state;
      const paymentMethods = ['UPI', 'Cash', 'Bank Transfer', 'Card'];
      const payment = action.payment;
      if (payment && (!payment.id || !paymentMethods.includes(payment.method)
        || !payment.date || Number.isNaN(new Date(payment.date).getTime())
        || (invoice.periodic && String(payment.date).slice(0, 10) > new Date(timestamp).toISOString().slice(0, 10))
        || state.invoices.some(item => item.payments?.some(existing => existing.id === payment.id)))) return state;
      const paidBefore = Number(invoice.paid) || 0;
      const nextPaid = paidBefore + amount;
      const status = nextPaid >= invoice.total ? 'Paid' : nextPaid > 0 ? 'Partially Paid' : 'Outstanding';
      const customer = state.customers.find(item => item.id === invoice.customerId);
      const paymentDate = payment?.date || timestamp;
      const billingStatus = nextPaid >= invoice.total
        ? 'PAID'
        : invoice.dueDate && String(invoice.dueDate).slice(0, 10) < paymentDate.slice(0, 10)
          ? 'OVERDUE'
          : 'PARTIALLY_PAID';
      const paymentNote = payment
        ? `${payment.method} payment${payment.reference ? ` · ${payment.reference}` : ''}`
        : action.note || 'Payment received';
      const entry = { id: makeId('ledger'), partyId: invoice.customerId, partyName: customer?.name || invoice.customerName, date: paymentDate, type: 'Payment', reference: payment?.reference || invoice.number, debit: 0, credit: amount, note: paymentNote, invoiceId: invoice.id };
      const updatedInvoices = state.invoices.map(item => item.id === invoice.id ? {
        ...item,
        paid: nextPaid,
        paymentStatus: item.billingDate ? billingStatus : status,
        payments: [...(item.payments || []), payment
          ? { ...payment, amount, balanceAfter: roundMoney(invoice.total - nextPaid) }
          : { amount, date: timestamp, note: action.note || '' }]
      } : item);
      const periodicBalance = roundMoney(updatedInvoices
        .filter(item => item.periodic && item.customerId === invoice.customerId && !item.carriedForwardTo)
        .reduce((sum, item) => sum + getInvoiceBalance(item), 0));
      return {
        ...state,
        customers: invoice.periodic ? state.customers.map(item => {
          if (item.id !== invoice.customerId) return item;
          const paidDate = String(paymentDate).slice(0, 10);
          const previousDate = String(item.paidTillDate || '').slice(0, 10);
          return {
            ...item,
            paidTillDate: paidDate > previousDate ? paidDate : previousDate || paidDate,
            carryForwardBalance: periodicBalance
          };
        }) : state.customers,
        invoices: updatedInvoices,
        ledgerEntries: [entry, ...state.ledgerEntries]
      };
    }
    case 'ADD_LEDGER_ENTRY':
      if (state.role !== 'Super Admin') return state;
      return { ...state, ledgerEntries: [{ id: makeId('ledger'), ...action.entry, timestamp }, ...state.ledgerEntries] };
    case 'SET_WHATSAPP_MODE':
      if (state.role !== 'Super Admin') return state;
      return { ...state, settings: { ...state.settings, whatsappMode: action.mode } };
    case 'TOGGLE_USER':
      if (state.role !== 'Super Admin') return state;
      return { ...state, users: state.users.map(user => user.id === action.userId ? { ...user, active: !user.active } : user) };
    case 'RESET': {
      if (state.role !== 'Super Admin') return state;
      const defaults = initialData();
      const user = defaults.users.find(item => item.id === state.currentUserId && item.active);
      return { ...defaults, currentUserId: user?.id || '', role: user?.role || '', operatorId: user?.role === 'Printing Operator' ? user.id : '' };
    }
    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitialState);
  const [toast, setToastState] = useState('');
  const setToast = useCallback(message => {
    setToastState(message);
    window.setTimeout(() => setToastState(''), 3500);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('Unable to persist demo data to localStorage.', error);
      setToast('Could not save demo data in this browser.');
    }
  }, [state, setToast]);

  const value = useMemo(() => ({ state, dispatch, toast, setToast }), [state, toast, setToast]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

