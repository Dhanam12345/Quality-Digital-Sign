import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDateTime, money } from '../../utils/format';
import { Badge, PageHeader, Panel } from '../../components/UI';

export default function AuditPage() {
  const { state } = useApp();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const rows = state.auditLog.filter(entry => `${entry.jobId} ${entry.user} ${entry.role}`.toLowerCase().includes(search.toLowerCase()) && (!type || entry.type === type));
  return <>
    <PageHeader title="Audit log" description="Status changes and pricing edits recorded with actor and timestamp."/>
    <Panel title="Activity history" description={`${rows.length} entries match your filters.`}>
      <div className="filter-grid"><label className="field">Search job / user<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Job ID or user"/></label><label className="field">Activity type<select value={type} onChange={event => setType(event.target.value)}><option value="">All activity</option><option value="status">Status changes</option><option value="price">Price edits</option></select></label></div>
      {!rows.length ? <div className="empty-state">No audit entries found.</div> : <div className="table-wrap"><table><thead><tr><th>Timestamp</th><th>Job ID</th><th>Activity</th><th>Change</th><th>User</th><th>Role</th></tr></thead><tbody>{rows.map(entry => <tr key={entry.id}><td>{formatDateTime(entry.timestamp)}</td><td>{entry.jobId}</td><td><Badge>{entry.type === 'price' ? 'Price edit' : 'Status change'}</Badge></td><td>{entry.type === 'price' ? <><div>Base: {money(entry.from)} → {money(entry.to)}</div>{entry.oldAddons?.length > 0 && <small className="cell-sub">Add-ons: {entry.oldAddons.map(line => `${line.name} ${money(line.amount)}`).join(', ')} → {entry.newAddons.map(line => `${line.name} ${money(line.amount)}`).join(', ') || 'none'}</small>}</> : `${entry.from} → ${entry.to}`}</td><td>{entry.user}</td><td>{entry.role}</td></tr>)}</tbody></table></div>}
    </Panel>
  </>;
}
