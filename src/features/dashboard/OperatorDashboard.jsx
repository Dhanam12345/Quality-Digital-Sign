import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock3, History, PackageCheck, Printer, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { selectJobsForRole } from '../../utils/permissions';
import { formatDate, formatDateTime } from '../../utils/format';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '../../components/UI';

const sections = [
  { id: 'all', label: 'My Assigned Jobs', icon: Printer },
  { id: 'pending', label: 'Pending Acceptance', icon: Clock3 },
  { id: 'accepted', label: 'Accepted Jobs', icon: ShieldCheck },
  { id: 'processing', label: 'Processing Jobs', icon: Sparkles },
  { id: 'completed', label: 'Completed Jobs', icon: PackageCheck },
  { id: 'history', label: 'Job History', icon: History }
];

function inSection(job, section) {
  if (section === 'pending') return job.status === 'Assigned';
  if (section === 'accepted') return job.status === 'Accepted';
  if (section === 'processing') return ['Processing', 'Finishing'].includes(job.status);
  if (section === 'completed') return job.status === 'Completed';
  if (section === 'history') return ['Completed', 'Delivered'].includes(job.status);
  return true;
}

export default function OperatorDashboard() {
  const { state } = useApp();
  const [section, setSection] = useState('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const operator = state.users.find(user => user.id === state.currentUserId);
  const jobs = useMemo(() => selectJobsForRole(state.jobs, state.role, operator), [state.jobs, state.role, operator]);
  const sectionCounts = {
    all: jobs.length,
    pending: jobs.filter(job => inSection(job, 'pending')).length,
    accepted: jobs.filter(job => inSection(job, 'accepted')).length,
    processing: jobs.filter(job => inSection(job, 'processing')).length,
    completed: jobs.filter(job => inSection(job, 'completed')).length,
    history: jobs.filter(job => inSection(job, 'history')).length
  };
  const filteredJobs = jobs.filter(job => inSection(job, section)
    && (!statusFilter || job.status === statusFilter)
    && `${job.id} ${job.customer} ${job.product} ${job.notes || ''}`.toLowerCase().includes(search.toLowerCase()))
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
  const selectedLabel = sections.find(item => item.id === section)?.label;

  return <>
    <PageHeader eyebrow={`PRINTING OPERATOR · ${operator?.name || ''}`} title="My production dashboard" description="Review your assigned work and move each job forward only when you confirm it."/>
    <div className="operator-welcome"><div><span className="operator-welcome-icon"><Printer size={21}/></span><span><strong>Good to see you, {operator?.name || 'Operator'}</strong><small>Every job and action here belongs to your operator account.</small></span></div><span className="badge green">Operator workspace</span></div>
    <div className="metric-grid operator-metrics">
      {sections.map(item => <StatCard key={item.id} label={item.label} value={sectionCounts[item.id]} note={item.id === 'history' ? 'Jobs assigned to you' : 'Your jobs'} icon={item.icon} tone={item.id === 'pending' ? 'orange' : item.id === 'completed' ? 'green' : 'blue'} onClick={() => setSection(item.id)}/>)}
    </div>
    <Panel title={selectedLabel} description={section === 'history' ? 'Your assigned job history, including each current status.' : 'Search your jobs and open a card to review the full brief and available actions.'}>
      <div className="operator-filter-row">
        <label className="search-box"><Search size={16}/><span className="sr-only">Search my jobs</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search Job ID, customer, product or instructions"/></label>
        <label className="field">Status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">All statuses</option>{['Assigned', 'Accepted', 'Processing', 'Finishing', 'Completed', 'Delivered'].map(status => <option key={status}>{status}</option>)}</select></label>
      </div>
      <div className="operator-section-tabs" role="tablist" aria-label="My job sections">
        {sections.map(item => <button key={item.id} role="tab" aria-selected={section === item.id} className={section === item.id ? 'selected' : ''} onClick={() => setSection(item.id)}>{item.label}<span>{sectionCounts[item.id]}</span></button>)}
      </div>
      {filteredJobs.length ? <div className="operator-job-list">{filteredJobs.map(job => <article className="operator-job-card" key={job.id}>
        <div className="operator-job-heading"><div><strong>{job.id}</strong><small>{job.customer} · {job.product}</small></div><StatusBadge status={job.status}/></div>
        <div className="operator-job-grid">
          <span><small>Customer</small><strong>{job.customer}</strong></span>
          <span><small>Product</small><strong>{job.product}</strong></span>
          <span><small>Width</small><strong>{job.width} {job.unit}</strong></span>
          <span><small>Height</small><strong>{job.height} {job.unit}</strong></span>
          <span><small>Quantity</small><strong>{job.qty}</strong></span>
          <span><small>Due date</small><strong>{formatDate(job.dueDate)}</strong></span>
          <span className="operator-instructions"><small>Instructions</small><strong>{[job.notes, ...(job.details || [])].filter(Boolean).join(' · ') || 'No special instructions'}</strong></span>
          <span className="operator-designs"><small>Design files</small><strong>{job.referenceFiles?.length ? job.referenceFiles.map(file => file.name).join(', ') : job.artwork || 'No files attached'}</strong></span>
          {job.completedAt && <span><small>Completed</small><strong>{formatDateTime(job.completedAt)}</strong></span>}
        </div>
        <Link className="btn outline" to={`/jobs/${job.id}`}>Review job details</Link>
      </article>)}</div> : <EmptyState title="No jobs match this section." description="Try another status or clear your search."/>}
    </Panel>
  </>;
}
