import React, { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { canViewFinancials, selectJobsForRole } from '../../utils/permissions';
import { getInvoiceBalance, isPeriodicCustomer } from '../../utils/billing';
import { formatDate, money } from '../../utils/format';
import { Badge, Button, DataTable, Field, PageHeader, Panel } from '../../components/UI';

const reportOptions = [
  { id: 'jobs', label: 'Job summary' }, { id: 'customers', label: 'Customer report' },
  { id: 'inventory', label: 'Inventory report' }, { id: 'printers', label: 'Printer performance' },
  { id: 'billing', label: 'Billing report', financial: true }, { id: 'tally', label: 'Tally / ledger', financial: true },
  { id: 'outstanding', label: 'Outstanding dues', financial: true }
];

export default function ReportsPage() {
  const { state } = useApp();
  const operator = state.users.find(user => user.id === state.operatorId);
  const jobs = useMemo(() => selectJobsForRole(state.jobs, state.role, operator), [state.jobs, state.role, operator]);
  const [report, setReport] = useState('jobs');
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [printer, setPrinter] = useState('');
  const [status, setStatus] = useState('');
  const [gstType, setGstType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const owner = canViewFinancials(state.role);
  const availableReports = reportOptions.filter(option => !option.financial || owner);
  const activeReport = availableReports.some(option => option.id === report) ? report : 'jobs';
  const filteredJobs = jobs.filter(job => `${job.id} ${job.customer} ${job.product}`.toLowerCase().includes(search.toLowerCase())
    && (!customerId || job.customerId === customerId) && (!printer || job.printer === printer) && (!status || job.status === status)
    && (!gstType || job.gstType === gstType) && (!from || job.createdAt.slice(0, 10) >= from) && (!to || job.createdAt.slice(0, 10) <= to));

  const rows = useMemo(() => {
    if (activeReport === 'jobs') return filteredJobs.map(job => ({
      id: job.id, jobId: job.id, customer: job.customer, product: job.product, status: job.status,
      printer: job.printer, gstType: job.gstType, dueDate: formatDate(job.dueDate),
      ...(owner ? { total: Number(job.basePrice || 0) + (job.addonPrices || []).reduce((sum, line) => sum + Number(line.amount || 0), 0) } : {})
    }));
    if (activeReport === 'customers') return state.customers.filter(customer => `${customer.name} ${customer.phone}`.toLowerCase().includes(search.toLowerCase())).map(customer => ({ id: customer.id, customer: customer.name, phone: customer.phone, address: customer.address, jobs: state.jobs.filter(job => job.customerId === customer.id).length, periodic: isPeriodicCustomer(customer) ? 'Yes' : 'No' }));
    if (activeReport === 'inventory') return state.inventory.map(item => ({ id: item.id, material: item.name, category: item.category, balance: `${item.balance} ${item.unit}`, reorderLevel: item.reorderLevel, status: item.balance <= item.reorderLevel ? 'Low stock' : 'In stock' }));
    if (activeReport === 'printers') return state.printers.map(printerItem => ({ id: printerItem.id, printer: printerItem.name, jobs: filteredJobs.filter(job => job.printer === printerItem.name && ['Completed', 'Delivered'].includes(job.status)).length }));
    if (owner && activeReport === 'billing') return state.invoices.map(invoice => ({ id: invoice.id, invoice: invoice.number, customer: invoice.customerName, type: invoice.gstType, total: invoice.total, paid: invoice.paid, due: getInvoiceBalance(invoice) }));
    if (owner && activeReport === 'tally') return state.ledgerEntries.map(entry => ({ id: entry.id, date: formatDate(entry.date || entry.timestamp), party: entry.partyName, type: entry.type, debit: entry.debit, credit: entry.credit }));
    if (owner && activeReport === 'outstanding') return state.customers.map(customer => ({ id: customer.id, customer: customer.name, due: state.invoices.filter(invoice => invoice.customerId === customer.id).reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0) }));
    return [];
  }, [activeReport, filteredJobs, search, state.customers, state.inventory, state.printers, state.jobs, state.invoices, state.ledgerEntries, owner]);
  const columns = rows.length ? Object.keys(rows[0]).filter(key => key !== 'id').map(key => ({
    key, label: key.replace(/([A-Z])/g, ' $1').replace(/^./, char => char.toUpperCase()),
    render: row => key === 'total' || key === 'paid' || key === 'due' || key === 'debit' || key === 'credit' ? money(row[key]) : key === 'status' ? <Badge>{row[key]}</Badge> : row[key] ?? '—'
  })) : [];
  const exportCsv = () => {
    if (!rows.length) return;
    const keys = columns.map(column => column.key);
    const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const content = [keys.join(','), ...rows.map(row => keys.map(key => escape(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `qds-${activeReport}-report.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <>
    <PageHeader title="Reports" description="Filter operational and financial reports. Financial reports are restricted to Super Admin."/>
    <div className="report-grid">{availableReports.map(item => <button key={item.id} className={`report-card ${activeReport === item.id ? 'selected' : ''}`} onClick={() => setReport(item.id)}><FileText size={22}/><strong>{item.label}</strong><small>Open report</small></button>)}</div>
    <Panel title={availableReports.find(item => item.id === activeReport)?.label || 'Report'} description={`${rows.length} matching records.`} action={<Button onClick={exportCsv}><Download size={15}/> Export CSV</Button>}>
      {['jobs', 'customers'].includes(activeReport) && <div className="filter-grid">
        <Field label="Search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search report"/>
        {activeReport === 'jobs' && <>
          <Field label="Customer"><select value={customerId} onChange={event => setCustomerId(event.target.value)}><option value="">All</option>{state.customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
          <Field label="Printer"><select value={printer} onChange={event => setPrinter(event.target.value)}><option value="">All</option>{state.printers.map(item => <option key={item.id}>{item.name}</option>)}</select></Field>
          <Field label="Status"><select value={status} onChange={event => setStatus(event.target.value)}><option value="">All</option>{['Job Entered', 'Assigned', 'Accepted', 'Processing', 'Finishing', 'Completed', 'Delivered'].map(item => <option key={item}>{item}</option>)}</select></Field>
          <Field label="GST type"><select value={gstType} onChange={event => setGstType(event.target.value)}><option value="">All</option><option>GST</option><option>Non-GST</option></select></Field>
          <Field label="From"><input type="date" value={from} onChange={event => setFrom(event.target.value)}/></Field><Field label="To"><input type="date" value={to} onChange={event => setTo(event.target.value)}/></Field>
        </>}
      </div>}
      <DataTable columns={columns} rows={rows}/>
    </Panel>
  </>;
}
