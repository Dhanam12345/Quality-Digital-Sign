import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDate, money } from '../../utils/format';
import { getInvoiceBalance } from '../../utils/billing';
import { Button, DataTable, Field, Modal, PageHeader, Panel } from '../../components/UI';

export default function TallyPage() {
  const { state, dispatch, setToast } = useApp();
  const [partyId, setPartyId] = useState('');
  const [showEntry, setShowEntry] = useState(false);
  const [form, setForm] = useState({ partyId: '', type: 'Debit', amount: '', date: new Date().toISOString().slice(0, 10), note: '' });
  const entries = useMemo(() => state.ledgerEntries.filter(entry => !partyId || entry.partyId === partyId)
    .slice().sort((a, b) => new Date(a.date || a.timestamp) - new Date(b.date || b.timestamp))
    .reduce((rows, entry) => {
      const previousBalance = rows.length ? rows[rows.length - 1].balance : 0;
      const debit = Number(entry.debit || 0);
      const credit = Number(entry.credit || 0);
      rows.push({ ...entry, debit, credit, balance: previousBalance + debit - credit });
      return rows;
    }, []), [state.ledgerEntries, partyId]);
  const balances = state.customers.map(customer => ({
    ...customer,
    balance: state.ledgerEntries.filter(entry => entry.partyId === customer.id).reduce((sum, entry) => sum + Number(entry.debit || 0) - Number(entry.credit || 0), 0)
  }));
  const columns = [
    { key: 'date', label: 'Date', render: entry => formatDate(entry.date || entry.timestamp) }, { key: 'partyName', label: 'Party' },
    { key: 'type', label: 'Entry' }, { key: 'reference', label: 'Reference' }, { key: 'debit', label: 'Debit', render: entry => entry.debit ? money(entry.debit) : '—' },
    { key: 'credit', label: 'Credit', render: entry => entry.credit ? money(entry.credit) : '—' }, { key: 'balance', label: 'Running balance', render: entry => money(entry.balance) }
  ];
  const save = event => {
    event.preventDefault();
    const party = state.customers.find(customer => customer.id === form.partyId);
    if (!party || Number(form.amount) <= 0 || !form.date || !form.note.trim()) {
      setToast('Choose a party and enter amount, date, and note.');
      return;
    }
    const amount = Number(form.amount);
    dispatch({ type: 'ADD_LEDGER_ENTRY', entry: {
      partyId: party.id, partyName: party.name, type: `Manual ${form.type}`, reference: 'Manual entry',
      date: new Date(`${form.date}T12:00:00`).toISOString(), debit: form.type === 'Debit' ? amount : 0,
      credit: form.type === 'Credit' ? amount : 0, note: form.note.trim(), role: 'Super Admin', user: 'Dhana'
    } });
    setShowEntry(false);
    setForm({ partyId: '', type: 'Debit', amount: '', date: new Date().toISOString().slice(0, 10), note: '' });
    setToast('Ledger entry added.');
  };

  return <>
    <PageHeader title="Tally / B2B ledger" description="Party-wise running balance. Invoice and payment entries are added automatically." actions={<Button variant="primary" onClick={() => setShowEntry(true)}>Add manual entry</Button>}/>
    <div className="metric-grid compact">{balances.map(customer => <div className="metric-card" key={customer.id}><span className="metric-copy"><small>{customer.name}</small><strong>{money(customer.balance)}</strong><small>Current balance</small></span></div>)}</div>
    <Panel title="Ledger entries" description="Debit increases the outstanding balance; credit reduces it.">
      <label className="field ledger-party-filter">Party<select value={partyId} onChange={event => setPartyId(event.target.value)}><option value="">All parties</option>{state.customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
      <DataTable columns={columns} rows={entries.slice().reverse()}/>
    </Panel>
    <Panel title="Outstanding dues" description="Open invoice balance by party."><div className="table-wrap"><table><thead><tr><th>Party</th><th>Outstanding invoices</th><th>Balance due</th></tr></thead><tbody>{state.customers.map(customer => {
      const open = state.invoices.filter(invoice => invoice.customerId === customer.id && getInvoiceBalance(invoice) > 0);
      return <tr key={customer.id}><td>{customer.name}</td><td>{open.length}</td><td>{money(open.reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0))}</td></tr>;
    })}</tbody></table></div></Panel>
    {showEntry && <Modal title="Manual ledger entry" description="Record a non-job debit or credit for a customer party." onClose={() => setShowEntry(false)}>
      <form className="form-stack" onSubmit={save}><Field label="Party"><select value={form.partyId} onChange={event => setForm(previous => ({ ...previous, partyId: event.target.value }))}><option value="">Select customer / party</option>{state.customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></Field>
        <Field label="Entry type"><select value={form.type} onChange={event => setForm(previous => ({ ...previous, type: event.target.value }))}><option>Debit</option><option>Credit</option></select></Field>
        <Field label="Amount (₹)" type="number" min="0.01" value={form.amount} onChange={event => setForm(previous => ({ ...previous, amount: event.target.value }))}/>
        <Field label="Date" type="date" value={form.date} onChange={event => setForm(previous => ({ ...previous, date: event.target.value }))}/>
        <Field label="Note" value={form.note} onChange={event => setForm(previous => ({ ...previous, note: event.target.value }))}/>
        <div className="modal-actions"><Button type="button" onClick={() => setShowEntry(false)}>Cancel</Button><Button type="submit" variant="primary">Save entry</Button></div>
      </form>
    </Modal>}
  </>;
}
