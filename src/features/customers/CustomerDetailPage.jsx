import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate, money } from '../../utils/format';
import { Badge, Button, DataTable, Field, FinancialGate, Modal, PageHeader, Panel } from '../../components/UI';
import { selectJobsForRole } from '../../utils/permissions';
import { getCustomerType, isValidPhone, normalizePhone } from '../../utils/customerType';

export default function CustomerDetailPage() {
  const { customerId } = useParams();
  const navigate = useNavigate();
  const { state, dispatch, setToast } = useApp();
  const customer = state.customers.find(item => item.id === customerId);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  if (!customer) return <Panel title="Customer not found"><Link to="/customers">Return to customers</Link></Panel>;
  const visibleJobs = selectJobsForRole(state.jobs, state.role, state.users.find(user => user.id === state.operatorId));
  const jobs = visibleJobs.filter(job => job.customerId === customer.id);
  const invoices = state.role === 'Super Admin' ? state.invoices.filter(invoice => invoice.customerId === customer.id) : [];
  const columns = [
    { key: 'id', label: 'Job ID', render: job => <Link className="table-link" to={`/jobs/${job.id}`}>{job.id}</Link> },
    { key: 'product', label: 'Product' },
    { key: 'status', label: 'Status', render: job => <Badge>{job.status}</Badge> },
    { key: 'createdAt', label: 'Created', render: job => formatDate(job.createdAt) },
    { key: 'dueDate', label: 'Due', render: job => formatDate(job.dueDate) }
  ];
  const invoiceColumns = [
    { key: 'number', label: 'Invoice' }, { key: 'date', label: 'Date', render: invoice => formatDate(invoice.date) },
    { key: 'total', label: 'Amount', render: invoice => money(invoice.total) }, { key: 'paymentStatus', label: 'Payment', render: invoice => <Badge>{invoice.paymentStatus}</Badge> }
  ];
  const save = event => {
    event.preventDefault();
    const normalizedPhone = normalizePhone(form.phone);
    const duplicate = state.customers.some(item => item.id !== customer.id && normalizePhone(item.phone) === normalizedPhone);
    if (!form.name.trim() || !isValidPhone(form.phone) || duplicate) {
      setToast(duplicate ? 'Another customer already uses that mobile number.' : 'Enter a name and a valid 10-digit mobile number.');
      return;
    }
    dispatch({ type: 'UPDATE_CUSTOMER', customer: {
      ...customer,
      ...form,
      phone: normalizedPhone,
      isPeriodic: form.periodic,
      periodic: form.periodic
    } });
    setEditing(false);
    setToast('Customer details updated.');
  };

  return <>
    <PageHeader title={customer.name} description="Customer profile and job history." actions={<><Button onClick={() => navigate('/customers')}><ArrowLeft size={15}/> Customers</Button><Button onClick={() => { setForm({ name: customer.name, phone: customer.phone, address: customer.address, gstin: customer.gstin || '', periodic: customer.periodic }); setEditing(true); }}><Pencil size={15}/> Edit</Button></>}/>
    <Panel title="Customer profile">
      <div className="customer-detail-grid">
        <Fact label="Mobile">{customer.phone}</Fact><Fact label="Address">{customer.address || '—'}</Fact>
        <Fact label="GSTIN">{customer.gstin || 'Non-GST'}</Fact><Fact label="Customer Type"><Badge tone="blue">{getCustomerType(customer, state.jobs, state.customers)}</Badge></Fact>
        <Fact label="Periodic billing">{customer.isPeriodic || customer.periodic ? <Badge tone="purple">Enabled</Badge> : 'Not enabled'}</Fact>
        {(customer.isPeriodic || customer.periodic) && <Fact label="Paid through">{formatDate(customer.paidTillDate)}</Fact>}
        <Fact label="Jobs">{jobs.length}</Fact>
      </div>
    </Panel>
    <Panel title="Job history" description={`${jobs.length} jobs recorded for this customer.`}><DataTable columns={columns} rows={jobs}/></Panel>
    <FinancialGate role={state.role}><Panel title="Billing history" description="Invoices and payment status."><DataTable columns={invoiceColumns} rows={invoices}/></Panel></FinancialGate>
    {editing && <Modal title="Edit customer" onClose={() => setEditing(false)}><form className="form-stack" onSubmit={save}>
      <Field label="Customer name" value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))}/>
      <Field label="Mobile number" type="tel" value={form.phone} onChange={event => setForm(previous => ({ ...previous, phone: event.target.value }))}/>
      <Field label="Address" value={form.address} onChange={event => setForm(previous => ({ ...previous, address: event.target.value }))}/>
      <Field label="GSTIN" value={form.gstin} onChange={event => setForm(previous => ({ ...previous, gstin: event.target.value.toUpperCase() }))}/>
      <label className="toggle-row"><input type="checkbox" checked={form.periodic} onChange={event => setForm(previous => ({ ...previous, periodic: event.target.checked }))}/> Enable periodic billing</label>
      <div className="modal-actions"><Button type="button" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit" variant="primary">Save changes</Button></div>
    </form></Modal>}
  </>;
}

function Fact({ label, children }) {
  return <div className="fact"><small>{label}</small><strong>{children}</strong></div>;
}
