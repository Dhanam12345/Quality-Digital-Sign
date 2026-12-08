import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Plus, Printer, Receipt, Trash2, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button, Field, Modal } from '../../components/UI';
import { canViewFinancials } from '../../utils/permissions';
import { findCustomerByPhone, isValidPhone, normalizePhone } from '../../utils/customerType';

const optionList = ['Lamination', 'Board mounting', 'Cutting', 'Eyelets', 'Folding', 'Pasting'];

export default function JobFormPage() {
  const { state, dispatch, setToast } = useApp();
  const navigate = useNavigate();
  const owner = canViewFinancials(state.role);
  const [form, setForm] = useState({ customerId: '', product: 'Flex Banner', material: '', width: '', height: '', unit: 'ft', qty: '1', priority: 'Normal', details: [], dueDate: '', artwork: '', referenceFiles: [], notes: '', printer: '', operatorId: '', gstType: 'Non-GST', basePrice: '', addonPrices: [] });
  const [errors, setErrors] = useState({});
  const [addCustomer, setAddCustomer] = useState(false);
  const [customerErrors, setCustomerErrors] = useState({});
  const [customerForm, setCustomerForm] = useState({ name: '', phone: '', address: '', gstin: '' });
  const matchedCustomer = findCustomerByPhone(state.customers, customerForm.phone);
  const update = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const updateCustomerPhone = phone => {
    const match = findCustomerByPhone(state.customers, phone);
    setCustomerForm(previous => {
      const previousMatch = findCustomerByPhone(state.customers, previous.phone);
      return {
        ...previous,
        phone,
        ...(match ? {
          name: match.name,
          address: match.address || '',
          gstin: match.gstin || ''
        } : previousMatch ? {
          name: previous.name === previousMatch.name ? '' : previous.name,
          address: previous.address === (previousMatch.address || '') ? '' : previous.address,
          gstin: previous.gstin === (previousMatch.gstin || '') ? '' : previous.gstin
        } : {})
      };
    });
  };
  const addReferenceFiles = event => {
    const files = Array.from(event.target.files || []).map(file => ({ name: file.name, size: file.size, type: file.type }));
    update('referenceFiles', [...form.referenceFiles, ...files]);
    event.target.value = '';
  };
  const toggleDetail = detail => update('details', form.details.includes(detail) ? form.details.filter(item => item !== detail) : [...form.details, detail]);
  const addAddon = () => update('addonPrices', [...form.addonPrices, { name: '', amount: '' }]);
  const updateAddon = (index, key, value) => update('addonPrices', form.addonPrices.map((line, i) => i === index ? { ...line, [key]: value } : line));
  const total = Number(form.basePrice || 0) + form.addonPrices.reduce((sum, line) => sum + Number(line.amount || 0), 0);

  const saveCustomer = event => {
    event.preventDefault();
    const phone = normalizePhone(customerForm.phone);
    const nextCustomerErrors = {};
    if (!isValidPhone(customerForm.phone)) nextCustomerErrors.phone = 'Enter a valid 10-digit mobile number.';
    if (!matchedCustomer && !customerForm.name.trim()) nextCustomerErrors.name = 'Enter a customer or business name.';
    setCustomerErrors(nextCustomerErrors);
    if (Object.keys(nextCustomerErrors).length) return;
    if (matchedCustomer) {
      update('customerId', matchedCustomer.id);
      setAddCustomer(false);
      setCustomerErrors({});
      setToast(`${matchedCustomer.name} already exists (Regular Customer) and was selected.`);
      return;
    }
    const customer = { ...customerForm, phone, id: `c-${Date.now()}`, periodic: false, paidTillDate: null };
    dispatch({ type: 'CREATE_CUSTOMER', customer });
    update('customerId', customer.id);
    setAddCustomer(false);
    setCustomerForm({ name: '', phone: '', address: '', gstin: '' });
    setCustomerErrors({});
    setToast('Customer added and selected.');
  };

  const submit = event => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.customerId) nextErrors.customerId = 'Select a customer.';
    if (!form.width || Number(form.width) <= 0) nextErrors.width = 'Enter a width greater than zero.';
    if (!form.height || Number(form.height) <= 0) nextErrors.height = 'Enter a height greater than zero.';
    if (!form.qty || Number(form.qty) < 1) nextErrors.qty = 'Quantity must be at least one.';
    if (!form.operatorId) nextErrors.operatorId = 'Assign this job to a printing operator.';
    if (!form.dueDate) nextErrors.dueDate = 'Choose a due date.';
    if (!form.printer) nextErrors.printer = 'Select a printer for assignment.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const customer = state.customers.find(item => item.id === form.customerId);
    const assignedOperator = state.users.find(item => item.id === form.operatorId && item.role === 'Printing Operator' && item.active);
    if (!assignedOperator) {
      setErrors(previous => ({ ...previous, operatorId: 'Choose an active printing operator.' }));
      return;
    }
    const pricing = owner ? {
      basePrice: form.basePrice === '' ? null : Number(form.basePrice),
      addonPrices: form.addonPrices.map(line => ({
        ...line,
        amount: line.amount === '' ? null : Number(line.amount)
      }))
    } : { basePrice: null, addonPrices: [], totalPrice: null };
    dispatch({ type: 'CREATE_JOB', job: {
      ...form, operator: assignedOperator.name, operatorEmail: assignedOperator.email || '', qty: Number(form.qty), customer: customer.name,
      ...pricing
    }, user: state.role === 'Super Admin' ? 'Dhana' : 'Priya' });
    setToast(`Job assigned to ${assignedOperator.name}.`);
    navigate('/jobs');
  };

  return <div className="job-create-page">
    <header className="job-create-banner">
      <div>
        <span className="job-create-eyebrow">PRINT SHOP WORKSPACE</span>
        <h1>Create New Job</h1>
        <p>Capture customer, production and due-date details for your next print job.</p>
      </div>
      <div className="job-create-banner-icon" aria-hidden="true"><Printer size={32}/></div>
    </header>
    <form className="job-create-form" onSubmit={submit} noValidate>
      <div className="form-section"><h2><span className="job-create-section-icon"><Users size={17}/></span>Customer information</h2><div className="field-grid">
        <label className="field wide">Customer <span className="required">*</span><div className="select-with-action"><select value={form.customerId} onChange={event => update('customerId', event.target.value)}><option value="">Select customer</option>{state.customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}</select><Button type="button" onClick={() => setAddCustomer(true)}>Add new customer</Button></div>{errors.customerId && <span className="field-error">{errors.customerId}</span>}</label>
      </div></div>
      <div className="form-section"><h2><span className="job-create-section-icon"><ClipboardList size={17}/></span>Job specifications</h2><div className="field-grid">
        <Field label={<>Product type <span className="required">*</span></>} className="field"><select value={form.product} onChange={event => update('product', event.target.value)}>{['Flex Banner', 'Vinyl Sticker', 'Sunboard', 'ACP Board', 'Standee', 'Poster', 'Backlit Flex', 'One Way Vision', 'Signage', 'Other'].map(product => <option key={product}>{product}</option>)}</select></Field>
        <Field label={<>Quantity <span className="required">*</span></>} type="number" min="1" value={form.qty} onChange={event => update('qty', event.target.value)} error={errors.qty}/>
        <Field label={<>Width <span className="required">*</span></>} type="number" min="0.1" step="0.1" placeholder="Enter width" required aria-invalid={Boolean(errors.width)} value={form.width} onChange={event => update('width', event.target.value)} error={errors.width}/>
        <Field label={<>Height <span className="required">*</span></>} type="number" min="0.1" step="0.1" placeholder="Enter height" required aria-invalid={Boolean(errors.height)} value={form.height} onChange={event => update('height', event.target.value)} error={errors.height}/>
        <Field label={<>Measurement unit <span className="required">*</span></>}><select aria-label="Measurement unit" value={form.unit} onChange={event => update('unit', event.target.value)}>{[['ft', 'Feet'], ['in', 'Inches'], ['mm', 'Millimeters'], ['cm', 'Centimeters']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        <Field label="Material details" value={form.material} onChange={event => update('material', event.target.value)} placeholder="e.g. vinyl, sunboard, flex"/>
        <Field label="Priority"><select value={form.priority} onChange={event => update('priority', event.target.value)}>{['Low', 'Normal', 'High', 'Urgent'].map(priority => <option key={priority}>{priority}</option>)}</select></Field>
        <fieldset className="field full"><legend>Additional details / finishing</legend><div className="check-options">{optionList.map(detail => <label key={detail} className="check-pill"><input type="checkbox" checked={form.details.includes(detail)} onChange={() => toggleDetail(detail)}/><span>{detail}</span></label>)}</div></fieldset>
        <Field label={<>Due date <span className="required">*</span></>} type="date" value={form.dueDate} onChange={event => update('dueDate', event.target.value)} error={errors.dueDate}/>
        <Field label="Artwork / reference name" value={form.artwork} onChange={event => update('artwork', event.target.value)} placeholder="Artwork filename or reference"/>
        <Field label="Design / reference files"><input type="file" multiple onChange={addReferenceFiles}/>{form.referenceFiles.length > 0 && <span className="selected-files">{form.referenceFiles.map(file => file.name).join(', ')}</span>}<small className="muted small-text">Prototype stores selected file names and details.</small></Field>
        <Field label="Billing type"><select value={form.gstType} onChange={event => update('gstType', event.target.value)}><option>Non-GST</option><option>GST</option></select></Field>
        <Field className="full" label="Job notes"><textarea rows="3" value={form.notes} onChange={event => update('notes', event.target.value)} placeholder="Production requirements, colour details, delivery notes"/></Field>
      </div></div>
      <div className="form-section"><h2><span className="job-create-section-icon"><Printer size={17}/></span>Printer assignment</h2><div className="field-grid">
        <Field label={<>Printer <span className="required">*</span></>} error={errors.printer}><select value={form.printer} onChange={event => update('printer', event.target.value)}><option value="">Select printer</option>{state.printers.filter(printer => printer.active).map(printer => <option key={printer.id}>{printer.name}</option>)}</select></Field>
        <Field label={<>Assign Operator <span className="required">*</span></>} error={errors.operatorId}><select value={form.operatorId} onChange={event => update('operatorId', event.target.value)}><option value="">Select printing operator</option>{state.users.filter(user => user.role === 'Printing Operator' && user.active).map(user => <option key={user.id} value={user.id}>{user.name}{user.email ? ` · ${user.email}` : ''}</option>)}</select></Field>
      </div><p className="info-note">The job is saved directly as <strong>Assigned</strong> and appears in the selected operator’s dashboard.</p></div>
      {owner && <div className="form-section"><h2><span className="job-create-section-icon"><Receipt size={17}/></span>Pricing <BadgeText/></h2><div className="field-grid">
        <Field label="Base price (₹)" type="number" min="0" value={form.basePrice} onChange={event => update('basePrice', event.target.value)}/>
        <div className="addon-heading"><strong>Add-on price lines</strong><Button type="button" onClick={addAddon}><Plus size={14}/> Add line</Button></div>
        {form.addonPrices.map((line, index) => <div className="addon-line" key={`addon-${index}`}><input aria-label="Add-on name" placeholder="Lamination, Board, Cutting..." value={line.name} onChange={event => updateAddon(index, 'name', event.target.value)}/><input aria-label="Add-on price" type="number" min="0" placeholder="₹ amount" value={line.amount} onChange={event => updateAddon(index, 'amount', event.target.value)}/><button type="button" className="icon-btn danger" aria-label="Remove add-on" onClick={() => update('addonPrices', form.addonPrices.filter((_, i) => i !== index))}><Trash2 size={16}/></button></div>)}
        <div className="price-total">Calculated total <strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(total)}</strong></div>
      </div></div>}
      <div className="form-footer"><Button type="button" onClick={() => navigate('/jobs')}>Cancel</Button><Button type="submit" variant="primary">Create job</Button></div>
    </form>
    {addCustomer && <Modal title="Add customer" description="Customer Type is detected automatically from a validated mobile number." onClose={() => setAddCustomer(false)}>
      <form className="form-stack" onSubmit={saveCustomer} noValidate>
        <Field label={<>Customer / business name <span className="required">*</span></>} required value={customerForm.name} onChange={event => setCustomerForm(previous => ({ ...previous, name: event.target.value }))} error={customerErrors.name}/>
        <Field label={<>Mobile number <span className="required">*</span></>} type="tel" required value={customerForm.phone} onChange={event => updateCustomerPhone(event.target.value)} error={customerErrors.phone}/>
        {isValidPhone(customerForm.phone) && <div className="customer-type-preview">
          <span>Customer Type</span>
          <span className={`badge ${matchedCustomer ? 'green' : 'blue'}`}>{matchedCustomer ? 'Regular Customer' : 'One-Time Customer'}</span>
          {matchedCustomer ? <div className="existing-customer-details">
            <strong>Existing customer found</strong>
            <span>Name: {matchedCustomer.name}</span>
            <span>Mobile: {matchedCustomer.phone}</span>
            <span>Address: {matchedCustomer.address || '—'}</span>
            <span>GSTIN: {matchedCustomer.gstin || '—'}</span>
            <small>Use the button below to select this existing customer for the job.</small>
          </div> : <small>New mobile number; a one-time customer record can be created.</small>}
        </div>}
        <Field label="GSTIN (optional)" value={customerForm.gstin} onChange={event => setCustomerForm(previous => ({ ...previous, gstin: event.target.value.toUpperCase() }))}/>
        <Field label="Address" value={customerForm.address} onChange={event => setCustomerForm(previous => ({ ...previous, address: event.target.value }))}/>
        <div className="modal-actions">
          <Button type="button" onClick={() => setAddCustomer(false)}>Cancel</Button>
          <Button variant="primary" type="submit">{matchedCustomer ? 'Use existing customer' : 'Add customer and select'}</Button>
        </div>
      </form>
    </Modal>}
  </div>;
}

function BadgeText() {
  return <span className="owner-only-label">Super Admin only</span>;
}
