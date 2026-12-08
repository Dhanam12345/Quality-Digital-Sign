import React, { useEffect, useState } from 'react';
import { Crown, Printer, Truck, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Button } from '../../components/UI';

const demoAccounts = [
  { label: 'Super Admin', username: 'dhana', password: 'qds123', icon: Crown, tone: 'cyan' },
  { label: 'Admin', username: 'priya', password: 'qds123', icon: UserRound, tone: 'magenta' },
  { label: 'Printing Operator · Ravi', username: 'ravi', password: 'ravi123', icon: Printer, tone: 'yellow' },
  { label: 'Printing Operator · Karthik', username: 'karthik', password: 'karthik123', icon: Printer, tone: 'yellow' },
  { label: 'Printing Operator · Suresh', username: 'suresh', password: 'suresh123', icon: Printer, tone: 'yellow' },
  { label: 'Delivery Staff', username: 'bala', password: 'bala123', icon: Truck, tone: 'dark' }
];

const quotes = [
  { text: 'Every great sign starts as a blank sheet and a clear proof.', by: 'Shop floor wisdom' },
  { text: 'Measure twice, print once.', by: 'Every print shop, ever' },
  { text: 'A job well tracked is a customer well served.', by: 'Quality Digital Signs' },
  { text: 'Good color is a promise kept at 1440 dpi.', by: 'The press room' }
];

function PrinterArtwork() {
  return <svg className="qds-login-art" viewBox="0 0 360 215" role="img" aria-label="Large-format printer printing a banner">
    <rect x="48" y="112" width="8" height="90" fill="#3a4c7a" />
    <rect x="304" y="112" width="8" height="90" fill="#3a4c7a" />
    <rect x="40" y="132" width="280" height="9" rx="2" fill="#22345f" />
    <rect x="30" y="26" width="300" height="14" rx="7" fill="#f6f3ec" />
    <rect x="40" y="40" width="280" height="72" rx="8" fill="#22345f" stroke="#f6f3ec" strokeWidth="1.5" />
    <rect x="58" y="54" width="90" height="10" rx="2" fill="#14213d" />
    <circle cx="288" cy="59" r="5" fill="#ffd500" />
    <circle cx="270" cy="59" r="5" fill="#00aeef" />
    <rect x="150" y="68" width="48" height="26" rx="4" fill="#f6f3ec" />
    <rect x="156" y="74" width="8" height="14" fill="#00aeef" />
    <rect x="168" y="74" width="8" height="14" fill="#ec008c" />
    <rect x="180" y="74" width="8" height="14" fill="#ffd500" />
    <g>
      <rect x="64" y="112" width="232" height="96" fill="#f6f3ec" />
      <rect x="64" y="112" width="232" height="12" fill="#00aeef" />
      <rect x="64" y="124" width="232" height="6" fill="#ec008c" />
      <rect x="64" y="130" width="232" height="6" fill="#ffd500" />
      <text x="180" y="168" textAnchor="middle" fontSize="22" fontWeight="700" fill="#14213d" fontFamily="Manrope, sans-serif">Grand opening</text>
      <text x="180" y="190" textAnchor="middle" fontSize="12" fill="#5b6478" fontFamily="DM Sans, sans-serif">Flex, banners and signage</text>
    </g>
  </svg>;
}

export default function LoginPage() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    if (state.currentUserId) navigate('/', { replace: true });
  }, [state.currentUserId, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setQuoteIndex(index => (index + 1) % quotes.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const signIn = event => {
    event.preventDefault();
    dispatch({ type: 'AUTHENTICATE', username, password });
  };

  const useDemoAccount = account => {
    setUsername(account.username);
    setPassword(account.password);
  };

  return <main className="qds-login">
    <section className="qds-login-proof" aria-label="Quality Digital Signs">
      <span className="qds-login-crop top-left" />
      <span className="qds-login-crop top-right" />
      <span className="qds-login-crop bottom-left" />
      <span className="qds-login-crop bottom-right" />
      <div className="qds-login-brand">
        <span className="qds-login-dots" aria-hidden="true"><i /><i /><i /></span>
        <span>Quality Digital Signs</span>
      </div>
      <PrinterArtwork />
      <blockquote key={quoteIndex} className="qds-login-quote">
        <p>{quotes[quoteIndex].text}</p>
        <footer>{quotes[quoteIndex].by}</footer>
      </blockquote>
      <div className="qds-login-bars" aria-hidden="true"><i /><i /><i /><i /></div>
    </section>

    <section className="qds-login-signin">
      <div className="qds-login-panel">
        <h1>Sign in</h1>
        <p className="qds-login-hint">Use the username your owner gave you.</p>
        <form className="qds-login-form" onSubmit={signIn}>
          <label className="field">Username
            <input autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="Enter your username" required />
          </label>
          <label className="field">Password
            <input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Your password" required />
          </label>
          {state.authError && <p className="field-error" role="alert">{state.authError}</p>}
          <Button type="submit" variant="primary">Sign in</Button>
        </form>
        <p className="qds-login-hint qds-login-role-note">Your role is picked up from your account, so there's nothing else to choose.</p>
        <div className="qds-login-accounts" role="group" aria-label="Quick fill a demo login">
          {demoAccounts.map(account => {
            const Icon = account.icon;
            return <button
              type="button"
              key={account.username}
              className={`qds-login-account${username === account.username ? ' selected' : ''}`}
              aria-pressed={username === account.username}
              onClick={() => useDemoAccount(account)}
            >
              <span className={`qds-login-avatar ${account.tone}`}><Icon size={20} aria-hidden="true" /></span>
              <span>{account.label}</span>
            </button>;
          })}
        </div>
        <p className="qds-login-hint qds-login-small">Select a role to fill its demo login.</p>
        <p className="qds-login-demo-note">These credentials are for this mock-data prototype only.</p>
      </div>
    </section>
  </main>;
}
