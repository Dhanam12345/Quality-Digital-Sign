import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Printer as PrinterIcon } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { canTransition, canViewFinancials, selectJobsForRole } from '../../utils/permissions';
import { formatDate, formatDateTime, money, STATUSES } from '../../utils/format';
import { Badge, Button, Field, Modal, PageHeader, Panel, StatusBadge, Timeline, WhatsAppButton } from '../../components/UI';
import { getCustomerType } from '../../utils/customerType';

export default function JobDetailPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const { state, dispatch, setToast } = useApp();
  const operator = state.users.find(user => user.id === state.operatorId);
  const jobs = useMemo(() => selectJobsForRole(state.jobs, state.role, operator), [state.jobs, state.role, operator]);
  const job = jobs.find(item => item.id === jobId);
  const fullJob = canViewFinancials(state.role) ? state.jobs.find(item => item.id === jobId) : null;
  const [printer, setPrinter] = useState(job?.printer || '');
  const [assignedOperatorId, setAssignedOperatorId] = useState(job?.operatorId || '');
  const [priceForm, setPriceForm] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState('');
  const [deliveryModal, setDeliveryModal] = useState(false);
  const [deliveryOutcome, setDeliveryOutcome] = useState('Successfully Delivered');
  const [receivedBy, setReceivedBy] = useState('');
  const [deliveryRemarks, setDeliveryRemarks] = useState('');
  const [rescheduledDate, setRescheduledDate] = useState('');
  useEffect(() => {
    setPrinter(job?.printer || '');
    setAssignedOperatorId(job?.operatorId || '');
  }, [jobId, job?.printer, job?.operatorId]);
  if (!job) return <Panel title="Job unavailable"><p>This job is not available for the selected demo role.</p><Link to="/jobs">Back to jobs</Link></Panel>;

  const customer = state.customers.find(item => item.id === job.customerId);
  const customerType = customer ? getCustomerType(customer, state.jobs, state.customers) : 'One-Time Customer';
  const history = state.auditLog.filter(entry => entry.jobId === job.id
    && (canViewFinancials(state.role) || entry.type === 'status' || entry.type === 'delivery'));
  const transitionOptions = STATUSES.filter(status => status !== job.status
    && job.status !== 'Rejected'
    && !(['Rejected', 'Job Entered'].includes(job.status) && status === 'Assigned')
    && !(state.role === 'Printing Operator' && job.status === 'Assigned' && status === 'Accepted')
    && !(['Super Admin', 'Admin', 'Delivery Staff'].includes(state.role) && status === 'Delivered')
    && canTransition(state.role, job, status, operator));
  const priceTotal = canViewFinancials(state.role) ? Number(fullJob?.basePrice || 0) + (fullJob?.addonPrices || []).reduce((sum, line) => sum + Number(line.amount || 0), 0) : 0;

  const transition = (nextStatus, confirmed = false) => {
    if (!canTransition(state.role, job, nextStatus, operator)) {
      setToast('Your role cannot make that status change.');
      return;
    }
    if (!confirmed && !window.confirm(`Confirm moving ${job.id} to ${nextStatus}?`)) return;
    dispatch({ type: 'TRANSITION_JOB', jobId: job.id, to: nextStatus, user: operator?.name || (state.role === 'Super Admin' ? 'Dhana' : 'Priya'), role: state.role });
    if (state.settings.whatsappMode === 'Auto-on-status-change' && customer?.phone) {
      const message = `Hi ${customer.name}, your job ${job.id} is now ${nextStatus}.`;
      window.open(`https://wa.me/${customer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    }
    setToast(`${job.id} moved to ${nextStatus}`);
    if (nextStatus === 'Delivered' && state.role === 'Delivery Staff') navigate('/delivery');
  };

  const assign = event => {
    event.preventDefault();
    const assignedUser = state.users.find(user => user.id === assignedOperatorId && user.role === 'Printing Operator' && user.active);
    if (!printer || !assignedUser) {
      setToast('Choose a printer and an active printing operator before assigning this job.');
      return;
    }
    dispatch({
      type: 'ASSIGN_JOB',
      jobId: job.id,
      printer,
      operatorId: assignedUser.id,
      user: state.role === 'Super Admin' ? 'Dhana' : 'Priya'
    });
    setToast(`${job.id} assigned to ${assignedUser.name}.`);
  };

  const acceptJob = () => {
    if (window.confirm('Are you sure you want to accept this job?')) transition('Accepted', true);
  };

  const confirmDeliveryOutcome = event => {
    event.preventDefault();
    if (deliveryOutcome === 'Successfully Delivered' && !receivedBy.trim()) {
      setToast('Enter the receiver name before confirming delivery.');
      return;
    }
    if (deliveryOutcome === 'Rescheduled' && !rescheduledDate) {
      setToast('Select a new delivery date.');
      return;
    }
    dispatch({
      type: 'DELIVERY_OUTCOME',
      jobId: job.id,
      outcome: deliveryOutcome,
      receivedBy,
      remarks: deliveryRemarks,
      rescheduledDate
    });
    setDeliveryModal(false);
    setReceivedBy('');
    setDeliveryRemarks('');
    setRescheduledDate('');
    setToast(`${job.id} updated to ${deliveryOutcome === 'Successfully Delivered' ? 'Delivered' : deliveryOutcome === 'Customer Not Available' ? 'Delivery Failed' : 'Rescheduled'}.`);
  };

  const retryDelivery = () => {
    dispatch({ type: 'DELIVERY_OUTCOME', jobId: job.id, outcome: 'Retry' });
    setToast(`${job.id} moved back to Delivery Pending.`);
  };

  const rejectJob = event => {
    event.preventDefault();
    if (!rejectionReason.trim()) {
      setRejectionError('Enter a reason so Admin can review and reassign this job.');
      return;
    }
    dispatch({ type: 'REJECT_JOB', jobId: job.id, reason: rejectionReason });
    setRejecting(false);
    setRejectionReason('');
    setRejectionError('');
    setToast(`${job.id} rejected and returned to Admin for reassignment.`);
  };

  const savePrice = event => {
    event.preventDefault();
    dispatch({ type: 'EDIT_JOB_PRICE', jobId: job.id, basePrice: priceForm.basePrice, addonPrices: priceForm.addonPrices, user: 'Dhana', role: state.role });
    setPriceForm(null);
    setToast('Price changes saved and added to the audit log.');
  };

  return <>
    <PageHeader title={job.id} description={`${job.customer} · ${job.product}`} actions={<Button onClick={() => navigate(-1)}><ArrowLeft size={15}/> Back</Button>}/>
    <div className="detail-grid">
      <Panel title="Job information" description="Current production details.">
        <div className="job-facts">
          <Fact label="Status"><StatusBadge status={job.status}/></Fact>
          <Fact label="Customer">{job.customer}</Fact>
          <Fact label="Contact">{customer?.phone || '—'}</Fact>
          <Fact label="Customer address">{customer?.address || '—'}</Fact>
          <Fact label="GSTIN">{customer?.gstin || '—'}</Fact>
          <Fact label="Product">{job.product}</Fact>
          <Fact label="Material">{job.material || job.product || '—'}</Fact>
          <Fact label="Width">{job.width} {job.unit}</Fact>
          <Fact label="Height">{job.height} {job.unit}</Fact>
          <Fact label="Quantity">{job.qty}</Fact>
          <Fact label="Customer Type"><Badge tone={customerType === 'Regular Customer' ? 'green' : 'blue'}>{customerType}</Badge></Fact>
          <Fact label="Priority"><Badge tone={job.priority === 'Urgent' || job.priority === 'High' ? 'orange' : 'neutral'}>{job.priority || 'Normal'}</Badge></Fact>
          <Fact label="Printer">{job.printer || 'Not assigned'}</Fact>
          <Fact label="Operator">{job.operator || 'Unassigned'}</Fact>
          {job.acceptedAt && <Fact label="Accepted by">{job.acceptedBy}{job.acceptedByEmail ? ` · ${job.acceptedByEmail}` : ''} · {formatDateTime(job.acceptedAt)}</Fact>}
          {job.rejectedAt && <Fact label={job.status === 'Rejected' ? 'Rejected by' : 'Last rejected by'}>{job.rejectedBy}{job.rejectedByEmail ? ` · ${job.rejectedByEmail}` : ''} · {formatDateTime(job.rejectedAt)}</Fact>}
          {job.rejectionReason && <Fact label={job.status === 'Rejected' ? 'Rejection reason' : 'Previous rejection reason'}>{job.rejectionReason}</Fact>}
          {job.receivedBy && <Fact label="Received By">{job.receivedBy}</Fact>}
          {job.deliveredAt && <Fact label="Delivered at">{formatDateTime(job.deliveredAt)}</Fact>}
          {job.rescheduledDate && <Fact label="Rescheduled date">{formatDate(job.rescheduledDate)}</Fact>}
          {job.deliveryRemarks && <Fact label="Delivery remarks">{job.deliveryRemarks}</Fact>}
          <Fact label="Due date">{formatDate(job.dueDate)}</Fact>
          <Fact label="Billing type"><Badge>{job.gstType}</Badge></Fact>
          <Fact label="Artwork">{job.artwork || '—'}</Fact>
          <Fact label="Design / reference files"><ReferenceFiles files={job.referenceFiles} fallback={job.artwork}/></Fact>
          <Fact label="Finishing">{job.details?.join(', ') || 'None'}</Fact>
          <Fact label="Created">{formatDateTime(job.createdAt)}</Fact>
          <Fact label="Notes">{job.notes || '—'}</Fact>
        </div>
        <div className="action-row">
          {state.role === 'Printing Operator' && job.status === 'Assigned' && <><Button variant="primary" onClick={acceptJob}>Accept Job <Check size={15}/></Button><Button onClick={() => { setRejecting(true); setRejectionError(''); }}>Reject Job</Button></>}
          {['Admin', 'Delivery Staff'].includes(state.role) && ['Delivery Pending', 'Delivery Failed', 'Rescheduled'].includes(job.deliveryStatus) && <Button variant="primary" onClick={() => setDeliveryModal(true)}>Update delivery <Check size={15}/></Button>}
          {['Admin', 'Delivery Staff'].includes(state.role) && ['Delivery Failed', 'Rescheduled'].includes(job.deliveryStatus) && <Button onClick={retryDelivery}>Retry Delivery</Button>}
          {transitionOptions.map(status => <Button key={status} variant="primary" onClick={() => transition(status)}>{status === 'Delivered' ? 'Mark delivered' : `Move to ${status}`} <Check size={15}/></Button>)}
          <WhatsAppButton customer={customer} job={job} setToast={setToast}/>
        </div>
        {rejecting && <Modal title="Reject job" description="Provide a reason for Admin to review and reassign this job." onClose={() => setRejecting(false)}><form className="form-stack" onSubmit={rejectJob}><label className="field">Rejection reason <textarea rows="4" value={rejectionReason} onChange={event => { setRejectionReason(event.target.value); setRejectionError(''); }} placeholder="Explain why this job cannot be accepted."/></label>{rejectionError && <p className="field-error" role="alert">{rejectionError}</p>}<div className="modal-actions"><Button type="button" onClick={() => setRejecting(false)}>Cancel</Button><Button type="submit" variant="primary">Confirm rejection</Button></div></form></Modal>}
      </Panel>
      <div className="stack">
        {['Job Entered', 'Rejected'].includes(job.status) && ['Super Admin', 'Admin'].includes(state.role) && <Panel title={job.status === 'Rejected' ? 'Reassign job' : 'Assign job'} description={job.status === 'Rejected' ? 'Choose a different operator to return this job to production.' : 'Assign a printer and operator to start this job.'}>
          <form className="form-stack" onSubmit={assign}>
            <Field label="Printer"><select value={printer} onChange={event => setPrinter(event.target.value)}><option value="">Select printer</option>{state.printers.map(item => <option key={item.id}>{item.name}</option>)}</select></Field>
            <Field label="Assign Operator"><select value={assignedOperatorId} onChange={event => setAssignedOperatorId(event.target.value)}><option value="">Select printing operator</option>{state.users.filter(user => user.role === 'Printing Operator' && user.active && (job.status !== 'Rejected' || user.id !== job.lastAssignedOperatorId)).map(user => <option key={user.id} value={user.id}>{user.name}{user.email ? ` · ${user.email}` : ''}</option>)}</select></Field>
            <Button type="submit" variant="primary">{job.status === 'Rejected' ? 'Reassign operator' : 'Confirm assignment'}</Button>
          </form>
        </Panel>}
        {['Super Admin', 'Admin'].includes(state.role) && <Panel title="Assignment history" description="Operator assignments and reassignment events."><AssignmentHistory history={job.assignmentHistory || []}/></Panel>}
        {canViewFinancials(state.role) && <Panel title="Pricing" description="Visible to Super Admin only.">
          <div className="price-lines"><span>Base price <strong>{money(fullJob.basePrice)}</strong></span>{fullJob.addonPrices?.map((line, index) => <span key={index}>{line.name} <strong>{money(line.amount)}</strong></span>)}<span className="grand-total">Total <strong>{money(priceTotal)}</strong></span></div>
          <Button className="compact-top" onClick={() => setPriceForm({ basePrice: fullJob.basePrice, addonPrices: [...(fullJob.addonPrices || [])] })}>Edit pricing</Button>
        </Panel>}
        <Panel title="Status timeline" description="Audit trail with user and timestamp."><Timeline entries={history}/></Panel>
      </div>
    </div>
    {deliveryModal && <Modal title="Delivery confirmation" description="Select the delivery outcome and complete the required details." onClose={() => setDeliveryModal(false)}>
      <form className="form-stack" onSubmit={confirmDeliveryOutcome}>
        <Field label="Delivery outcome"><select value={deliveryOutcome} onChange={event => setDeliveryOutcome(event.target.value)}><option>Successfully Delivered</option><option>Customer Not Available</option><option>Rescheduled</option></select></Field>
        {deliveryOutcome === 'Successfully Delivered' && <>
          <Field label="Received By" required value={receivedBy} onChange={event => setReceivedBy(event.target.value)} placeholder="Receiver's name"/>
          <div className="fact"><small>Delivery date and time</small><strong>{formatDateTime(new Date().toISOString())}</strong></div>
        </>}
        {deliveryOutcome === 'Rescheduled' && <Field label="New delivery date" type="date" min={new Date().toISOString().slice(0, 10)} required value={rescheduledDate} onChange={event => setRescheduledDate(event.target.value)}/>}
        <Field label="Remarks">{deliveryOutcome === 'Customer Not Available'
          ? <textarea rows="3" required value={deliveryRemarks} onChange={event => setDeliveryRemarks(event.target.value)} placeholder="Reason customer was not available"/>
          : <textarea rows="3" value={deliveryRemarks} onChange={event => setDeliveryRemarks(event.target.value)} placeholder="Optional delivery remarks"/>}</Field>
        <div className="modal-actions"><Button type="button" onClick={() => setDeliveryModal(false)}>Cancel</Button><Button type="submit" variant="primary">{deliveryOutcome === 'Successfully Delivered' ? 'Confirm Delivery' : deliveryOutcome === 'Customer Not Available' ? 'Mark Delivery Failed' : 'Confirm Reschedule'}</Button></div>
      </form>
    </Modal>}
    {canViewFinancials(state.role) && priceForm && <Modal title="Edit job pricing" description="Price edits are written to the audit log." onClose={() => setPriceForm(null)}><form className="form-stack" onSubmit={savePrice}><Field label="Base price (₹)" type="number" min="0" value={priceForm.basePrice} onChange={event => setPriceForm(previous => ({ ...previous, basePrice: event.target.value }))}/>{priceForm.addonPrices.map((line, index) => <div className="addon-line" key={index}><input aria-label="Add-on name" value={line.name} onChange={event => setPriceForm(previous => ({ ...previous, addonPrices: previous.addonPrices.map((item, i) => i === index ? { ...item, name: event.target.value } : item) }))}/><input aria-label="Add-on amount" type="number" min="0" value={line.amount} onChange={event => setPriceForm(previous => ({ ...previous, addonPrices: previous.addonPrices.map((item, i) => i === index ? { ...item, amount: event.target.value } : item) }))}/></div>)}<div className="modal-actions"><Button type="button" onClick={() => setPriceForm(null)}>Cancel</Button><Button type="submit" variant="primary">Save changes</Button></div></form></Modal>}
  </>;
}

function Fact({ label, children }) {
  return <div className="fact"><small>{label}</small><strong>{children}</strong></div>;
}

function ReferenceFiles({ files = [], fallback }) {
  if (!files.length) return <span>{fallback || 'No files attached'}</span>;
  return <ul className="attachment-list">{files.map((file, index) => <li key={`${file.name}-${index}`}>{file.name}<small>{file.size ? ` · ${Math.ceil(file.size / 1024)} KB` : ''}</small></li>)}</ul>;
}

function AssignmentHistory({ history }) {
  if (!history.length) return <p className="empty-inline">No operator assignments recorded.</p>;
  return <ol className="timeline">{history.map(entry => <li key={entry.id}><span className="timeline-dot"/><div>
    <strong>{entry.fromOperator ? `${entry.fromOperator} → ${entry.toOperator}` : `Assigned to ${entry.toOperator}`}</strong>
    <small>{entry.toOperatorEmail ? `${entry.toOperatorEmail} · ` : ''}Assigned by {entry.user} ({entry.role}) · {formatDateTime(entry.timestamp)}</small>
    {entry.reason && <small>Previous rejection: {entry.reason}</small>}
  </div></li>)}</ol>;
}
