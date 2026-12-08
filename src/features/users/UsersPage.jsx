import React from 'react';
import { useApp } from '../../context/AppContext';
import { Badge, DataTable, PageHeader, Panel } from '../../components/UI';

export default function UsersPage() {
  const { state, dispatch, setToast } = useApp();
  const toggle = user => {
    dispatch({ type: 'TOGGLE_USER', userId: user.id });
    setToast(`${user.name} ${user.active ? 'deactivated' : 'activated'}.`);
  };
  const columns = [
    { key: 'name', label: 'User' }, { key: 'email', label: 'Email', render: user => user.email || '—' }, { key: 'role', label: 'Role' },
    { key: 'access', label: 'Access summary', render: user => user.role === 'Super Admin' ? 'All modules, billing and financials' : user.role === 'Admin' ? 'Jobs, customers, inventory and operations; no financial data' : user.role === 'Printing Operator' ? 'Jobs assigned to this operator only' : 'Completed jobs and delivery actions' },
    { key: 'active', label: 'Status', render: user => <button className="status-toggle" onClick={() => toggle(user)} aria-label={`${user.active ? 'Deactivate' : 'Activate'} ${user.name}`}><Badge tone={user.active ? 'green' : 'red'}>{user.active ? 'Active' : 'Inactive'}</Badge></button> }
  ];
  return <>
    <PageHeader title="Users & roles" description="Demo accounts and their access boundaries."/>
    <Panel title="Access matrix" description="Financial visibility is hard-restricted at the selector and route levels."><DataTable columns={columns} rows={state.users}/><p className="security-note">Price and financial values are available only in the Super Admin role. Non-owner job selectors remove price fields before rendering.</p></Panel>
  </>;
}
