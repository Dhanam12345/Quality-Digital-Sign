import React, { useMemo, useState } from 'react';
import { BadgeCheck, Check, CheckCircle2, ClipboardList, PackageCheck, Printer, Sparkles, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { selectJobsForRole } from '../../utils/permissions';
import { formatDateTime } from '../../utils/format';
import { PageHeader, Panel, StatusBadge, EmptyState } from '../../components/UI';

const TRACKING_STAGES = [
  { title: 'Job Created', icon: ClipboardList },
  { title: 'Accepted', icon: BadgeCheck },
  { title: 'Processing', icon: Printer },
  { title: 'Finishing', icon: Sparkles },
  { title: 'Completed', icon: CheckCircle2 },
  { title: 'Delivered', icon: PackageCheck }
];

function currentStageIndex(status) {
  if (status === 'Job Entered') return 0;
  if (['Assigned', 'Rejected', 'Accepted'].includes(status)) return 1;
  if (status === 'Processing') return 2;
  if (status === 'Finishing') return 3;
  if (status === 'Completed') return 4;
  if (['Delivered', 'Delivery Pending', 'Delivery Failed', 'Rescheduled'].includes(status)) return 5;
  return 0;
}

function stageDescription(stageIndex, job, timestamps) {
  if (stageIndex === 0) return `Job details for ${job.customer} were recorded and added to the production queue.`;
  if (stageIndex === 1) {
    if (timestamps.accepted) return `Accepted by ${job.acceptedBy || 'the assigned operator'}.`;
    if (job.status === 'Rejected') return 'Reassignment is required before this job can be accepted.';
    if (job.status === 'Assigned') return `Assigned to ${job.operator || 'an operator'} and waiting for acceptance.`;
    return 'Waiting for the assigned operator to accept this job.';
  }
  if (stageIndex === 2) {
    return timestamps.processing
      ? `Production started${job.printer ? ` on ${job.printer}` : ''}.`
      : 'Printing begins after the job is accepted.';
  }
  if (stageIndex === 3) {
    return timestamps.finishing
      ? 'Print finishing and preparation are underway.'
      : 'Finishing follows the production run.';
  }
  if (stageIndex === 4) {
    return timestamps.completed
      ? 'Production is complete and the job is ready for delivery.'
      : 'The finished job will be ready for delivery after production.';
  }
  if (job.status === 'Delivered') return `Delivery confirmed${job.receivedBy ? ` to ${job.receivedBy}` : ''}.`;
  if (['Delivery Failed', 'Rescheduled'].includes(job.status)) {
    return `Last delivery attempt was ${job.status.toLowerCase()}${job.rescheduledDate ? ` for ${job.rescheduledDate}` : ''}.`;
  }
  if (job.status === 'Delivery Pending' || job.deliveryStatus === 'Delivery Pending') {
    return 'Production is complete and delivery is pending.';
  }
  return 'Delivery will be recorded after production is complete.';
}

export default function TrackJobPage() {
  const { state } = useApp();
  const operator = state.users.find(user => user.id === state.operatorId);
  const jobs = useMemo(() => selectJobsForRole(state.jobs, state.role, operator), [state.jobs, state.role, operator]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const matches = jobs.filter(job => `${job.id} ${job.customer}`.toLowerCase().includes(search.toLowerCase()));
  const selected = jobs.find(job => job.id === selectedId) || matches[0];
  const activeIndex = selected ? currentStageIndex(selected.status) : -1;
  const jobEvents = selected ? state.auditLog.filter(entry => entry.jobId === selected.id) : [];
  const statusTimestamp = status => jobEvents.find(entry => entry.type === 'status' && entry.to === status)?.timestamp || '';
  const deliveryEvent = jobEvents.find(entry => entry.type === 'delivery'
    && ['Delivered', 'Delivery Failed', 'Rescheduled'].includes(entry.to));
  const timestamps = selected ? {
    accepted: selected.acceptedAt || statusTimestamp('Accepted'),
    processing: statusTimestamp('Processing'),
    finishing: statusTimestamp('Finishing'),
    completed: selected.completedAt || statusTimestamp('Completed'),
    delivered: selected.deliveredAt || statusTimestamp('Delivered') || deliveryEvent?.timestamp || ''
  } : {};
  const stageTimestamps = selected ? [
    selected.createdAt,
    timestamps.accepted,
    timestamps.processing,
    timestamps.finishing,
    timestamps.completed,
    timestamps.delivered
  ] : [];

  return <>
    <PageHeader title="Track a job" description="Search by customer name or Job ID for a live status update."/>
    <div className="track-layout">
      <Panel title="Find job" description={`${jobs.length} jobs available to this role.`}>
        <label className="search-box"><Search size={16}/><span className="sr-only">Search customer name or Job ID</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Customer name or Job ID"/></label>
        <div className="track-results">{matches.map(job => <button key={job.id} className={`track-result ${selected?.id === job.id ? 'chosen' : ''}`} onClick={() => setSelectedId(job.id)}><span><strong>{job.id}</strong><small>{job.customer} · {job.product}</small></span><StatusBadge status={job.status}/></button>)}</div>
      </Panel>
      <Panel title={selected?.id || 'Job progress'} description={selected ? `${selected.customer} · ${selected.product}` : 'Select a job to view progress.'}>
        {!selected ? <EmptyState title="No matching jobs."/> : <>
          <ol className="job-tracking-timeline">
            {TRACKING_STAGES.map((stage, index) => {
              const stageState = index < activeIndex ? 'complete' : index === activeIndex ? 'active' : 'pending';
              const StageIcon = stage.icon;
              const timestamp = stageTimestamps[index];
              return <li className={`job-tracking-step is-${stageState}`} key={stage.title}>
                <span className="job-tracking-marker" aria-hidden="true">
                  {stageState === 'complete' ? <Check size={17}/> : <StageIcon size={17}/>}
                </span>
                <div className="job-tracking-step-content">
                  <div className="job-tracking-step-heading">
                    <strong>{stage.title}</strong>
                    <span className={`job-tracking-state-label ${stageState}`}>
                      {stageState === 'complete' ? 'Complete' : stageState === 'active' ? 'Current' : 'Upcoming'}
                    </span>
                  </div>
                  <time>{timestamp ? formatDateTime(timestamp) : stageState === 'pending' ? 'Not started' : stageState === 'active' ? 'Awaiting update' : 'Completed'}</time>
                  <p>{stageDescription(index, selected, timestamps)}</p>
                </div>
              </li>;
            })}
          </ol>
          <p className="muted">Current status: <StatusBadge status={selected.status}/></p>
        </>}
      </Panel>
    </div>
  </>;
}
