import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, formatDateTime, money } from '../utils/format';
import { canViewFinancials } from '../utils/permissions';

export function PageHeader({ eyebrow, title, description, actions }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow || 'QUALITY DIGITAL SIGNS'}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-actions">{actions}</div>}</div>;
}

export function Panel({ title, description, action, children, className = '' }) {
  return <section className={`panel ${className}`}><div className="panel-head"><div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>{action}</div>{children}</section>;
}

export function Button({ children, variant = 'outline', className = '', ...props }) {
  return <button className={`btn ${variant} ${className}`} {...props}>{children}</button>;
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function StatusBadge({ status }) {
  const tone = status.toLowerCase().replaceAll(' ', '-');
  return <Badge tone={tone}>{status}</Badge>;
}

export function EmptyState({ title = 'Nothing here yet', description }) {
  return <div className="empty-state"><strong>{title}</strong>{description && <span>{description}</span>}</div>;
}

export function Field({ label, error, className = '', children, ...props }) {
  return <label className={`field ${className}`}>{label}{children || <input {...props} />}{error && <span className="field-error" role="alert">{error}</span>}</label>;
}

export function Modal({ title, description, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header className="modal-head"><div><h2 id="modal-title">{title}</h2>{description && <p>{description}</p>}</div><button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18}/></button></header>
      {children}
    </section>
  </div>;
}

export function FinancialGate({ role, children, fallback = null }) {
  return canViewFinancials(role) ? children : fallback;
}

export function ToastHost() {
  const { toast } = useApp();
  return toast ? <div className="toast" role="status"><Check size={16}/>{toast}</div> : null;
}

export function WhatsAppButton({ customer, job, label = 'Send update', initialMessage = '', setToast }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const { state } = useApp();
  useEffect(() => {
    if (open) setMessage(initialMessage || `Hi ${customer?.name || job?.customer || 'there'}, your job ${job?.id || ''} is now ${job?.status || 'ready'}.`);
  }, [open, initialMessage, customer?.name, job?.customer, job?.id, job?.status]);

  const send = () => {
    const phone = (customer?.phone || '').replace(/\D/g, '');
    if (!phone) {
      setToast?.('Customer mobile number is not available.');
      return;
    }
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setOpen(false);
    setToast?.('WhatsApp update opened in a new tab.');
  };

  return <>
    <button className="btn outline" onClick={() => setOpen(true)}>{label}</button>
    {open && <Modal title="WhatsApp update" description="Review or edit the message before opening WhatsApp." onClose={() => setOpen(false)}>
      <div className="form-stack">
        <label className="field">Message preview<textarea rows="4" value={message} onChange={event => setMessage(event.target.value)}/></label>
        <p className="muted small-text">Current mode: {state.settings.whatsappMode}</p>
        <div className="modal-actions"><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={send}>Send via WhatsApp</Button></div>
      </div>
    </Modal>}
  </>;
}

export function StatCard({ label, value, note, icon: Icon, tone = 'blue', onClick }) {
  const Element = onClick ? 'button' : 'div';
  return <Element className={`metric-card ${onClick ? 'metric-clickable' : ''}`} onClick={onClick}>
    {Icon && <span className={`metric-icon ${tone}`}><Icon size={19}/></span>}
    <span className="metric-copy"><small>{label}</small><strong>{value}</strong>{note && <small>{note}</small>}</span>
  </Element>;
}

export function DataTable({ columns, rows, emptyMessage = 'No records match these filters.' }) {
  if (!rows.length) return <EmptyState title={emptyMessage}/>;
  return <div className="table-wrap"><table><thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id}>{columns.map(column => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}</tr>)}</tbody></table></div>;
}

export function Timeline({ entries }) {
  if (!entries.length) return <EmptyState title="No activity recorded yet."/>;
  return <ol className="timeline">{entries.map(entry => <li key={entry.id}><span className="timeline-dot"/><div>
    <strong>{entry.type === 'status'
      ? `${entry.from} → ${entry.to}`
      : entry.type === 'delivery'
        ? `Delivery: ${entry.from} → ${entry.to}`
        : `Price updated · ${money(entry.from)} → ${money(entry.to)}`}</strong>
    <small>{entry.user} · {entry.role} · {formatDateTime(entry.timestamp)}</small>
    {entry.type === 'delivery' && entry.receivedBy && <small>Received by: {entry.receivedBy}</small>}
    {entry.type === 'delivery' && entry.remarks && <small>Remarks: {entry.remarks}</small>}
    {entry.type === 'delivery' && entry.rescheduledDate && <small>Rescheduled date: {formatDate(entry.rescheduledDate)}</small>}
  </div></li>)}</ol>;
}

const invoiceCurrency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

function wordsBelowThousand(value) {
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const teens = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const parts = [];
  if (value >= 100) {
    parts.push(`${ones[Math.floor(value / 100)]} hundred`);
    value %= 100;
  }
  if (value >= 10 && value < 20) parts.push(teens[value - 10]);
  else {
    if (value >= 20) parts.push(tens[Math.floor(value / 10)]);
    if (value % 10) parts.push(ones[value % 10]);
  }
  return parts.join(' ');
}

function amountInWords(value) {
  const numeric = Math.max(0, Number(value) || 0);
  let amount = Math.floor(numeric);
  let paise = Math.round((numeric - amount) * 100);
  if (paise === 100) {
    amount += 1;
    paise = 0;
  }
  if (!amount && !paise) return 'Zero rupees only';
  const parts = [];
  [[1000000000, 'arab'], [10000000, 'crore'], [100000, 'lakh'], [1000, 'thousand']].forEach(([unit, label]) => {
    if (amount >= unit) {
      const count = Math.floor(amount / unit);
      parts.push(`${wordsBelowThousand(count)} ${label}`);
      amount %= unit;
    }
  });
  if (amount) parts.push(wordsBelowThousand(amount));
  const rupees = parts.length ? `${parts.join(' ')} rupees` : '';
  const paiseWords = paise ? `${wordsBelowThousand(paise)} paise` : '';
  return [rupees, paiseWords, 'only'].filter(Boolean).join(' ');
}

function InvoiceBrand() {
  return <div className="invoice-brand">
    <div className="brand-mark">Q</div>
    <div><h2>Quality Digital Signs</h2><p>Triplicane, Chennai</p></div>
  </div>;
}

export function InvoicePrint({ invoice, customer }) {
  const billTo = invoice.customerSnapshot || customer || {};
  const includesGst = invoice.gstType !== 'Non-GST';
  const breakdown = invoice.taxBreakdown?.length
    ? invoice.taxBreakdown
    : invoice.gstType === 'GST' && invoice.cgst + invoice.sgst > 0
      ? [{ rate: invoice.taxRate, cgst: invoice.cgst, sgst: invoice.sgst }]
      : [];
  const status = invoice.paymentStatus || 'UNPAID';
  return <article className="invoice-print print-document">
    <InvoiceBrand/>
    <div className="invoice-title"><h1>{invoice.periodic ? 'PERIODIC BILLING STATEMENT' : includesGst ? 'TAX INVOICE' : 'INVOICE'}</h1></div>
    <div className="invoice-parties">
      <div><small>Bill To</small><strong>{billTo.name || invoice.customerName}</strong>
        {billTo.address && <span>{billTo.address}</span>}
        {billTo.phone && <span>Phone: {billTo.phone}</span>}
        {includesGst && billTo.gstin && <span>GSTIN: {billTo.gstin}</span>}
      </div>
      <div><small>Invoice details</small><strong>{invoice.number}</strong>
        <span>Invoice date: {formatDate(invoice.date)}</span>
        {invoice.periodic
          ? <span>Statement period: {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}</span>
          : invoice.billingDate && <span>Completion / billing date: {formatDate(invoice.billingDate)}</span>}
        {includesGst && invoice.hsn && <span>HSN/SAC: {invoice.hsn}</span>}
      </div>
    </div>
    <div className="invoice-lines">
      <table><thead><tr><th>Job ID</th>{invoice.periodic && <th>Date</th>}<th>Work description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>
        {(invoice.lines || []).map((line, index) => <tr key={line.jobId || index}>
          <td>{line.jobId || '—'}</td>{invoice.periodic && <td>{formatDate(line.date)}</td>}<td>{line.product}{line.description ? <small>{line.description}</small> : null}
            {line.priceBreakdown?.map((item, itemIndex) => <small key={`${item.label}-${itemIndex}`}>{item.label}: {invoiceCurrency.format(Number(item.amount) || 0)}</small>)}
          </td>
          <td>{line.qty ?? '—'}</td><td>{line.rate == null ? '—' : invoiceCurrency.format(line.rate)}</td>
          <td>{invoiceCurrency.format(Number(line.amount) || 0)}</td>
        </tr>)}
      </tbody></table>
    </div>
    {invoice.carriedForwardTo && <p className="invoice-footnote">Outstanding balance carried forward to {invoice.carriedForwardTo}.</p>}
    <div className="invoice-totals">
      <span>Subtotal <b>{invoiceCurrency.format(Number(invoice.subtotal) || 0)}</b></span>
      {includesGst && breakdown.map(item => <React.Fragment key={item.rate}>
        <span>CGST ({Number(item.rate) / 2}%) <b>{invoiceCurrency.format(Number(item.cgst) || 0)}</b></span>
        <span>SGST ({Number(item.rate) / 2}%) <b>{invoiceCurrency.format(Number(item.sgst) || 0)}</b></span>
      </React.Fragment>)}
      <span className="grand-total">Grand total <b>{invoiceCurrency.format(Number(invoice.total) || 0)}</b></span>
    </div>
    <p className="invoice-words"><strong>Amount in words:</strong> {amountInWords(invoice.total)}</p>
    <div className="invoice-signature"><span>For Quality Digital Signs</span><strong>Authorized Signature</strong></div>
    <p className="invoice-footnote">Thank you for your business.</p>
  </article>;
}

export function PaymentReceipt({ invoice, customer, payment }) {
  const billTo = invoice.customerSnapshot || customer || {};
  const remaining = Number(payment.balanceAfter ?? Math.max(0, Number(invoice.total) - Number(invoice.paid)));
  return <article className="payment-receipt print-document">
    <InvoiceBrand/>
    <div className="invoice-title"><h1>PAYMENT RECEIPT</h1><p>Receipt {payment.id}</p></div>
    <div className="receipt-details">
      <span>Received from<strong>{billTo.name || invoice.customerName}</strong></span>
      <span>Invoice number<strong>{invoice.number}</strong></span>
      <span>Payment date<strong>{formatDate(payment.date)}</strong></span>
      <span>Payment method<strong>{payment.method || '—'}</strong></span>
      {payment.reference && <span>Transaction / reference<strong>{payment.reference}</strong></span>}
      <span>Amount received<strong>{invoiceCurrency.format(Number(payment.amount) || 0)}</strong></span>
      <span>Remaining balance<strong>{invoiceCurrency.format(remaining)}</strong></span>
    </div>
    <p className="invoice-footnote">Thank you for your payment.</p>
  </article>;
}

export function formatDateOnly(value) {
  return formatDate(value);
}
