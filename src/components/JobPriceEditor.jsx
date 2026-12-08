import React from 'react';
import { getDraftJobAmount } from '../utils/billing';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

export default function JobPriceEditor({ job, draft, onChange }) {
  const amount = getDraftJobAmount(draft);
  const updateAddon = (index, key, value) => onChange({
    ...draft,
    addonPrices: draft.addonPrices.map((line, lineIndex) => lineIndex === index
      ? { ...line, [key]: value }
      : line)
  });

  return <div className="billing-price-editor">
    <label className="billing-price-input">Base product price (₹)
      <input
        type="number"
        min="0"
        step="0.01"
        aria-label={`${job.id} base product price`}
        value={draft.basePrice}
        onChange={event => onChange({ ...draft, basePrice: event.target.value })}
      />
    </label>
    {draft.addonPrices.map((line, index) => <div className="billing-addon-editor-row" key={`${job.id}-addon-${index}`}>
      <label className="billing-price-input">Additional detail
        <input
          aria-label={`${job.id} additional detail ${index + 1} name`}
          value={line.name}
          placeholder="e.g. Lamination, Cutting"
          onChange={event => updateAddon(index, 'name', event.target.value)}
        />
      </label>
      <label className="billing-price-input">Price (₹)
        <input
          type="number"
          min="0"
          step="0.01"
          aria-label={`${job.id} additional detail ${index + 1} price`}
          value={line.amount}
          onChange={event => updateAddon(index, 'amount', event.target.value)}
        />
      </label>
    </div>)}
    <div className="billing-price-editor-footer">
      <button
        type="button"
        className="row-action"
        onClick={() => onChange({ ...draft, addonPrices: [...draft.addonPrices, { name: '', amount: '' }] })}
      >Add detail price</button>
      <strong>{amount == null ? 'Enter valid prices' : `Job total: ${currency.format(amount)}`}</strong>
    </div>
  </div>;
}
