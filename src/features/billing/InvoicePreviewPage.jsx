import React from 'react';
import { ArrowLeft, Printer as PrinterIcon } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/format';
import { getInvoiceBalance, invoiceShareMessage } from '../../utils/billing';
import { Button, InvoicePrint, PageHeader, Panel, PaymentReceipt, WhatsAppButton } from '../../components/UI';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

export default function InvoicePreviewPage() {
  const { invoiceId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, setToast } = useApp();
  const invoice = state.invoices.find(item => item.id === invoiceId);
  const receiptId = searchParams.get('receipt');
  const payment = invoice?.payments?.find(item => item.id === receiptId);
  const customer = invoice?.customerSnapshot || state.customers.find(item => item.id === invoice?.customerId);

  if (state.role !== 'Super Admin') return null;
  if (!invoice) return <Panel title="Invoice unavailable"><p>The invoice could not be found.</p><Button onClick={() => navigate('/billing')}>Back to Billing</Button></Panel>;
  if (receiptId && !payment) return <Panel title="Receipt unavailable"><p>The payment receipt could not be found.</p><Button onClick={() => navigate(`/billing/${invoice.id}`)}>Back to invoice</Button></Panel>;

  const documentTitle = receiptId ? `Receipt-${payment.id}` : invoice.number;
  const printDocument = () => {
    const originalTitle = document.title;
    document.title = documentTitle.replace(/[\\/]/g, '-');
    window.print();
    window.setTimeout(() => { document.title = originalTitle; }, 1000);
  };
  const goBack = () => navigate(receiptId
    ? `/billing/${invoice.id}`
    : invoice.periodic ? '/periodic' : '/billing');

  return <>
    <PageHeader
      title={receiptId ? `Payment receipt · ${invoice.number}` : `${invoice.periodic ? 'Periodic statement' : 'Invoice'} preview · ${invoice.number}`}
      description={receiptId ? 'Printable record of the payment received.' : 'A4 billing document. Use Download PDF and choose Save as PDF in the print dialog.'}
      actions={<div className="button-row no-print">
        <Button onClick={goBack}><ArrowLeft size={15}/> {receiptId ? 'Back to invoice' : invoice.periodic ? 'Back to periodic billing' : 'Back to Billing'}</Button>
        <Button onClick={printDocument}><PrinterIcon size={15}/> {receiptId ? 'Print receipt' : 'Print invoice'}</Button>
        {!receiptId && <WhatsAppButton
          customer={customer}
          initialMessage={invoiceShareMessage(invoice)}
          label="Send via WhatsApp"
          setToast={setToast}
        />}
        <Button variant="primary" onClick={() => { setToast('Choose Save as PDF in the print dialog.'); printDocument(); }}>Download PDF</Button>
      </div>}
    />
    {receiptId
      ? <section className="panel invoice-preview-page"><PaymentReceipt invoice={invoice} customer={customer} payment={payment}/></section>
      : <>
        <section className="panel invoice-preview-page"><InvoicePrint invoice={invoice} customer={customer}/></section>
        <Panel title="Payment history" description={`Received ${currency.format(Number(invoice.paid) || 0)} · Balance ${currency.format(getInvoiceBalance(invoice))}`}>
          {(invoice.payments || []).length
            ? <div className="table-wrap"><table><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th><th>Balance after payment</th><th>Receipt</th></tr></thead><tbody>
              {invoice.payments.map((entry, index) => <tr key={entry.id || `${entry.date}-${index}`}>
                <td>{formatDate(entry.date)}</td><td>{entry.method || '—'}</td><td>{entry.reference || '—'}</td>
                <td>{currency.format(Number(entry.amount) || 0)}</td>
                <td>{entry.balanceAfter == null ? '—' : currency.format(Number(entry.balanceAfter) || 0)}</td>
                <td>{entry.id ? <button className="row-action" onClick={() => navigate(`/billing/${invoice.id}?receipt=${entry.id}`)}>View / print receipt</button> : '—'}</td>
              </tr>)}
            </tbody></table></div>
            : <p className="empty-inline">No payments have been recorded for this invoice.</p>}
        </Panel>
      </>}
  </>;
}
