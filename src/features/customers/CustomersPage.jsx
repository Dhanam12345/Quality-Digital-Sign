import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, Handshake, MapPin, Phone, RotateCcw, Save, Search, UserPlus, UsersRound, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Button, DataTable, Field, Modal, PageHeader } from '../../components/UI';
import { findCustomerByPhone, getCustomerType, isValidPhone, normalizePhone } from '../../utils/customerType';

export default function CustomersPage() {
  const { state, dispatch, setToast } = useApp();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '', gstin: '', periodic: false });
  const [errors, setErrors] = useState({});
  const existingCustomer = findCustomerByPhone(state.customers, form.phone);
  const previewCustomerType = existingCustomer ? getCustomerType(
    existingCustomer,
    state.jobs,
    state.customers
  ) : 'One-Time Customer';
  const customers = state.customers.filter(customer => `${customer.name} ${customer.phone} ${customer.address}`.toLowerCase().includes(search.toLowerCase()));
  const save = event => {
    event.preventDefault();
    const phone = normalizePhone(form.phone);
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Enter a customer or business name.';
    if (!isValidPhone(form.phone)) nextErrors.phone = 'Enter a valid 10-digit mobile number.';
    if (existingCustomer) {
      const type = getCustomerType(existingCustomer, state.jobs, state.customers);
      nextErrors.phone = `${existingCustomer.name} already uses this number (${type}).`;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    dispatch({ type: 'CREATE_CUSTOMER', customer: { ...form, name: form.name.trim(), phone, id: `c-${Date.now()}`, paidTillDate: null } });
    setForm({ name: '', phone: '', address: '', gstin: '', periodic: false });
    setErrors({});
    setShowForm(false);
    setToast('Customer added.');
  };
  const resetForm = () => {
    setForm({ name: '', phone: '', address: '', gstin: '', periodic: false });
    setErrors({});
  };
  const columns = [
    { key: 'name', label: 'Customer', render: customer => <><Link className="table-link" to={`/customers/${customer.id}`}>{customer.name}</Link><small className="cell-sub">{customer.address || 'Address not set'}</small></> },
    { key: 'phone', label: 'Mobile' },
    { key: 'gstin', label: 'GSTIN', render: customer => customer.gstin || '—' },
    { key: 'type', label: 'Customer type', render: customer => {
      const type = getCustomerType(customer, state.jobs, state.customers);
      return <Badge tone={type === 'Regular Customer' ? 'green' : 'blue'}>{type}</Badge>;
    } },
    { key: 'periodic', label: 'Periodic billing', render: customer => customer.isPeriodic || customer.periodic ? <Badge tone="purple">Enabled</Badge> : 'No' },
    { key: 'jobs', label: 'Jobs', render: customer => state.jobs.filter(job => job.customerId === customer.id).length }
  ];

  return <>
    <PageHeader title="Customers" description={`${state.customers.length} customer records · Customer type is calculated automatically from mobile number and completed jobs.`} actions={<Button variant="primary" onClick={() => setShowForm(true)}><UserPlus size={16}/> Add customer</Button>}/>
    <section className="panel table-panel"><label className="search-box"><Search size={16}/><span className="sr-only">Search customers</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, mobile or address"/></label><DataTable columns={columns} rows={customers}/></section>
    {showForm && <Modal title="Add Customer" description="Register a new customer for better service and easy job tracking." onClose={() => setShowForm(false)} wide>
      <div className="customer-create-shell">
        <header className="customer-create-banner">
          <div>
            <span className="customer-create-eyebrow">CUSTOMER MANAGEMENT</span>
            <h2>Add Customer</h2>
            <p>Register a new customer for better service and easy job tracking.</p>
          </div>
          <div className="customer-create-banner-icon" aria-hidden="true"><UsersRound size={34}/></div>
          <button type="button" className="customer-create-close" aria-label="Close dialog" onClick={() => setShowForm(false)}><X size={18}/></button>
        </header>
        <div className="customer-create-card">
          <form className="customer-create-form" onSubmit={save} noValidate>
            <div className="customer-create-section-heading"><UsersRound size={18}/><h3>Customer Details</h3></div>
            <div className="customer-create-fields">
              <Field label={<>Customer / business name <span className="required">*</span></>} value={form.name} onChange={event => setForm(previous => ({ ...previous, name: event.target.value }))} error={errors.name}/>
              <Field label={<>Mobile number <span className="required">*</span></>} type="tel" value={form.phone} onChange={event => setForm(previous => ({ ...previous, phone: event.target.value }))} error={errors.phone}/>
              {isValidPhone(form.phone) && <div className="customer-type-preview customer-create-type-preview">
                <span>Customer Type</span>
                <Badge tone={previewCustomerType === 'Regular Customer' ? 'green' : 'blue'}>{previewCustomerType}</Badge>
                {existingCustomer ? <div className="existing-customer-details">
                  <strong>Existing customer found</strong>
                  <span>Name: {existingCustomer.name}</span>
                  <span>Mobile: {existingCustomer.phone}</span>
                  <span>Address: {existingCustomer.address || '—'}</span>
                  <span>GSTIN: {existingCustomer.gstin || '—'}</span>
                  <small>Duplicate customer records are not allowed.</small>
                </div> : <small>New mobile number; classified as One-Time Customer.</small>}
              </div>}
              <Field label="GSTIN (optional)" value={form.gstin} onChange={event => setForm(previous => ({ ...previous, gstin: event.target.value.toUpperCase() }))}/>
              <Field label="Address (optional)" className="customer-create-address" value={form.address} onChange={event => setForm(previous => ({ ...previous, address: event.target.value }))}/>
              <label className="toggle-row customer-create-periodic"><input type="checkbox" checked={form.periodic} onChange={event => setForm(previous => ({ ...previous, periodic: event.target.checked }))}/><span>Enable periodic billing</span></label>
            </div>
            <p className="customer-create-note">Customer Type is calculated automatically from completed job history and cannot be manually changed.</p>
            <div className="customer-create-actions">
              <Button type="button" onClick={resetForm}><RotateCcw size={15}/> Reset</Button>
              <Button type="submit" variant="primary"><Save size={15}/> Save Customer</Button>
            </div>
          </form>
          <aside className="customer-create-info">
            <div>
              <span className="customer-create-info-eyebrow">BUILT FOR BETTER SERVICE</span>
              <h3>Customer Information</h3>
              <ul>
                <li><Check size={16}/>Manage your customers efficiently</li>
                <li><Check size={16}/>Track customer history</li>
                <li><Check size={16}/>Provide better service</li>
              </ul>
            </div>
            <div className="customer-create-illustration">
              <div className="customer-create-handshake"><Handshake size={48}/><Building2 size={26}/></div>
              <strong>Happy Customers,<br/>Grow Your Business!</strong>
              <span><Phone size={12}/><MapPin size={12}/><UsersRound size={12}/></span>
            </div>
          </aside>
        </div>
      </div>
    </Modal>}
  </>;
}
