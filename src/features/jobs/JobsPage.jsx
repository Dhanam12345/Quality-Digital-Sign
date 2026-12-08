import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { canViewFinancials, selectJobsForRole } from '../../utils/permissions';
import { formatDate, money, STATUSES } from '../../utils/format';
import { Badge, Button, DataTable, PageHeader, StatusBadge } from '../../components/UI';

export default function JobsPage({ deliveryOnly = false }) {
  const { state, dispatch, setToast } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const operator = state.users.find(user => user.id === state.operatorId);
  const roleJobs = useMemo(() => selectJobsForRole(state.jobs, state.role, operator), [state.jobs, state.role, operator]);
  const queryStatus = new URLSearchParams(location.search).get('status') || 'All';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(queryStatus);
  const [customerId, setCustomerId] = useState('');
  const [printer, setPrinter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [gstType, setGstType] = useState('');
  const financials = canViewFinancials(state.role);
  const statusFilters = [...STATUSES, ...(['Super Admin', 'Admin'].includes(state.role)
    ? ['Rejected', 'Delivery Pending', 'Delivery Failed', 'Rescheduled']
    : [])];
  const retryDelivery = job => {
    dispatch({ type: 'DELIVERY_OUTCOME', jobId: job.id, outcome: 'Retry' });
    setToast(`${job.id} moved back to Delivery Pending.`);
  };
  const filtered = roleJobs.filter(job => {
    const matchesText = `${job.id} ${job.customer} ${job.product} ${job.printer}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = deliveryOnly
      ? ['Delivery Pending', 'Delivery Failed', 'Rescheduled', 'Delivered'].includes(job.deliveryStatus)
      : status === 'All'
        || job.status === status
        || (['Delivery Pending', 'Delivery Failed', 'Rescheduled'].includes(status) && job.deliveryStatus === status);
    return matchesText && matchesStatus && (!customerId || job.customerId === customerId) && (!printer || job.printer === printer)
      && (!fromDate || job.createdAt.slice(0, 10) >= fromDate) && (!toDate || job.createdAt.slice(0, 10) <= toDate)
      && (!gstType || job.gstType === gstType);
  });
  const columns = [
    { key: 'id', label: 'Job ID', render: job => <Link className="table-link" to={`/jobs/${job.id}`}>{job.id}</Link> },
    { key: 'customer', label: 'Customer / Job', render: job => <><strong>{job.customer}</strong><small className="cell-sub">{job.product}</small></> },
    ...(deliveryOnly ? [
      { key: 'contact', label: 'Customer Contact', render: job => state.customers.find(customer => customer.id === job.customerId)?.phone || '—' },
      { key: 'address', label: 'Delivery Address', render: job => state.customers.find(customer => customer.id === job.customerId)?.address || '—' },
      { key: 'completed', label: 'Completed Date', render: job => formatDate(job.completedAt) }
    ] : []),
    { key: 'width', label: 'Width', render: job => `${job.width} ${job.unit}` },
    { key: 'height', label: 'Height', render: job => `${job.height} ${job.unit}` },
    { key: 'qty', label: 'Quantity' },
    { key: 'printer', label: 'Printer', render: job => job.printer || 'Not assigned' },
    { key: 'dueDate', label: 'Due', render: job => formatDate(job.dueDate) },
    { key: 'gstType', label: 'Billing', render: job => <Badge tone={job.gstType === 'GST' ? 'blue' : 'neutral'}>{job.gstType}</Badge> },
    { key: 'status', label: 'Status', render: job => <StatusBadge status={job.status}/> },
    ...(financials ? [{ key: 'total', label: 'Total', render: job => money(Number(job.basePrice || 0) + (job.addonPrices || []).reduce((sum, line) => sum + Number(line.amount || 0), 0)) }] : []),
    ...(deliveryOnly
      ? [{ key: 'deliveryAction', label: 'Delivery', render: job => job.deliveryStatus === 'Rescheduled'
        ? <><small className="cell-sub">{job.rescheduledDate ? `Scheduled: ${formatDate(job.rescheduledDate)}` : ''}</small>{['Admin', 'Delivery Staff'].includes(state.role) && <Button onClick={() => retryDelivery(job)}>Retry Delivery</Button>}</>
        : job.deliveryStatus === 'Delivery Failed'
          ? ['Admin', 'Delivery Staff'].includes(state.role) ? <Button onClick={() => retryDelivery(job)}>Retry Delivery</Button> : null
          : job.deliveryStatus === 'Delivered'
            ? null
            : <Link className="btn primary" to={`/jobs/${job.id}`}>Update delivery</Link> }]
      : [])
  ];

  const today = new Date().toISOString().slice(0, 10);
  const pendingJobs = deliveryOnly ? filtered.filter(job => job.deliveryStatus === 'Delivery Pending'
    || (job.deliveryStatus === 'Rescheduled' && job.rescheduledDate && job.rescheduledDate <= today)) : [];
  const failedJobs = deliveryOnly ? filtered.filter(job => job.deliveryStatus === 'Delivery Failed') : [];
  const rescheduledJobs = deliveryOnly ? filtered.filter(job => job.deliveryStatus === 'Rescheduled' && (!job.rescheduledDate || job.rescheduledDate > today)) : [];
  const deliveredJobs = deliveryOnly ? filtered.filter(job => job.status === 'Delivered' || job.deliveryStatus === 'Delivered') : [];

  return <>
    <PageHeader title={deliveryOnly ? 'Delivery queue' : 'Jobs'} description={deliveryOnly ? 'Delivery Pending jobs awaiting delivery and Delivery History.' : 'Search, filter and follow jobs through production.'} actions={state.role === 'Super Admin' || state.role === 'Admin' ? <Button variant="primary" onClick={() => navigate('/jobs/new')}><Plus size={16}/> New job</Button> : null}/>
    {!deliveryOnly && <div className="filter-tabs" role="tablist" aria-label="Filter by job status"><button className={status === 'All' ? 'selected' : ''} onClick={() => setStatus('All')}>All <span>{roleJobs.length}</span></button>{statusFilters.map(item => <button key={item} className={status === item ? 'selected' : ''} onClick={() => setStatus(item)}>{item} <span>{roleJobs.filter(job => job.status === item).length}</span></button>)}</div>}
    {deliveryOnly && <>
      <section className="panel table-panel">
        <div className="panel-head"><div><h2>Delivery Pending</h2><p>Jobs completed by Printing Operators and ready for delivery.</p></div></div>
        <DataTable columns={columns} rows={pendingJobs} emptyMessage="No Delivery Pending jobs."/>
      </section>
      <section className="panel table-panel">
        <div className="panel-head"><div><h2>Delivery Failed</h2><p>Jobs that were unsuccessful and remain available for another attempt.</p></div></div>
        <DataTable columns={columns} rows={failedJobs} emptyMessage="No Delivery Failed jobs."/>
      </section>
      <section className="panel table-panel">
        <div className="panel-head"><div><h2>Rescheduled</h2><p>Upcoming jobs scheduled for another delivery attempt.</p></div></div>
        <DataTable columns={columns} rows={rescheduledJobs} emptyMessage="No rescheduled jobs."/>
      </section>
      <section className="panel table-panel">
        <div className="panel-head"><div><h2>Delivered / Delivery History</h2><p>Jobs marked as delivered.</p></div></div>
        <DataTable columns={columns} rows={deliveredJobs} emptyMessage="No delivered jobs."/>
      </section>
    </>}
    {!deliveryOnly &&
    <section className="panel table-panel">
      <div className="filter-grid">
        <label className="search-box"><Search size={16}/><span className="sr-only">Search jobs</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search customer, product or Job ID"/></label>
        <label className="field">Customer<select value={customerId} onChange={event => setCustomerId(event.target.value)}><option value="">All customers</option>{state.customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
        <label className="field">Printer<select value={printer} onChange={event => setPrinter(event.target.value)}><option value="">All printers</option>{state.printers.map(item => <option key={item.id}>{item.name}</option>)}</select></label>
        <label className="field">Created from<input type="date" value={fromDate} onChange={event => setFromDate(event.target.value)}/></label>
        <label className="field">Created to<input type="date" value={toDate} onChange={event => setToDate(event.target.value)}/></label>
        <label className="field">Billing type<select value={gstType} onChange={event => setGstType(event.target.value)}><option value="">All</option><option>GST</option><option>Non-GST</option></select></label>
      </div>
      <DataTable columns={columns} rows={filtered} emptyMessage="No jobs match these filters."/>
    </section>}
  </>;
}
