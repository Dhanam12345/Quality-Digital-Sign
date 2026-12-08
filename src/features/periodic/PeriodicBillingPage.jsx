import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { dateInput, formatDate, makeId } from '../../utils/format';
import {
  createJobPriceDraft, getDraftJobAmount, getDraftPriceBreakdown, getInvoiceBalance,
  getJobPeriodicDate, getNextPeriodicInvoiceNumber, invoiceShareMessage, isPeriodicCustomer,
  normalizeJobPriceUpdate, roundMoney
} from '../../utils/billing';
import { Badge, Button, DataTable, Field, Modal, PageHeader, Panel, WhatsAppButton } from '../../components/UI';
import JobPriceEditor from '../../components/JobPriceEditor';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

export default function PeriodicBillingPage() {
  const { state, dispatch, setToast } = useApp();
  const navigate = useNavigate();
  const periodicCustomers = state.customers.filter(isPeriodicCustomer);
  const [customerId, setCustomerId] = useState(periodicCustomers[0]?.id || '');
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentDate, setPaymentDate] = useState(dateInput(new Date()));
  const [paymentReference, setPaymentReference] = useState('');
  const [pendingInvoice, setPendingInvoice] = useState(null);
  const [priceDrafts, setPriceDrafts] = useState({});
  const [selectedJobIds, setSelectedJobIds] = useState([]);
  const [statementTaxType, setStatementTaxType] = useState('Non-GST');
  const customer = periodicCustomers.find(item => item.id === customerId);
  const today = dateInput(new Date());

  useEffect(() => {
    if (!periodicCustomers.some(item => item.id === customerId)) {
      setCustomerId(periodicCustomers[0]?.id || '');
    }
  }, [periodicCustomers, customerId]);

  useEffect(() => {
    if (!pendingInvoice) return;
    const savedInvoice = state.invoices.find(invoice => invoice.id === pendingInvoice.id);
    setPendingInvoice(null);
    if (!savedInvoice) {
      setToast('Periodic statement could not be saved. Check the selected customer and jobs, then try again.');
      return;
    }
    setToast(`Statement ${savedInvoice.number} generated.`);
    navigate(`/billing/${savedInvoice.id}`);
  }, [pendingInvoice, state.invoices, navigate, setToast]);

  const eligible = useMemo(() => state.jobs.filter(job => {
    const completedDate = getJobPeriodicDate(job, state.auditLog || []);
    return customer?.id === job.customerId
      && ['Completed', 'Delivered'].includes(job.status)
      && !job.billedInvoiceId
      && job.isBilled !== true
      && job.billingStatus !== 'BILLED'
      && completedDate
      && (customer.unbilledJobIds?.includes(job.id)
        || !customer.paidTillDate
        || completedDate >= String(customer.paidTillDate).slice(0, 10))
      && completedDate <= today;
  }).sort((a, b) => getJobPeriodicDate(a, state.auditLog || [])
    .localeCompare(getJobPeriodicDate(b, state.auditLog || []))), [
    state.jobs, state.auditLog, customer, today
  ]);
  useEffect(() => {
    setSelectedJobIds(eligible.map(job => job.id));
  }, [customerId, eligible]);
  const selectedIds = new Set(selectedJobIds);
  const selectedJobs = eligible.filter(job => selectedIds.has(job.id));
  const allJobsSelected = eligible.length > 0 && selectedJobs.length === eligible.length;
  const toggleJob = (jobId, checked) => setSelectedJobIds(previous => checked
    ? [...new Set([...previous, jobId])]
    : previous.filter(id => id !== jobId));
  const undatedJobs = state.jobs.filter(job => customer?.id === job.customerId
    && ['Completed', 'Delivered'].includes(job.status)
    && !job.billedInvoiceId
    && job.isBilled !== true
    && job.billingStatus !== 'BILLED'
    && !getJobPeriodicDate(job, state.auditLog || []));
  const draftForJob = job => priceDrafts[job.id] || createJobPriceDraft(job);
  const amountForJob = job => getDraftJobAmount(draftForJob(job));
  const amountsValid = selectedJobs.every(job => Number.isFinite(amountForJob(job)));
  const jobSubtotal = amountsValid
    ? roundMoney(selectedJobs.reduce((sum, job) => sum + amountForJob(job), 0))
    : null;
  const invoices = state.invoices.filter(invoice => invoice.periodic);
  const carryForwardInvoices = invoices.filter(invoice => invoice.customerId === customerId
    && !invoice.carriedForwardTo && getInvoiceBalance(invoice) > 0);
  const carryForwardTotal = roundMoney(carryForwardInvoices.reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0));
  const subtotal = jobSubtotal == null ? null : roundMoney(jobSubtotal + carryForwardTotal);
  const taxableSubtotal = amountsValid && statementTaxType === 'GST' ? jobSubtotal : 0;
  const taxBreakdown = useMemo(() => {
    if (!amountsValid || statementTaxType !== 'GST') return [];
    const tax = roundMoney((jobSubtotal || 0) * 0.18);
    const cgst = roundMoney(tax / 2);
    return [{ rate: 18, taxableAmount: jobSubtotal || 0, cgst, sgst: roundMoney(tax - cgst) }];
  }, [amountsValid, statementTaxType, jobSubtotal]);
  const taxTotal = roundMoney(taxBreakdown.reduce((sum, line) => sum + line.cgst + line.sgst, 0));
  const total = subtotal == null ? null : roundMoney(subtotal + taxTotal);
  const currentPeriodTotal = jobSubtotal == null ? null : roundMoney(jobSubtotal + taxTotal);
  const hasGst = statementTaxType === 'GST';
  const customerOpenInvoices = invoices.filter(invoice => invoice.customerId === customerId
    && !invoice.carriedForwardTo && getInvoiceBalance(invoice) > 0);
  const openPayment = invoice => {
    setPaymentInvoice(invoice);
    setPaymentAmount(String(getInvoiceBalance(invoice)));
    setPaymentMethod('UPI');
    setPaymentDate(dateInput(new Date()));
    setPaymentReference('');
  };
  const statusFor = invoice => {
    if (Number(invoice.paid) >= Number(invoice.total)) return 'Paid';
    return Number(invoice.paid) > 0 ? 'Partially Paid' : 'Outstanding';
  };
  const columns = [
    { key: 'number', label: 'Statement ID', render: invoice => <button className="row-action" onClick={() => navigate(`/billing/${invoice.id}`)}>{invoice.number}</button> },
    { key: 'customerName', label: 'Customer' },
    { key: 'period', label: 'Period', render: invoice => `${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}` },
    { key: 'total', label: 'Total due', render: invoice => currency.format(Number(invoice.total) || 0) },
    { key: 'paid', label: 'Paid', render: invoice => currency.format(Number(invoice.paid) || 0) },
    { key: 'balance', label: 'Balance', render: invoice => currency.format(getInvoiceBalance(invoice)) },
    { key: 'paymentStatus', label: 'Status', render: invoice => <div>
      <Badge tone={statusFor(invoice) === 'Paid' ? 'green' : statusFor(invoice) === 'Partially Paid' ? 'orange' : 'neutral'}>{statusFor(invoice)}</Badge>
      {invoice.carriedForwardTo && <small className="billing-transfer-note">Balance carried to {invoice.carriedForwardTo}</small>}
    </div> },
    { key: 'actions', label: 'Actions', render: invoice => <div className="button-row">
      {['Outstanding', 'Partially Paid'].includes(statusFor(invoice)) && getInvoiceBalance(invoice) > 0
        && <button className="row-action" onClick={() => openPayment(invoice)}>Record Payment</button>}
      <WhatsAppButton
        customer={invoice.customerSnapshot || state.customers.find(item => item.id === invoice.customerId)}
        initialMessage={invoiceShareMessage(invoice)}
        label="Send via WhatsApp"
        setToast={setToast}
      />
    </div> }
  ];

  const generate = () => {
    if (!customer || !isPeriodicCustomer(customer)) {
      setToast('Select a customer enrolled in periodic billing.');
      return;
    }
    if (!eligible.length) {
      setToast('No unbilled completed jobs are available for this statement.');
      return;
    }
    if (!amountsValid) {
      setToast('A job has an invalid price. The statement was not generated.');
      return;
    }
    const lines = [
      ...selectedJobs.map(job => {
        const draft = draftForJob(job);
        const amount = getDraftJobAmount(draft);
        const quantity = Number(job.qty);
        const dimensions = job.width && job.height ? ` · ${job.width} × ${job.height} ${job.unit || ''}` : '';
        const details = Array.isArray(job.details) && job.details.length ? ` · ${job.details.join(', ')}` : '';
        return {
          jobId: job.id,
          date: getJobPeriodicDate(job, state.auditLog || []),
          product: `${job.product || job.material || 'Job'}${dimensions}${details}`,
          description: job.notes || '',
          priceBreakdown: getDraftPriceBreakdown(draft),
          qty: Number.isFinite(quantity) && quantity > 0 ? quantity : null,
          rate: Number.isFinite(quantity) && quantity > 0 ? roundMoney(amount / quantity) : null,
          amount,
          gstType: statementTaxType,
          taxRate: statementTaxType === 'GST' ? 18 : null
        };
      }),
      ...carryForwardInvoices.map(invoice => ({
        type: 'carry-forward',
        sourceInvoiceId: invoice.id,
        date: invoice.periodEnd,
        product: `Balance carried forward · ${invoice.number}`,
        description: `Outstanding balance from ${invoice.number}`,
        amount: getInvoiceBalance(invoice),
        gstType: invoice.gstType
      }))
    ];
    const jobStart = selectedJobs.length ? getJobPeriodicDate(selectedJobs[0], state.auditLog || []) : today;
    const invoice = {
      id: makeId('invoice'),
      number: getNextPeriodicInvoiceNumber(state.invoices, hasGst),
      periodic: true,
      customerId: customer.id,
      customerName: customer.name,
      customerSnapshot: {
        name: customer.name,
        address: customer.address || '',
        phone: customer.phone || '',
        gstin: customer.gstin || ''
      },
      jobIds: selectedJobs.map(job => job.id),
      lines,
      date: new Date().toISOString(),
      periodStart: customer.paidTillDate || jobStart || today,
      periodEnd: today,
      gstType: statementTaxType,
      taxRate: hasGst ? 18 : null,
      hsn: hasGst ? '4911' : '',
      taxableSubtotal: taxableSubtotal || 0,
      nonTaxableSubtotal: roundMoney((jobSubtotal || 0) - (taxableSubtotal || 0) + carryForwardTotal),
      taxBreakdown,
      cgst: roundMoney(taxBreakdown.reduce((sum, item) => sum + item.cgst, 0)),
      sgst: roundMoney(taxBreakdown.reduce((sum, item) => sum + item.sgst, 0)),
      subtotal,
      total,
      paid: 0,
      payments: [],
      paymentStatus: 'Outstanding'
    };
    dispatch({
      type: 'CREATE_PERIODIC_BILL',
      invoice,
      priceUpdates: selectedJobs.map(job => ({
        jobId: job.id,
        ...normalizeJobPriceUpdate(draftForJob(job))
      }))
    });
    setPendingInvoice({ id: invoice.id });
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
    if (paymentDate > dateInput(new Date())) {
      setToast('Payment date cannot be in the future.');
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
    setToast('Periodic billing payment recorded and added to the ledger.');
  };

  return <>
    <PageHeader title="Periodic billing" description="Statements include unbilled completed jobs on or after the paid-through date, up to today."/>
    <Panel title="Generate Periodic Statement" description="Select a regular customer, review the open balance, and generate one consolidated statement.">
        <div className="periodic-statement-toolbar">
          <div className="periodic-statement-controls">
            <Field label="Select Regular Customer"><select value={customerId} onChange={event => setCustomerId(event.target.value)} disabled={!periodicCustomers.length}>
              {!periodicCustomers.length && <option value="">No regular customers</option>}
              {periodicCustomers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></Field>
            <div className="periodic-period-info">
              <span>Period</span>
              <strong>{customer?.paidTillDate ? formatDate(customer.paidTillDate) : 'No prior settlement'} — {formatDate(today)}</strong>
            </div>
            <Field label="Statement type"><select value={statementTaxType} onChange={event => setStatementTaxType(event.target.value)}>
              <option value="GST">GST (18%)</option>
              <option value="Non-GST">Non-GST</option>
            </select></Field>
          </div>
          <div className="periodic-statement-actions">
            <Button
              disabled={!customerOpenInvoices.length || Boolean(pendingInvoice)}
              onClick={() => customerOpenInvoices[0] && openPayment(customerOpenInvoices[0])}
            >Record Payment</Button>
            <Button
              variant="primary"
              disabled={Boolean(pendingInvoice) || !selectedJobs.length || !amountsValid}
              onClick={generate}
            >Generate Consolidated Bill ({statementTaxType})</Button>
          </div>
        </div>
        {!periodicCustomers.length ? <p className="empty-inline">No regular customers are enrolled in periodic billing.</p> : customer && <>
          <div className="periodic-summary-bar">
            <strong>{selectedJobs.length} Unbilled Jobs (Consolidated)</strong>
            <div className="periodic-summary-equation">
              <span>Current Period Jobs Total: <strong>{currentPeriodTotal == null ? 'Price unavailable' : currency.format(currentPeriodTotal)}</strong></span>
              <span aria-hidden="true">+</span>
              <span>Previous Balance: <strong>{currency.format(carryForwardTotal)}</strong></span>
              <span aria-hidden="true">=</span>
              <span className="periodic-net-total">Net Total Due: <strong>{total == null ? 'Price unavailable' : currency.format(total)}</strong></span>
            </div>
            {hasGst && <small>Current period total includes GST of {currency.format(taxTotal)}.</small>}
          </div>
          {carryForwardInvoices.length > 0 && <div className="periodic-carry-summary">
            <strong>Previous unpaid statements</strong>
            {carryForwardInvoices.map(invoice => <span key={invoice.id}>{invoice.number}: {currency.format(getInvoiceBalance(invoice))}</span>)}
          </div>}
        </>}
    </Panel>

    <Panel title="Itemized Unbilled Jobs (Consolidated for Statement)" description="All eligible jobs are selected by default. Uncheck any jobs you want to leave unbilled.">
        {!periodicCustomers.length ? <p className="empty-inline">Choose a regular customer to review unbilled jobs.</p> : customer && <>
          {undatedJobs.length > 0 && <p className="billing-notice" role="status">{undatedJobs.length} completed job(s) have no completion date or creation date and cannot be included.</p>}
          {eligible.length > 0 ? <div className="table-wrap"><table className="periodic-jobs-table">
            <thead><tr>
              <th><input
                type="checkbox"
                aria-label="Select all unbilled jobs"
                checked={allJobsSelected}
                onChange={event => setSelectedJobIds(event.target.checked ? eligible.map(job => job.id) : [])}
              /></th>
              <th>Date</th><th>Job ID</th><th>Job Name / Details</th><th>Quantity / Size</th>
              <th>Price (Base + Extras)</th><th>Row Total</th>
            </tr></thead>
            <tbody>{eligible.map(job => {
              const details = Array.isArray(job.details) ? job.details : [];
              const jobName = job.displayName || job.product || job.material || 'Job';
              const quantitySize = job.quantitySize
                || `${job.qty || '—'} / ${job.width || '—'}x${job.height || '—'} ${job.unit || ''}`;
              return <tr key={job.id} className={selectedIds.has(job.id) ? '' : 'periodic-job-unselected'}>
                <td><input
                  type="checkbox"
                  aria-label={`Include ${job.displayId || job.id} in this statement`}
                  checked={selectedIds.has(job.id)}
                  onChange={event => toggleJob(job.id, event.target.checked)}
                /></td>
                <td>{formatDate(getJobPeriodicDate(job, state.auditLog || []))}</td>
                <td>{job.displayId || job.id}</td>
                <td><strong>{jobName}</strong>{details.length > 0 && <small className="periodic-job-details">{details.join(', ')}</small>}</td>
                <td>{quantitySize}</td>
                <td><JobPriceEditor
                  job={job}
                  draft={draftForJob(job)}
                  onChange={draft => setPriceDrafts(previous => ({ ...previous, [job.id]: draft }))}
                /></td>
                <td>{Number.isFinite(amountForJob(job)) ? currency.format(amountForJob(job)) : 'Price unavailable'}</td>
              </tr>;
            })}</tbody>
          </table></div> : <p className="empty-inline">No unbilled completed or delivered jobs fall on or after the paid-through date through today.</p>}
          {selectedJobs.length > 0 && !amountsValid && <p className="billing-notice" role="status">Enter valid base prices and extra charges for all selected jobs before generating the statement.</p>}
          <div className="periodic-subtotal">
            {hasGst && <span>GST (18%) <strong>{currency.format(taxTotal)}</strong></span>}
            <span>Period Subtotal <strong>{jobSubtotal == null ? 'Price unavailable' : currency.format(jobSubtotal)}</strong></span>
          </div>
        </>}
    </Panel>

    <Panel title="Periodic Statement History" description="Consolidated statements, payment status, and outstanding balances.">
        <DataTable columns={columns} rows={invoices}/>
    </Panel>
    {paymentInvoice && <Modal title={`Record payment · ${paymentInvoice.number}`} description={`Outstanding balance: ${currency.format(getInvoiceBalance(paymentInvoice))}`} onClose={() => setPaymentInvoice(null)}>
        <form className="form-stack" onSubmit={recordPayment}>
          <Field label="Payment amount (₹)" type="number" min="0.01" max={getInvoiceBalance(paymentInvoice)} step="0.01" required value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)}/>
          <Field label="Payment method"><select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option>UPI</option><option>Cash</option><option>Bank Transfer</option><option>Card</option></select></Field>
          <Field label="Payment date" type="date" max={today} required value={paymentDate} onChange={event => setPaymentDate(event.target.value)}/>
          <Field label="Transaction / reference number (optional)" value={paymentReference} onChange={event => setPaymentReference(event.target.value)}/>
          <div className="modal-actions"><Button type="button" onClick={() => setPaymentInvoice(null)}>Cancel</Button><Button variant="primary" type="submit">Record payment</Button></div>
        </form>
    </Modal>}
  </>;
}
