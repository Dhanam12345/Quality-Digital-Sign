import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity, BarChart3, BookOpen, CalendarClock, ClipboardList, LayoutDashboard,
  Menu, Package, Printer, Receipt, Search, Settings, ShieldCheck, Truck, Users, X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { canViewFinancials } from '../utils/permissions';
import { AccessRestricted } from '../app/FinancialGate';

const navigation = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, roles: ['Super Admin', 'Admin', 'Printing Operator', 'Delivery Staff'] },
  { label: 'Jobs', to: '/jobs', icon: ClipboardList, roles: ['Super Admin', 'Admin', 'Printing Operator', 'Delivery Staff'] },
  { label: 'Track Job', to: '/track', icon: Search, roles: ['Super Admin', 'Admin', 'Printing Operator', 'Delivery Staff'] },
  { label: 'Customers', to: '/customers', icon: Users, roles: ['Super Admin', 'Admin'] },
  { label: 'Inventory', to: '/inventory', icon: Package, roles: ['Super Admin', 'Admin'] },
  { label: 'Delivery', to: '/delivery', icon: Truck, roles: ['Super Admin', 'Admin', 'Delivery Staff'] },
  { label: 'Billing', to: '/billing', icon: Receipt, roles: ['Super Admin'] },
  { label: 'Periodic Billing', to: '/periodic', icon: CalendarClock, roles: ['Super Admin'] },
  { label: 'Tally / Ledger', to: '/tally', icon: BookOpen, roles: ['Super Admin'] },
  { label: 'Printer Performance', to: '/printers', icon: Printer, roles: ['Super Admin', 'Admin'] },
  { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['Super Admin', 'Admin'] },
  { label: 'Users & Roles', to: '/users', icon: ShieldCheck, roles: ['Super Admin'] },
  { label: 'Audit Log', to: '/audit', icon: Activity, roles: ['Super Admin'] },
  { label: 'Settings', to: '/settings', icon: Settings, roles: ['Super Admin'] }
];

export default function Layout() {
  const { state, dispatch, setToast } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const visibleNavigation = navigation.filter(item => item.roles.includes(state.role));
  const activeUser = state.users.find(user => user.id === state.currentUserId);
  const resetDemo = () => {
    if (!window.confirm('Reset all demo data to its original state?')) return;
    dispatch({ type: 'RESET' });
    navigate('/');
    setToast('Demo data reset');
  };

  return <div className="app-shell">
    {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark">Q</div><div><b>Quality Digital Signs</b><small>TRIPLICANE · CHENNAI</small></div><button className="mobile-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={18}/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav aria-label="Main navigation">
        {visibleNavigation.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
          <Icon size={18}/><span>{state.role === 'Printing Operator' && to === '/jobs' ? 'My Jobs' : label}</span>
        </NavLink>)}
      </nav>
      <div className="side-bottom"><div className="machine-card"><Printer size={23}/><b>Print. Design. Deliver.</b><small>All jobs, one workspace.</small></div><div className="side-foot">Prototype · Mock data</div></div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="crumb"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={19}/></button><span>Quality Digital Signs</span><b>/</b><strong>{activeUser?.name || state.role}</strong></div>
        <div className="top-actions">
          <span className="badge blue">{state.role}</span>
          <button className="btn outline small" onClick={() => { dispatch({ type: 'LOGOUT' }); navigate('/login'); }}>Log out</button>
          <div className="avatar" aria-label={`Signed in as ${activeUser?.name || state.role}`}>{(activeUser?.name || state.role).slice(0, 1)}</div>
        </div>
      </header>
      <section className="demo-banner"><span><strong>Prototype – mock data</strong><small> Changes are saved only in this browser.</small></span>{state.role === 'Super Admin' && <button className="btn outline small" onClick={resetDemo}>Reset demo data</button>}</section>
      <div className="content"><Outlet/><footer className="footer"><span>© {new Date().getFullYear()} Quality Digital Signs · Prototype</span><span>XeniaMobi and flexiPRINT coexist independently · No integration</span></footer></div>
    </main>
  </div>;
}

export function RestrictedForRole() {
  const { state } = useApp();
  return canViewFinancials(state.role) ? <AccessRestricted/> : <AccessRestricted/>;
}
