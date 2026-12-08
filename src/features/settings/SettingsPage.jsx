import React from 'react';
import { useApp } from '../../context/AppContext';
import { PageHeader, Panel } from '../../components/UI';

export default function SettingsPage() {
  const { state, dispatch, setToast } = useApp();
  const updateMode = mode => {
    dispatch({ type: 'SET_WHATSAPP_MODE', mode });
    setToast(`WhatsApp update mode set to ${mode}.`);
  };
  return <>
    <PageHeader title="Settings" description="Prototype communication preferences."/>
    <Panel title="WhatsApp job updates" description="Manual sends are available from the job and invoice detail views.">
      <fieldset className="settings-options"><legend>When a job status changes</legend>
        <label className="radio-card"><input type="radio" name="whatsapp-mode" checked={state.settings.whatsappMode === 'Manual'} onChange={() => updateMode('Manual')}/><span><strong>Manual</strong><small>Staff reviews and sends each update from the job detail.</small></span></label>
        <label className="radio-card"><input type="radio" name="whatsapp-mode" checked={state.settings.whatsappMode === 'Auto-on-status-change'} onChange={() => updateMode('Auto-on-status-change')}/><span><strong>Auto-on-status-change</strong><small>A status transition opens a prefilled WhatsApp update in a new tab.</small></span></label>
      </fieldset>
    </Panel>
  </>;
}
