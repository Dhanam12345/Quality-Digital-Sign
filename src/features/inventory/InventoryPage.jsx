import React, { useMemo, useState } from 'react';
import { Download, PackagePlus, PackageMinus, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime } from '../../utils/format';
import { readSpreadsheetRows } from '../../utils/spreadsheet';
import { Badge, Button, DataTable, Field, Modal, PageHeader, Panel } from '../../components/UI';

export default function InventoryPage() {
  const { state, dispatch, setToast } = useApp();
  const [search, setSearch] = useState('');
  const [movement, setMovement] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [moveForm, setMoveForm] = useState({ itemId: '', quantity: '', reference: '' });
  const [preview, setPreview] = useState([]);
  const [uploadError, setUploadError] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const filtered = state.inventory.filter(item => `${item.name} ${item.category}`.toLowerCase().includes(search.toLowerCase()));
  const transactions = state.stockTransactions;
  const lowCount = state.inventory.filter(item => item.balance <= item.reorderLevel).length;

  const itemColumns = [
    { key: 'name', label: 'Material', render: item => <><strong>{item.name}</strong><small className="cell-sub">{item.category}</small></> },
    { key: 'balance', label: 'Balance', render: item => `${item.balance} ${item.unit}` },
    { key: 'reorderLevel', label: 'Reorder at' },
    { key: 'stock', label: 'Status', render: item => item.balance <= item.reorderLevel ? <Badge tone="red">Low stock</Badge> : <Badge tone="green">In stock</Badge> }
  ];
  const txColumns = [
    { key: 'date', label: 'Date', render: tx => formatDateTime(tx.date) }, { key: 'itemName', label: 'Material' },
    { key: 'type', label: 'Movement' }, { key: 'quantity', label: 'Quantity' }, { key: 'reference', label: 'Reference' }
  ];

  const saveMovement = event => {
    event.preventDefault();
    const item = state.inventory.find(stock => stock.id === moveForm.itemId);
    const quantity = Number(moveForm.quantity);
    const isIn = movement === 'in';
    if (!item || quantity <= 0 || (!isIn && quantity > item.balance)) {
      setToast(!isIn && item && quantity > item.balance ? 'Stock out quantity cannot exceed the available balance.' : 'Enter a material and a quantity greater than zero.');
      return;
    }
    if (!isIn && !moveForm.reference.trim()) {
      setToast('Stock out must reference a Job ID.');
      return;
    }
    dispatch({ type: 'STOCK_MOVE', direction: movement, itemId: item.id, quantity, reference: moveForm.reference || 'Supplier receipt' });
    setMovement('');
    setMoveForm({ itemId: '', quantity: '', reference: '' });
    setToast(isIn ? 'Stock received.' : 'Stock consumed and linked to the job.');
  };

  const parseFile = async file => {
    if (!file) return;
    setLoadingPreview(true);
    try {
      const rows = await readSpreadsheetRows(file);
      const seenNames = new Set();
      setPreview(rows.map((row, index) => {
        const normalized = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase().replace(/[\s_-]/g, ''), value]));
        const item = { name: String(normalized.name || '').trim(), category: String(normalized.category || '').trim(), unit: String(normalized.unit || '').trim(), balance: Number(normalized.balance), reorderLevel: Number(normalized.reorderlevel) };
        const errors = [];
        if (!item.name) errors.push('Name is required');
        if (normalized.balance === '' || normalized.balance === undefined) errors.push('Balance is required');
        if (!Number.isFinite(item.balance) || item.balance < 0) errors.push('Balance must be zero or greater');
        if (normalized.reorderlevel === '' || normalized.reorderlevel === undefined) errors.push('Reorder level is required');
        if (!Number.isFinite(item.reorderLevel) || item.reorderLevel < 0) errors.push('Reorder level must be zero or greater');
        if (!item.unit) errors.push('Unit is required');
        const nameKey = item.name.toLowerCase();
        if (nameKey && seenNames.has(nameKey)) errors.push('Duplicate item name in this file');
        if (nameKey) seenNames.add(nameKey);
        return { ...item, rowNumber: index + 2, errors };
      }));
      setUploadError('');
    } catch (error) {
      console.error('Unable to parse the inventory upload.', error);
      setUploadError(error.message || 'This file could not be read. Use the CSV or Excel inventory template.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const validRows = useMemo(() => preview.filter(row => !row.errors.length), [preview]);
  const importRows = () => {
    if (!validRows.length) return;
    dispatch({ type: 'IMPORT_STOCK', rows: validRows });
    setToast(`${validRows.length} inventory row${validRows.length === 1 ? '' : 's'} imported.`);
    setBulkOpen(false);
    setPreview([]);
  };
  const downloadTemplate = () => {
    const csv = 'name,category,unit,balance,reorderLevel\nFlex roll,Printing media,m,100,25\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'qds-inventory-template.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <>
    <PageHeader title="Inventory" description={`${state.inventory.length} stock items · ${lowCount} at or below reorder level.`} actions={<><Button onClick={downloadTemplate}><Download size={15}/> CSV template</Button><Button onClick={() => setBulkOpen(true)}><Upload size={15}/> Bulk upload</Button><Button variant="primary" onClick={() => { setMovement('in'); setMoveForm({ itemId: '', quantity: '', reference: '' }); }}><PackagePlus size={15}/> Stock In</Button><Button onClick={() => { setMovement('out'); setMoveForm({ itemId: '', quantity: '', reference: '' }); }}><PackageMinus size={15}/> Stock Out</Button></>}/>
    <Panel title="Stock balance" description="Current balance and reorder thresholds."><label className="search-box"><span className="sr-only">Search inventory</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search stock items"/></label><DataTable columns={itemColumns} rows={filtered}/></Panel>
    <Panel title="Transaction history" description="Stock receipts, consumption and bulk imports."><DataTable columns={txColumns} rows={transactions}/></Panel>
    {movement && <Modal title={movement === 'in' ? 'Stock In' : 'Stock Out / Consume'} description={movement === 'out' ? 'Link consumed stock to a Job ID.' : 'Record incoming stock.'} onClose={() => setMovement('')}>
      <form className="form-stack" onSubmit={saveMovement}>
        <Field label="Material"><select value={moveForm.itemId} onChange={event => setMoveForm(previous => ({ ...previous, itemId: event.target.value }))}><option value="">Select material</option>{state.inventory.map(item => <option key={item.id} value={item.id}>{item.name} · {item.balance} {item.unit}</option>)}</select></Field>
        <Field label="Quantity" type="number" min="0.01" step="0.01" value={moveForm.quantity} onChange={event => setMoveForm(previous => ({ ...previous, quantity: event.target.value }))}/>
        <Field label={movement === 'out' ? 'Job ID' : 'Supplier / reference'}>{movement === 'out' ? <select required value={moveForm.reference} onChange={event => setMoveForm(previous => ({ ...previous, reference: event.target.value }))}><option value="">Select job</option>{state.jobs.map(job => <option key={job.id}>{job.id}</option>)}</select> : <input value={moveForm.reference} onChange={event => setMoveForm(previous => ({ ...previous, reference: event.target.value }))} placeholder="Supplier invoice or reference"/>}</Field>
        <div className="modal-actions"><Button type="button" onClick={() => setMovement('')}>Cancel</Button><Button variant="primary" type="submit">Save movement</Button></div>
      </form>
    </Modal>}
    {bulkOpen && <Modal title="Inventory bulk upload" description="Import stock rows from CSV or Excel only. Other modules are not changed." onClose={() => { setBulkOpen(false); setPreview([]); }} wide>
      <div className="form-stack"><Button onClick={downloadTemplate}><Download size={15}/> Download CSV template</Button>      <label className="field">Choose CSV or Excel file<input type="file" accept=".csv,.xlsx" onChange={event => parseFile(event.target.files?.[0])}/></label>
        {uploadError && <p className="field-error" role="alert">{uploadError}</p>}
        {loadingPreview && <div className="skeleton-list" aria-label="Parsing inventory file"><i/><i/><i/></div>}
        {!!preview.length && <><p className="muted">{validRows.length} valid · {preview.length - validRows.length} invalid rows. Invalid rows will be skipped.</p><div className="table-wrap"><table><thead><tr><th>Row</th><th>Name</th><th>Category</th><th>Unit</th><th>Balance</th><th>Reorder</th><th>Validation</th></tr></thead><tbody>{preview.map(row => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.name || '—'}</td><td>{row.category || '—'}</td><td>{row.unit || '—'}</td><td>{Number.isFinite(row.balance) ? row.balance : '—'}</td><td>{Number.isFinite(row.reorderLevel) ? row.reorderLevel : '—'}</td><td>{row.errors.length ? <span className="field-error">{row.errors.join('; ')}</span> : <Badge tone="green">Valid</Badge>}</td></tr>)}</tbody></table></div></>}
        <div className="modal-actions"><Button onClick={() => setBulkOpen(false)}>Cancel</Button><Button variant="primary" disabled={!validRows.length} onClick={importRows}>Import valid rows</Button></div>
      </div>
    </Modal>}
  </>;
}
