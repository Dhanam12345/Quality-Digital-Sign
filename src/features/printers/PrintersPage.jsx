import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/format';
import { selectJobsForRole } from '../../utils/permissions';
import { PageHeader, Panel, EmptyState } from '../../components/UI';

const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export default function PrintersPage() {
  const { state } = useApp();
  const operator = state.users.find(user => user.id === state.operatorId);
  const jobs = useMemo(() => selectJobsForRole(state.jobs, state.role, operator), [state.jobs, state.role, operator]);
  const [period, setPeriod] = useState('month');
  const [from, setFrom] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const dateStart = period === 'week' ? new Date(Date.now() - 7 * 86400000) : period === 'month' ? new Date(new Date().getFullYear(), new Date().getMonth(), 1) : new Date(`${from}T00:00:00`);
  const dateEnd = period === 'custom' ? new Date(`${to}T23:59:59`) : new Date();
  const printerStats = state.printers.map(printer => {
    const completed = jobs.filter(job => job.printer === printer.name && ['Completed', 'Delivered'].includes(job.status) && job.completedAt
      && new Date(job.completedAt) >= dateStart && new Date(job.completedAt) <= dateEnd);
    const turnaround = completed.map(job => (new Date(job.completedAt) - new Date(job.createdAt)) / 86400000);
    const avg = turnaround.length ? turnaround.reduce((sum, days) => sum + days, 0) / turnaround.length : 0;
    const dayCounts = new Map();
    completed.forEach(job => {
      const day = new Date(job.completedAt).toISOString().slice(0, 10);
      dayCounts.set(day, (dayCounts.get(day) || 0) + 1);
    });
    const values = [...dayCounts.values()];
    const max = Math.max(1, ...values);
    const points = values.map((value, index) => `${values.length <= 1 ? 10 : 10 + index * 280 / (values.length - 1)},${78 - value * 60 / max}`).join(' ');
    return { ...printer, completed, avg, values, points };
  });

  return <>
    <PageHeader title="Printer performance" description="Computed from completed job timestamps."/>
    <Panel title="Reporting period" description="Choose a rolling week, calendar month, or custom date range.">
      <div className="filter-tabs">{[['week', 'Last 7 days'], ['month', 'This month'], ['custom', 'Custom']].map(([value, label]) => <button key={value} className={period === value ? 'selected' : ''} onClick={() => setPeriod(value)}>{label}</button>)}</div>
      {period === 'custom' && <div className="filter-grid"><label className="field">From<input type="date" value={from} onChange={event => setFrom(event.target.value)}/></label><label className="field">To<input type="date" value={to} onChange={event => setTo(event.target.value)}/></label></div>}
    </Panel>
    <div className="performance-grid">{printerStats.map(printer => <Panel key={printer.id} title={printer.name} description={printer.model}>
      <div className="performance-summary"><strong>{printer.completed.length}</strong><span>jobs completed</span><strong>{printer.avg.toFixed(1)} d</strong><span>average turnaround</span></div>
      {printer.values.length ? <svg className="jobs-chart" viewBox="0 0 300 90" role="img" aria-label={`${printer.name} jobs per day chart`}><polyline points={printer.points} fill="none" stroke="#2882e5" strokeWidth="3"/>{printer.points.split(' ').map((point, index) => { const [x, y] = point.split(','); return <circle key={index} cx={x} cy={y} r="4" fill="#2882e5"/>; })}</svg> : <EmptyState title="No completed jobs in this period."/>}
      <div className="printer-job-links">{printer.completed.slice(0, 5).map(job => <span key={job.id}>{job.id} · {formatDate(job.completedAt)}</span>)}</div>
    </Panel>)}</div>
  </>;
}
