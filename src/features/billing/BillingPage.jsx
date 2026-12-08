import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock3, FileText, Receipt, Search, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dateInput, formatDate, makeId } from '../../utils/format';
import {
  createJobPriceDraft, getDraftJobAmount, getDraftPriceBreakdown, getInvoiceBalance,
  getJobAmount, getJobCompletionDate, getJobPriceBreakdown, getNextInvoiceNumber,
  invoiceShareMessage, normalizeJobPriceUpdate, roundMoney
} from '../../utils/billing';
import { Badge, Button, DataTable, Field, Modal, PageHeader, Panel, StatCard, WhatsAppButton } from '../../components/UI';
import JobPriceEditor from '../../components/JobPriceEditor';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});
function paymentStatus(invoice) {
  const paid = Number(invoice.paid) || 0;
  if (paid >= Number(invoice.total)) return 'PAID';
  const dueDate = invoice.dueDate ? String(invoice.dueDate).slice(0, 10) : '';
  if (dueDate && dueDate < dateInput(new Date())) return 'OVERDUE';
  return paid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
}

export default function BillingPage() {
  const { state, dispatch, setToast } = useApp();
  const navigate = useNavigate();
  const [selectedGroupKey, setSelectedGroupKey] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentDate, setPaymentDate] = useState(dateInput(new Date()));
  const [paymentReference, setPaymentReference] = useState('');
  const creatingInvoice = useRef(false);
  const [pendingInvoice, setPendingInvoice] = useState(null);
  const [priceDrafts, setPriceDrafts] = useState({});

  const completedJobs = state.jobs.filter(job => ['Completed', 'Delivered'].includes(job.status));
  const unbilledJobs = completedJobs.filter(job => !job.billedInvoiceId && job.billingStatus !== 'BILLED');
  const groups = useMemo(() => {
    const map = new Map();
    unbilledJobs.forEach(job => {
      if (customerFilter && job.customerId !== customerFilter) return;
      const day = getJobCompletionDate(job, state.auditLog || []);
      if (!day) return;
      const key = `${job.customerId}|${day}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          customerId: job.customerId,
          customerName: job.customer,
          day,
          jobs: []
        });
      }
      map.get(key).jobs.push(job);
    });
    return [...map.values()].sort((a, b) => b.day.localeCompare(a.day)
      || a.customerName.localeCompare(b.customerName));
  }, [unbilledJobs, state.auditLog, customerFilter]);
  const selectedGroup = groups.find(group => group.key === selectedGroupKey);
  const customers = state.customers;
  const selectedCustomer = customers.find(customer => customer.id === selectedGroup?.customerId);
  const selectedJobs = selectedGroup?.jobs || [];
  const draftForJob = job => priceDrafts[job.id] || createJobPriceDraft(job);
  const amountForJob = job => getDraftJobAmount(draftForJob(job));
  const selectedPricesValid = selectedJobs.length > 0
    && selectedJobs.every(job => Number.isFinite(amountForJob(job)));
  const subtotal = selectedPricesValid
    ? roundMoney(selectedJobs.reduce((sum, job) => sum + amountForJob(job), 0))
    : 0;
  const taxableSubtotal = selectedPricesValid ? roundMoney(selectedJobs
    .filter(job => job.gstType === 'GST')
    .reduce((sum, job) => sum + amountForJob(job), 0)) : 0;
  const taxBreakdown = useMemo(() => {
    if (!selectedPricesValid) return [];
    const byRate = new Map();
    selectedJobs.filter(job => job.gstType === 'GST').forEach(job => {
      const rate = Number(job.taxRate);
      if (!Number.isFinite(rate) || rate < 0) return;
      byRate.set(rate, (byRate.get(rate) || 0) + amountForJob(job));
    });
    return [...byRate.entries()].map(([rate, taxableAmount]) => {
      const tax = roundMoney(taxableAmount * rate / 100);
      const cgst = roundMoney(tax / 2);
      return { rate, taxableAmount: roundMoney(taxableAmount), cgst, sgst: roundMoney(tax - cgst) };
    }).sort((a, b) => a.rate - b.rate);
  }, [selectedJobs, selectedPricesValid, priceDrafts]);
  const taxTotal = roundMoney(taxBreakdown.reduce((sum, item) => sum + item.cgst + item.sgst, 0));
  const hasGst = selectedJobs.some(job => job.gstType === 'GST');
  const mixedTypes = hasGst && selectedJobs.some(job => job.gstType !== 'GST');
  const invoices = state.invoices.filter(invoice => !invoice.periodic);
  const invoiceForDate = group => invoices.find(invoice => invoice.customerId === group.customerId
    && String(invoice.billingDate || '').slice(0, 10) === group.day);
  const selectedDateInvoice = selectedGroup ? invoiceForDate(selectedGroup) : null;
  const totalInvoiced = invoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0);
  const totalReceived = invoices.reduce((sum, invoice) => sum + Number(invoice.paid || 0), 0);
  const invoiceRows = invoices.filter(invoice => {
    const text = `${invoice.number} ${invoice.customerName}`.toLowerCase();
    const status = paymentStatus(invoice);
    return (!search || text.includes(search.trim().toLowerCase()))
      && (!statusFilter || status === statusFilter);
  });
  const undatedJobs = unbilledJobs.filter(job => !getJobCompletionDate(job, state.auditLog || []));
  const undatedForCustomer = customerFilter
    ? undatedJobs.filter(job => job.customerId === customerFilter)
    : undatedJobs;
  const groupPriceTotal = group => group.jobs.some(job => !Number.isFinite(amountForJob(job)))
    ? null
    : group.jobs.reduce((sum, job) => sum + amountForJob(job), 0);

  useEffect(() => {
    if (!pendingInvoice) return;
    const savedInvoice = state.invoices.find(invoice => invoice.id === pendingInvoice.id);
    if (!savedInvoice) {
      creatingInvoice.current = false;
      setPendingInvoice(null);
      setToast('Invoice could not be saved. Check the selected jobs and try again.');
      return;
    }
    creatingInvoice.current = false;
    setPendingInvoice(null);
    setSelectedGroupKey('');
    setToast(`Invoice ${savedInvoice.number} generated.`);
    navigate(`/billing/${savedInvoice.id}`);
  }, [pendingInvoice, state.invoices, navigate, setToast]);

  const createInvoice = () => {
    if (creatingInvoice.current) return;
    if (!selectedGroup || !selectedCustomer || !selectedJobs.length) {
      setToast('Select an unbilled completed-job group.');
      return;
    }
    if (invoiceForDate(selectedGroup)) {
      setToast(`An invoice already exists for ${selectedGroup.customerName} on this billing date.`);
      return;
    }
    if (!selectedJobs.every(job => ['Completed', 'Delivered'].includes(job.status)
      && !job.billedInvoiceId && job.billingStatus !== 'BILLED')) {
      setToast('The selected group is no longer eligible for billing.');
      return;
    }
    if (selectedJobs.some(job => !Number.isFinite(amountForJob(job)) || amountForJob(job) < 0)) {
      setToast('Enter a valid base price and price for each additional detail before generating the invoice.');
      return;
    }
    if (selectedJobs.some(job => !['GST', 'Non-GST'].includes(job.gstType))) {
      setToast('A selected job has no configured billing type; no invoice was generated.');
      return;
    }
    if (hasGst && selectedJobs.some(job => job.gstType === 'GST'
      && (!Number.isFinite(Number(job.taxRate)) || Number(job.taxRate) < 0))) {
      setToast('A GST job has no valid configured tax rate; no invoice was generated.');
      return;
    }
    if (subtotal <= 0) {
      setToast('The selected jobs have no billable value.');
      return;
    }
    const lines = selectedJobs.map(job => {
      const draft = draftForJob(job);
      const amount = roundMoney(getDraftJobAmount(draft));
      const qty = Number(job.qty);
      const dimensions = job.width && job.height ? ` · ${job.width} × ${job.height} ${job.unit || ''}` : '';
      const finishing = Array.isArray(job.details) && job.details.length ? ` · ${job.details.join(', ')}` : '';
      return {
        jobId: job.id,
        date: getJobCompletionDate(job, state.auditLog || []),
        product: `${job.product || job.material || 'Job'}${dimensions}${finishing}`,
        description: job.notes || '',
        priceBreakdown: getDraftPriceBreakdown(draft),
        qty: Number.isFinite(qty) && qty > 0 ? qty : null,
        rate: Number.isFinite(qty) && qty > 0 ? roundMoney(amount / qty) : null,
        amount,
        gstType: job.gstType,
        taxRate: job.gstType === 'GST' ? Number(job.taxRate) : null
      };
    });
    const gstType = hasGst ? (mixedTypes ? 'Mixed' : 'GST') : 'Non-GST';
    const invoice = {
      id: makeId('invoice'),
      number: getNextInvoiceNumber(state.invoices, hasGst),
      invoiceType: gstType,
      gstType,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerSnapshot: {
        name: selectedCustomer.name,
        address: selectedCustomer.address || '',
        phone: selectedCustomer.phone || '',
        gstin: selectedCustomer.gstin || ''
      },
      jobIds: selectedJobs.map(job => job.id),
      lines,
      date: new Date().toISOString(),
      billingDate: selectedGroup.day,
      subtotal,
      taxableSubtotal,
      taxBreakdown,
      cgst: roundMoney(taxBreakdown.reduce((sum, item) => sum + item.cgst, 0)),
      sgst: roundMoney(taxBreakdown.reduce((sum, item) => sum + item.sgst, 0)),
      total: roundMoney(subtotal + taxTotal),
      paid: 0,
      payments: [],
      paymentStatus: 'UNPAID'
    };
    creatingInvoice.current = true;
    dispatch({
      type: 'CREATE_INVOICE',
      invoice,
      priceUpdates: selectedJobs.map(job => ({
        jobId: job.id,
        ...normalizeJobPriceUpdate(draftForJob(job))
      }))
    });
    setPendingInvoice({ id: invoice.id, number: invoice.number });
  };

  const openPayment = invoice => {
    setPaymentInvoice(invoice);
    setPaymentAmount(String(getInvoiceBalance(invoice)));
    setPaymentMethod('UPI');
    setPaymentDate(dateInput(new Date()));
    setPaymentReference('');
  };

  const recordPayment = event => {
    event.preventDefault();
    const amount = roundMoney(Number(paymentAmount));
    const balance = getInvoiceBalance(paymentInvoice);
    if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
      setToast(`Enter a payment from ₹0.01 up to ${currency.format(balance)}.`);
      return;
    }
    if (!paymentDate || Number.isNaN(new Date(`${paymentDate}T12:00:00`).getTime())) {
      setToast('Choose a valid payment date.');
      return;
    }
    const payment = {
      id: makeId('payment'),
      amount,
      method: paymentMethod,
      date: new Date(`${paymentDate}T12:00:00`).toISOString(),
      reference: paymentReference.trim()
    };
    dispatch({ type: 'RECORD_PAYMENT', invoiceId: paymentInvoice.id, amount, payment });
    setPaymentInvoice(null);
    setToast('Payment recorded. A printable receipt is available in the invoice preview.');
    navigate(`/billing/${paymentInvoice.id}?receipt=${payment.id}`);
  };

  const columns = [
    { key: 'customerName', label: 'Customer' },
    { key: 'number', label: 'Invoice' },
    { key: 'billingDate', label: 'Billing date', render: invoice => formatDate(invoice.billingDate || invoice.date) },
    { key: 'total', label: 'Amount', render: invoice => currency.format(Number(invoice.total) || 0) },
    { key: 'paymentStatus', label: 'Payment', render: invoice => {
      const status = paymentStatus(invoice);
      return <Badge tone={status === 'PAID' ? 'green' : 'orange'}>{status.replaceAll('_', ' ')}</Badge>;
    } },
    { key: 'actions', label: 'Actions', render: invoice => <div className="button-row">
      <button className="row-action" onClick={() => navigate(`/billing/${invoice.id}`)}>Preview / history</button>
      {paymentStatus(invoice) !== 'PAID'
        && <button className="row-action" onClick={() => openPayment(invoice)}>Record payment</button>}
      <WhatsAppButton
        customer={invoice.customerSnapshot || state.customers.find(customer => customer.id === invoice.customerId)}
        initialMessage={invoiceShareMessage(invoice)}
        label="Send via WhatsApp"
        setToast={setToast}
      />
    </div> }
  ];

  return <>
    <PageHeader title="Billing" description="Completed jobs, consolidated by customer and completion date."/>
    <div className="metric-grid billing-metrics">
      <StatCard label="Total invoices" value={invoices.length} icon={FileText} tone="blue"/>
      <StatCard label="Total invoiced" value={currency.format(totalInvoiced)} icon={Receipt} tone="purple"/>
      <StatCard label="Total received" value={currency.format(totalReceived)} icon={Wallet} tone="green"/>
      <StatCard label="Pending balance" value={currency.format(Math.max(0, totalInvoiced - totalReceived))} icon={Clock3} tone="orange"/>
      <StatCard label="Unbilled completed jobs" value={unbilledJobs.length} icon={Receipt} tone="blue"/>
    </div>

    <Panel title="Completed jobs ready for billing" description="Select a customer to review unbilled jobs grouped by completion date.">
      <Field label="Customer"><select value={customerFilter} onChange={event => {
        setCustomerFilter(event.target.value);
        setSelectedGroupKey('');
      }}><option value="">All customers</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
      {undatedForCustomer.length > 0 && <p className="billing-notice" role="status">{undatedForCustomer.length} completed job(s) have no recorded completion date and are excluded until one is available.</p>}
      {undatedForCustomer.length > 0 && <div className="billing-undated">
        <h3>Completed jobs without a recorded completion date</h3>
        <div className="table-wrap"><table><thead><tr><th>Customer</th><th>Job ID</th><th>Work description</th><th>Completion date</th><th>Existing price</th></tr></thead><tbody>
          {undatedForCustomer.map(job => <tr key={job.id}>
            <td>{job.customer}</td><td>{job.id}</td><td>{job.product || job.material}</td>
            <td>Not recorded</td><td><PriceBreakdown job={job}/></td>
          </tr>)}
        </tbody></table></div>
      </div>}
      {groups.length ? <div className="invoice-groups">{groups.map(group => {
        const selected = group.key === selectedGroupKey;
        const gstTypes = [...new Set(group.jobs.map(job => job.gstType))];
        const existingInvoice = invoiceForDate(group);
        return <label className={`invoice-group ${selected ? 'selected' : ''}`} key={group.key}>
          <input type="radio" name="billing-group" checked={selected} onChange={() => setSelectedGroupKey(group.key)}/>
          <span className="invoice-group-main">
            <strong>{group.customerName} · {formatDate(group.day)}</strong>
            <small>{group.jobs.length} job{group.jobs.length === 1 ? '' : 's'} · {groupPriceTotal(group) == null ? 'Price unavailable' : currency.format(groupPriceTotal(group))} · {gstTypes.join(' / ')}{existingInvoice ? ` · Already invoiced (${existingInvoice.number})` : ''}</small>
          </span>
          <details onClick={event => event.stopPropagation()}>
            <summary>Review jobs</summary>
            {group.jobs.map(job => <span className="billing-group-job" key={job.id}>
              <small>{job.id} · {job.product || job.material}</small>
              <PriceBreakdown job={job}/>
            </span>)}
          </details>
        </label>;
      })}</div> : <p className="empty-inline">There are no unbilled completed jobs with a recorded completion date for this customer.</p>}
      {selectedGroup && <div className="billing-review">
        <h3>Invoice review · {selectedGroup.customerName} · {formatDate(selectedGroup.day)}</h3>
        {selectedDateInvoice && <p className="billing-notice" role="status">Invoice {selectedDateInvoice.number} already exists for this customer and billing date. A second invoice cannot be generated.</p>}
        <div className="table-wrap"><table><thead><tr><th>Job ID</th><th>Work description</th><th>Qty</th><th>Completion date</th><th>Itemized price</th></tr></thead><tbody>
          {selectedJobs.map(job => <tr key={job.id}>
            <td>{job.id}</td>
            <td>{job.product || job.material}{job.notes ? ` · ${job.notes}` : ''}</td>
            <td>{job.qty ?? '—'}</td>
            <td>{formatDate(selectedGroup.day)}</td>
            <td><JobPriceEditor
              job={job}
              draft={draftForJob(job)}
              onChange={draft => setPriceDrafts(previous => ({ ...previous, [job.id]: draft }))}
            /></td>
          </tr>)}
        </tbody></table></div>
        {!selectedPricesValid && <p className="billing-notice" role="status">Enter the base product price and a valid price for every additional detail before generating this invoice.</p>}
        <div className="invoice-summary">
          <span>Subtotal <strong>{currency.format(subtotal)}</strong></span>
          {taxBreakdown.map(item => <React.Fragment key={item.rate}>
            <span>CGST ({item.rate / 2}%) <strong>{currency.format(item.cgst)}</strong></span>
            <span>SGST ({item.rate / 2}%) <strong>{currency.format(item.sgst)}</strong></span>
          </React.Fragment>)}
          <span className="grand-total">Grand total <strong>{currency.format(subtotal + taxTotal)}</strong></span>
        </div>
        <div className="form-footer"><Button variant="primary" onClick={createInvoice} disabled={creatingInvoice.current || Boolean(selectedDateInvoice) || !selectedPricesValid}><Receipt size={15}/> Generate invoice</Button></div>
      </div>}
    </Panel>

    <Panel title="Invoices" description={`${invoices.length} saved invoice(s).`}>
      <div className="billing-filters">
        <Field label="Search invoices"><span className="search-box"><Search size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Customer or invoice number"/></span></Field>
        <Field label="Payment status"><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="">All statuses</option><option value="UNPAID">Unpaid</option><option value="PARTIALLY_PAID">Partially paid</option><option value="PAID">Paid</option><option value="OVERDUE">Overdue</option>
        </select></Field>
      </div>
      <DataTable columns={columns} rows={invoiceRows}/>
    </Panel>

    {paymentInvoice && <Modal title={`Record payment · ${paymentInvoice.number}`} description={`Outstanding balance: ${currency.format(getInvoiceBalance(paymentInvoice))}`} onClose={() => setPaymentInvoice(null)}>
      <form className="form-stack" onSubmit={recordPayment}>
        <Field label="Payment amount (₹)" type="number" min="0.01" max={getInvoiceBalance(paymentInvoice)} step="0.01" required value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)}/>
        <Field label="Payment method"><select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option></select></Field>
        <Field label="Payment date" type="date" required value={paymentDate} onChange={event => setPaymentDate(event.target.value)}/>
        <Field label="Transaction / reference number (optional)" value={paymentReference} onChange={event => setPaymentReference(event.target.value)}/>
        <div className="modal-actions"><Button type="button" onClick={() => setPaymentInvoice(null)}>Cancel</Button><Button type="submit" variant="primary">Record payment</Button></div>
      </form>
    </Modal>}
  </>;
}

function PriceBreakdown({ job }) {
  const breakdown = getJobPriceBreakdown(job);
  if (!breakdown) return <span className="billing-price-unavailable">Price unavailable</span>;
  return <span className="billing-price-breakdown">
    {breakdown.map((line, index) => <small key={`${line.label}-${index}`}>{line.label}: {currency.format(line.amount)}</small>)}
    <strong>Total: {currency.format(getJobAmount(job))}</strong>
  </span>;
}
