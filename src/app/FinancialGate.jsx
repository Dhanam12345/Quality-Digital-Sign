import React from 'react';
import { Navigate } from 'react-router-dom';
import { canViewFinancials } from '../utils/permissions';

export function FinancialGate({ role, children }) {
  if (!canViewFinancials(role)) return <Navigate to="/restricted" replace />;
  return children;
}

export function AccessRestricted() {
  return <section className="panel denied"><h1>Access restricted</h1><p>Your account does not have permission to access this area.</p></section>;
}
