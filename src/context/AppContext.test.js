import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { initialData } from '../data/mockData.js';
import {
  getInvoiceBalance, getJobAmount, getJobPeriodicDate, getNextInvoiceNumber,
  getNextPeriodicInvoiceNumber
} from '../utils/billing.js';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const { reducer } = await vite.ssrLoadModule('/src/context/AppContext.jsx');
await vite.close();

function testState() {
  const state = initialData();
  state.role = 'Super Admin';
  state.currentUserId = 'u1';
  state.jobs = [{
    id: 'QDS-2026-9001',
    customerId: 'c2',
    customer: 'Sri Lakshmi Stores',
    product: 'Sunboard',
    status: 'Completed',
    completedAt: '2026-03-10T10:00:00.000Z',
    basePrice: 100,
    addonPrices: [{ name: 'Cutting', amount: 25 }],
    gstType: 'Non-GST',
    taxRate: 18,
    qty: 1
  }];
  state.customers = state.customers.map(customer => customer.id === 'c2'
    ? { ...customer, isPeriodic: true, periodic: true, paidTillDate: '2026-03-01' }
    : customer);
  state.invoices = [];
  state.ledgerEntries = [];
  state.auditLog = [];
  return state;
}

function periodicInvoice({ id, number, job, carry = [], periodEnd }) {
  const lines = [
    ...(job ? [{
      jobId: job.id,
      date: getJobPeriodicDate(job),
      product: job.product,
      amount: getJobAmount(job),
      priceBreakdown: [
        { label: 'Base product price', amount: job.basePrice },
        ...job.addonPrices.map(line => ({ label: line.name, amount: line.amount }))
      ],
      gstType: 'Non-GST',
      taxRate: null
    }] : []),
    ...carry.map(invoice => ({
      type: 'carry-forward',
      sourceInvoiceId: invoice.id,
      product: `Balance carried forward · ${invoice.number}`,
      amount: getInvoiceBalance(invoice)
    }))
  ];
  const amount = lines.reduce((sum, line) => sum + line.amount, 0);
  return {
    id,
    number,
    periodic: true,
    customerId: 'c2',
    customerName: 'Sri Lakshmi Stores',
    jobIds: job ? [job.id] : [],
    lines,
    periodStart: '2026-03-01',
    periodEnd,
    gstType: 'Non-GST',
    taxRate: null,
    subtotal: amount,
    taxableSubtotal: 0,
    nonTaxableSubtotal: amount,
    taxBreakdown: [],
    cgst: 0,
    sgst: 0,
    total: amount,
    paid: 0,
    payments: [],
    paymentStatus: 'Outstanding'
  };
}

test('job totals include base price and all additional-detail prices', () => {
  assert.equal(getJobAmount({ basePrice: 100, addonPrices: [{ amount: 25 }, { amount: 10 }] }), 135);
});

test('GST and non-GST invoice numbers use independent yearly sequences', () => {
  const invoices = [{ number: 'GST-2026-004' }, { number: 'NGST-2026-002' }];
  assert.equal(getNextInvoiceNumber(invoices, true, new Date(2026, 5, 1)), 'GST-2026-005');
  assert.equal(getNextInvoiceNumber(invoices, false, new Date(2026, 5, 1)), 'NGST-2026-003');
});

test('periodic GST and non-GST statement numbers use separate yearly sequences', () => {
  const invoices = [
    { number: 'PER-GST-2026-004' },
    { number: 'PER-NGST-2026-002' },
    { number: 'GST-2026-009' }
  ];
  assert.equal(getNextPeriodicInvoiceNumber(invoices, true, new Date(2026, 5, 1)), 'PER-GST-2026-005');
  assert.equal(getNextPeriodicInvoiceNumber(invoices, false, new Date(2026, 5, 1)), 'PER-NGST-2026-003');
});

test('demo reset restores periodic customers, opening balances, and sample jobs', () => {
  const state = initialData();
  const regularNames = state.customers.filter(customer => customer.isPeriodic).map(customer => customer.name);
  for (const name of ['Sri Lakshmi Stores', 'Sunrise Advertising', 'V.V. Associates', 'Apollo Hospitals', 'L&T Constructions']) {
    assert.ok(regularNames.includes(name));
  }
  const sriLakshmi = state.customers.find(customer => customer.name === 'Sri Lakshmi Stores');
  assert.equal(sriLakshmi.paidTillDate, '2026-12-04');
  assert.equal(sriLakshmi.carryForwardBalance, 3500);
  const sampleTotals = new Map([
    ['J2612-A101', 1800],
    ['J2612-A105', 16500],
    ['J2612-A110', 3600],
    ['J2612-A111', 6200]
  ]);
  for (const [jobId, total] of sampleTotals) {
    const job = state.jobs.find(item => item.id === jobId);
    assert.ok(job);
    assert.equal(job.isBilled, false);
    assert.equal(getJobAmount(job), total);
  }
  const unpricedAdminJob = state.jobs.find(job => job.id === 'J2612-B202');
  assert.equal(unpricedAdminJob.basePrice, null);
  assert.equal(unpricedAdminJob.isBilled, false);
  assert.equal(getInvoiceBalance(state.invoices.find(invoice => invoice.customerId === 'c2')), 3500);

  const reset = reducer({ ...state, role: 'Super Admin', currentUserId: 'u1' }, { type: 'RESET' });
  assert.ok(reset.jobs.some(job => job.id === 'J2612-A101'));
  assert.equal(reset.customers.find(customer => customer.id === 'c2').carryForwardBalance, 3500);
  assert.ok(reset.invoices.some(invoice => invoice.id === 'periodic-opening-c2'));
});

test('periodic billing marks jobs billed, records payments, and carries the unpaid balance once', () => {
  let state = testState();
  const firstJob = state.jobs[0];
  const beforePaidThrough = { ...firstJob, id: 'QDS-2026-8999', completedAt: '2026-02-20T10:00:00.000Z' };
  const afterStatementDate = { ...firstJob, id: 'QDS-2026-9003', completedAt: '2026-04-10T10:00:00.000Z' };
  state.jobs = [...state.jobs, beforePaidThrough, afterStatementDate];
  const firstInvoice = periodicInvoice({
    id: 'periodic-1',
    number: 'PER-NGST-2026-001',
    job: firstJob,
    periodEnd: '2026-03-15'
  });
  state = reducer(state, {
    type: 'CREATE_PERIODIC_BILL',
    invoice: firstInvoice,
    priceUpdates: [{ jobId: firstJob.id, basePrice: 100, addonPrices: [{ name: 'Cutting', amount: 25 }] }],
    timestamp: '2026-03-15T12:00:00.000Z'
  });

  assert.equal(state.jobs[0].billingStatus, 'BILLED');
  assert.equal(state.jobs[0].billedInvoiceId, firstInvoice.id);
  assert.equal(state.jobs.find(job => job.id === beforePaidThrough.id).billingStatus, undefined);
  assert.equal(state.jobs.find(job => job.id === afterStatementDate.id).billingStatus, undefined);
  assert.equal(state.ledgerEntries[0].debit, firstInvoice.total);
  assert.equal(reducer(state, {
    type: 'CREATE_PERIODIC_BILL',
    invoice: firstInvoice,
    timestamp: '2026-03-15T12:00:00.000Z'
  }), state);

  state = reducer(state, {
    type: 'RECORD_PAYMENT',
    invoiceId: firstInvoice.id,
    amount: 50,
    payment: {
      id: 'payment-1',
      amount: 50,
      method: 'Cash',
      date: '2026-03-16T12:00:00.000Z',
      reference: ''
    },
    timestamp: '2026-03-16T12:00:00.000Z'
  });
  assert.equal(state.customers.find(customer => customer.id === 'c2').paidTillDate, '2026-03-16');
  assert.equal(state.invoices[0].paymentStatus, 'Partially Paid');
  assert.equal(state.ledgerEntries[0].credit, 50);

  const secondJob = {
    ...firstJob,
    id: 'QDS-2026-9002',
    completedAt: '2026-03-20T10:00:00.000Z',
    basePrice: 50,
    addonPrices: []
  };
  state = { ...state, jobs: [...state.jobs, secondJob] };
  const secondInvoice = periodicInvoice({
    id: 'periodic-2',
    number: 'PER-NGST-2026-002',
    job: secondJob,
    carry: [state.invoices[0]],
    periodEnd: '2026-03-25'
  });
  state = reducer(state, {
    type: 'CREATE_PERIODIC_BILL',
    invoice: secondInvoice,
    priceUpdates: [{ jobId: secondJob.id, basePrice: 50, addonPrices: [] }],
    timestamp: '2026-03-25T12:00:00.000Z'
  });

  const carriedInvoice = state.invoices.find(invoice => invoice.id === firstInvoice.id);
  assert.equal(carriedInvoice.carriedForwardTo, secondInvoice.id);
  assert.equal(getInvoiceBalance(carriedInvoice), 0);
  assert.equal(carriedInvoice.carriedForwardAmount, 75);
  assert.equal(getInvoiceBalance(state.invoices.find(invoice => invoice.id === secondInvoice.id)), 125);
  assert.equal(state.jobs.find(job => job.id === secondJob.id).billingStatus, 'BILLED');
  assert.equal(state.ledgerEntries.filter(entry => entry.type === 'Periodic balance transfer')[0].credit, 75);
});

test('periodic billing includes jobs on paid-through date and taxes only current jobs at 18%', () => {
  const state = testState();
  const customer = state.customers.find(item => item.id === 'c2');
  customer.paidTillDate = '2026-03-10';
  const completedJob = state.jobs[0];
  const deliveredJob = {
    ...completedJob,
    id: 'QDS-2026-9002',
    status: 'Delivered',
    completedAt: undefined,
    createdAt: '2026-03-10T09:00:00.000Z',
    basePrice: 50,
    addonPrices: []
  };
  state.jobs.push(deliveredJob);
  const previousInvoice = {
    id: 'previous-periodic',
    number: 'PER-NGST-2026-001',
    periodic: true,
    customerId: customer.id,
    customerName: customer.name,
    total: 50,
    paid: 10,
    carriedForwardAmount: 0
  };
  state.invoices = [previousInvoice];
  const jobLines = [
    { job: completedJob, amount: 125, breakdown: [{ label: 'Base product price', amount: 100 }, { label: 'Cutting', amount: 25 }] },
    { job: deliveredJob, amount: 50, breakdown: [{ label: 'Base product price', amount: 50 }] }
  ].map(({ job, amount, breakdown }) => ({
    jobId: job.id,
    date: getJobPeriodicDate(job, state.auditLog),
    product: job.product,
    amount,
    priceBreakdown: breakdown,
    gstType: 'GST',
    taxRate: 18
  }));
  const invoice = {
    id: 'periodic-gst-same-day',
    number: 'PER-GST-2026-001',
    periodic: true,
    customerId: customer.id,
    customerName: customer.name,
    jobIds: [completedJob.id, deliveredJob.id],
    lines: [
      ...jobLines,
      {
        type: 'carry-forward',
        sourceInvoiceId: previousInvoice.id,
        amount: 40
      }
    ],
    periodStart: '2026-03-10',
    periodEnd: '2026-03-10',
    gstType: 'GST',
    taxRate: 18,
    subtotal: 215,
    taxableSubtotal: 175,
    nonTaxableSubtotal: 40,
    taxBreakdown: [{ rate: 18, taxableAmount: 175, cgst: 15.75, sgst: 15.75 }],
    cgst: 15.75,
    sgst: 15.75,
    total: 246.5,
    paid: 0,
    payments: []
  };
  const saved = reducer(state, {
    type: 'CREATE_PERIODIC_BILL',
    invoice,
    priceUpdates: [
      { jobId: completedJob.id, basePrice: 100, addonPrices: [{ name: 'Cutting', amount: 25 }] },
      { jobId: deliveredJob.id, basePrice: 50, addonPrices: [] }
    ],
    timestamp: '2026-03-10T12:00:00.000Z'
  });
  assert.equal(saved.invoices[0].number, 'PER-GST-2026-001');
  assert.equal(saved.invoices[0].total, 246.5);
  assert.equal(saved.invoices[0].taxableSubtotal, 175);
  assert.equal(saved.invoices[1].carriedForwardTo, invoice.id);
  assert.equal(saved.jobs.every(job => job.billingStatus === 'BILLED'), true);
});

test('periodic statements can include selected jobs and leave unchecked jobs unbilled', () => {
  const state = testState();
  const selectedJob = state.jobs[0];
  const uncheckedJob = {
    ...selectedJob,
    id: 'QDS-2026-9002',
    completedAt: '2026-03-11T10:00:00.000Z',
    basePrice: 75,
    addonPrices: []
  };
  state.jobs.push(uncheckedJob);
  const invoice = periodicInvoice({
    id: 'periodic-selected-only',
    number: 'PER-NGST-2026-001',
    job: selectedJob,
    periodEnd: '2026-03-15'
  });
  const saved = reducer(state, {
    type: 'CREATE_PERIODIC_BILL',
    invoice,
    priceUpdates: [{ jobId: selectedJob.id, basePrice: 100, addonPrices: [{ name: 'Cutting', amount: 25 }] }],
    timestamp: '2026-03-15T12:00:00.000Z'
  });
  assert.equal(saved.jobs.find(job => job.id === selectedJob.id).isBilled, true);
  assert.equal(saved.jobs.find(job => job.id === uncheckedJob.id).isBilled, undefined);
  assert.equal(saved.jobs.find(job => job.id === uncheckedJob.id).billingStatus, undefined);
  assert.deepEqual(saved.customers.find(customer => customer.id === 'c2').unbilledJobIds, [uncheckedJob.id]);

  const paid = reducer(saved, {
    type: 'RECORD_PAYMENT',
    invoiceId: invoice.id,
    amount: 125,
    payment: {
      id: 'payment-selected-jobs',
      amount: 125,
      method: 'Cash',
      date: '2026-03-16T12:00:00.000Z',
      reference: ''
    },
    timestamp: '2026-03-16T12:00:00.000Z'
  });
  assert.equal(paid.customers.find(customer => customer.id === 'c2').paidTillDate, '2026-03-16');
  const pendingInvoice = periodicInvoice({
    id: 'periodic-unchecked-job',
    number: 'PER-NGST-2026-002',
    job: uncheckedJob,
    periodEnd: '2026-03-20'
  });
  const billedPendingJob = reducer(paid, {
    type: 'CREATE_PERIODIC_BILL',
    invoice: pendingInvoice,
    priceUpdates: [{ jobId: uncheckedJob.id, basePrice: 75, addonPrices: [] }],
    timestamp: '2026-03-20T12:00:00.000Z'
  });
  assert.equal(billedPendingJob.jobs.find(job => job.id === uncheckedJob.id).isBilled, true);
});

test('regular billing marks all completed jobs for the customer and completion day as billed', () => {
  const state = testState();
  const job = state.jobs[0];
  job.customerId = 'c1';
  job.basePrice = null;
  job.addonPrices = [];
  const secondJob = {
    ...job,
    id: 'QDS-2026-9002',
    basePrice: 50,
    addonPrices: []
  };
  state.jobs.push(secondJob);
  const invoice = {
    id: 'invoice-regular-1',
    number: 'NGST-2026-001',
    customerId: 'c1',
    customerName: 'Meesho',
    jobIds: [job.id, secondJob.id],
    lines: [
      {
        jobId: job.id,
        amount: 125,
        priceBreakdown: [
          { label: 'Base product price', amount: 100 },
          { label: 'Cutting', amount: 25 }
        ]
      },
      {
        jobId: secondJob.id,
        amount: 50,
        priceBreakdown: [{ label: 'Base product price', amount: 50 }]
      }
    ],
    billingDate: '2026-03-10',
    subtotal: 175,
    taxableSubtotal: 0,
    taxBreakdown: [],
    cgst: 0,
    sgst: 0,
    total: 175,
    paid: 0
  };
  const saved = reducer(state, {
    type: 'CREATE_INVOICE',
    invoice,
    priceUpdates: [
      { jobId: job.id, basePrice: 100, addonPrices: [{ name: 'Cutting', amount: 25 }] },
      { jobId: secondJob.id, basePrice: 50, addonPrices: [] }
    ],
    timestamp: '2026-03-15T12:00:00.000Z'
  });
  assert.equal(saved.jobs[0].billingStatus, 'BILLED');
  assert.equal(saved.jobs[0].billedInvoiceId, invoice.id);
  assert.equal(saved.jobs[0].basePrice, 100);
  assert.deepEqual(saved.jobs[0].addonPrices, [{ name: 'Cutting', amount: 25 }]);
  assert.equal(saved.jobs[1].billingStatus, 'BILLED');
  assert.equal(saved.ledgerEntries[0].debit, 175);
  assert.equal(reducer(saved, {
    type: 'CREATE_INVOICE',
    invoice: { ...invoice, id: 'invoice-regular-duplicate', number: 'NGST-2026-002' },
    timestamp: '2026-03-15T12:00:00.000Z'
  }), saved);
});

test('periodic billing locks owner-entered prices onto an unpriced job atomically', () => {
  const state = testState();
  const job = state.jobs[0];
  job.basePrice = null;
  job.addonPrices = [];
  const pricedJob = { ...job, basePrice: 140, addonPrices: [{ name: 'Lamination', amount: 35 }] };
  const invoice = periodicInvoice({
    id: 'periodic-priced',
    number: 'PER-NGST-2026-001',
    job: pricedJob,
    periodEnd: '2026-03-15'
  });
  const saved = reducer(state, {
    type: 'CREATE_PERIODIC_BILL',
    invoice,
    priceUpdates: [{
      jobId: job.id,
      basePrice: pricedJob.basePrice,
      addonPrices: pricedJob.addonPrices
    }],
    timestamp: '2026-03-15T12:00:00.000Z'
  });
  assert.equal(saved.jobs[0].basePrice, 140);
  assert.deepEqual(saved.jobs[0].addonPrices, [{ name: 'Lamination', amount: 35 }]);
  assert.equal(saved.jobs[0].billingStatus, 'BILLED');
  assert.equal(saved.invoices[0].total, 175);
});

test('Admin-created jobs discard all supplied price fields', () => {
  const state = testState();
  state.role = 'Admin';
  state.currentUserId = 'u2';
  const saved = reducer(state, {
    type: 'CREATE_JOB',
    job: {
      customerId: 'c2',
      customer: 'Sri Lakshmi Stores',
      operatorId: 'u3',
      printer: 'HP Latex',
      basePrice: 900,
      totalPrice: 1200,
      addonPrices: [{ name: 'Lamination', amount: 300 }]
    },
    timestamp: '2026-03-15T12:00:00.000Z'
  });
  assert.equal(saved.jobs[0].basePrice, null);
  assert.deepEqual(saved.jobs[0].addonPrices, []);
  assert.equal(saved.jobs[0].totalPrice, null);
});

test('non-owner roles cannot create billing records', () => {
  const state = testState();
  const job = state.jobs[0];
  const invoice = periodicInvoice({
    id: 'periodic-denied',
    number: 'PER-NGST-2026-001',
    job,
    periodEnd: '2026-03-15'
  });
  const adminState = { ...state, role: 'Admin' };
  const denied = reducer(adminState, {
    type: 'CREATE_PERIODIC_BILL',
    invoice,
    timestamp: '2026-03-15T12:00:00.000Z'
  });
  assert.equal(denied, adminState);
  const regularDenied = reducer(adminState, {
    type: 'CREATE_INVOICE',
    invoice: {
      id: 'regular-denied',
      number: 'NGST-2026-001',
      customerId: 'c2',
      billingDate: '2026-03-10',
      jobIds: [state.jobs[0].id],
      lines: [],
      subtotal: 125,
      taxableSubtotal: 0,
      taxBreakdown: [],
      cgst: 0,
      sgst: 0,
      total: 125
    },
    timestamp: '2026-03-15T12:00:00.000Z'
  });
  assert.equal(regularDenied, adminState);
});
