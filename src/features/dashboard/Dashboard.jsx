import React, { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, BadgeCheck, BriefcaseBusiness, CalendarDays,
  CheckCircle2, ClipboardList, Clock3, Package, PackageCheck, Plus, Printer,
  Receipt, Sparkles, Truck, UserRound, Users, Wallet
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { canViewFinancials, selectJobsForRole } from '../../utils/permissions';
import { getInvoiceBalance } from '../../utils/billing';
import { formatDateTime, money, STATUSES } from '../../utils/format';
import { Badge, PageHeader, Panel, StatCard, StatusBadge } from '../../components/UI';
import OperatorDashboard from './OperatorDashboard';

const DELIVERY_OPEN = ['Delivery Pending', 'Delivery Failed', 'Rescheduled'];
const ACTIVE_STATUSES = ['Assigned', 'Accepted', 'Processing', 'Finishing'];
const PRINTING_CATEGORIES = [
  {
    name: 'Flex Printing',
    image: 'https://images.unsplash.com/photo-1693031630369-bd429a57f115?auto=format&fit=crop&w=900&q=85'
  },
  {
    name: 'Vinyl Printing',
    image: 'https://images.unsplash.com/photo-1693031630146-568e2f72db0e?auto=format&fit=crop&w=900&q=85'
  },
  {
    name: 'Signage',
    image: 'https://images.unsplash.com/photo-1754326450638-840ba690a379?auto=format&fit=crop&w=900&q=85'
  },
  {
    name: 'Banner Printing',
    image: 'https://images.unsplash.com/photo-1591957971546-ac76c69146d2?auto=format&fit=crop&w=900&q=85'
  }
];

function localDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateOffset(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function completionTimestamp(job, auditLog) {
  return job.completedAt || auditLog.find(entry => entry.jobId === job.id && entry.to === 'Completed')?.timestamp || '';
}

function countByDate(items, getDate, dates) {
  const counts = Object.fromEntries(dates.map(date => [date, 0]));
  items.forEach(item => {
    const key = localDateKey(getDate(item));
    if (Object.prototype.hasOwnProperty.call(counts, key)) counts[key] += 1;
  });
  return counts;
}

function chartLinePath(values, x, y) {
  const points = values.map((value, index) => ({ x: x(index), y: y(value) }));
  if (!points.length) return '';
  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const beforePrevious = points[index - 2] || previous;
    const next = points[index + 1] || point;
    const controlOne = {
      x: previous.x + (point.x - beforePrevious.x) / 6,
      y: previous.y + (point.y - beforePrevious.y) / 6
    };
    const controlTwo = {
      x: point.x - (next.x - previous.x) / 6,
      y: point.y - (next.y - previous.y) / 6
    };
    return `${path} C ${controlOne.x} ${controlOne.y}, ${controlTwo.x} ${controlTwo.y}, ${point.x} ${point.y}`;
  }, '');
}

function PerformanceChart({ type, title, description, labels, series }) {
  const [activePoint, setActivePoint] = useState(null);
  const width = 600;
  const height = 260;
  const plot = type === 'stacked'
    ? { left: 62, right: 418, top: 38, bottom: 200 }
    : { left: 46, right: 585, top: 20, bottom: 200 };
  const allValues = series.flatMap(item => item.values);
  const max = type === 'stacked'
    ? Math.max(1, ...labels.map((_, index) => series.reduce((sum, item) => sum + item.values[index], 0)))
    : Math.max(1, ...allValues);
  const slotWidth = (plot.right - plot.left) / labels.length;
  const groupWidth = slotWidth * 0.72;
  const barWidth = groupWidth / series.length;
  const x = index => type === 'line'
    ? plot.left + (labels.length < 2 ? 0 : (index / (labels.length - 1)) * (plot.right - plot.left))
    : plot.left + slotWidth * (index + 0.5);
  const y = value => plot.bottom - (value / max) * (plot.bottom - plot.top);
  const ticks = [...new Set([0, Math.ceil(max / 2), max])];
  const pointEvents = (index, seriesIndex) => ({
    onMouseEnter: () => setActivePoint({ index, seriesIndex }),
    onMouseLeave: () => setActivePoint(null)
  });
  const activePosition = activePoint && (() => {
    const value = series[activePoint.seriesIndex].values[activePoint.index];
    if (type === 'line') return { x: x(activePoint.index), y: y(value) };
    if (type === 'stacked') {
      const previous = series.slice(0, activePoint.seriesIndex)
        .reduce((sum, item) => sum + item.values[activePoint.index], 0);
      const segmentCenter = previous + value / 2;
      const rowHeight = (plot.bottom - plot.top) / labels.length;
      return {
        x: plot.left + (segmentCenter / max) * (plot.right - plot.left),
        y: plot.top + rowHeight * (activePoint.index + 0.5)
      };
    }
    const barX = plot.left + slotWidth * activePoint.index
      + (slotWidth - groupWidth) / 2 + barWidth * activePoint.seriesIndex;
    return {
      x: barX + barWidth / 2,
      y: y(value)
    };
  })();
  const tooltipLeft = activePosition && Math.min(86, Math.max(14, (activePosition.x / width) * 100));

  return <Panel className={`dashboard-chart-panel chart-type-${type}`} title={title} description={description}>
    <div className="dashboard-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}: ${series.map(item => `${item.label} ${item.values.join(', ')}`).join('; ')}`}>
        {type === 'stacked' ? <>
          {ticks.map(value => {
            const tickX = plot.left + (value / max) * (plot.right - plot.left);
            return <g key={value}>
              <line x1={tickX} x2={tickX} y1={plot.top} y2={plot.bottom} className="chart-gridline"/>
              <text x={tickX} y="228" textAnchor="middle" className="chart-label">{value}</text>
            </g>;
          })}
          <text x="445" y="24" className="chart-value-heading delivered">Del.</text>
          <text x="518" y="24" className="chart-value-heading issues">Issues</text>
          {labels.map((label, index) => {
            const rowHeight = (plot.bottom - plot.top) / labels.length;
            const rowY = plot.top + rowHeight * (index + 0.5);
            const barHeight = Math.min(20, rowHeight * 0.58);
            let segmentStart = plot.left;
            return <g key={`${label}-${index}`}>
              <rect
                x={plot.left}
                y={rowY - rowHeight / 2}
                width={plot.right - plot.left}
                height={rowHeight}
                className="chart-hit-area"
                tabIndex="0"
                aria-label={`${label}: ${series.map(item => `${item.label} ${item.values[index]}`).join(', ')}`}
                onFocus={() => setActivePoint({ index, seriesIndex: 0 })}
                onBlur={() => setActivePoint(null)}
                {...pointEvents(index, 0)}
              />
              <text x={plot.left - 10} y={rowY + 4} textAnchor="end" className="chart-label">{label}</text>
              {series.map((item, seriesIndex) => {
                const value = item.values[index];
                const segmentWidth = (value / max) * (plot.right - plot.left);
                const currentX = segmentStart;
                segmentStart += segmentWidth;
                return <rect
                  key={item.label}
                  x={currentX}
                  y={rowY - barHeight / 2}
                  width={segmentWidth}
                  height={barHeight}
                  rx="4"
                  className={`chart-bar ${item.tone}`}
                  aria-label={`${label}, ${item.label}: ${value}`}
                  {...pointEvents(index, seriesIndex)}
                />;
              })}
              <text x="445" y={rowY + 4} className="chart-value delivered">{series[0].values[index]}</text>
              <text x="518" y={rowY + 4} className="chart-value issues">{series[1].values[index]}</text>
            </g>;
          })}
        </> : <>
          {ticks.map(value => <g key={value}>
            <line x1={plot.left} x2={plot.right} y1={y(value)} y2={y(value)} className="chart-gridline"/>
            <text x={plot.left - 10} y={y(value) + 4} textAnchor="end" className="chart-label">{value}</text>
          </g>)}
          {type === 'line' && activePoint && <line x1={activePosition.x} x2={activePosition.x} y1={plot.top} y2={plot.bottom} className="chart-crosshair"/>}
          {type === 'line' && series.map((item, seriesIndex) => <g key={item.label}>
            <path d={chartLinePath(item.values, x, y)} className={`chart-line ${item.tone}`}/>
            {item.values.map((value, index) => <circle
              key={`${item.label}-${index}`}
              cx={x(index)}
              cy={y(value)}
              r={activePoint?.index === index && activePoint.seriesIndex === seriesIndex ? 6 : 4}
              className={`chart-point ${item.tone}`}
              tabIndex="0"
              aria-label={`${item.label}, ${labels[index]}: ${value}`}
              onFocus={() => setActivePoint({ index, seriesIndex })}
              onBlur={() => setActivePoint(null)}
              {...pointEvents(index, seriesIndex)}
            />)}
          </g>)}
          {type === 'bar' && labels.map((label, index) => {
            const value = series[0].values[index];
            const centerX = plot.left + slotWidth * (index + 0.5);
            const barTop = y(value);
            return <g key={`${label}-${index}`}>
              <rect
                x={plot.left + slotWidth * index}
                y={plot.top}
                width={slotWidth}
                height={plot.bottom - plot.top}
                className="chart-hit-area"
                tabIndex="0"
                aria-label={`${label}: ${series[0].label} ${value}`}
                onFocus={() => setActivePoint({ index, seriesIndex: 0 })}
                onBlur={() => setActivePoint(null)}
                {...pointEvents(index, 0)}
              />
              <rect
                x={centerX - barWidth / 2}
                y={barTop}
                width={barWidth}
                height={plot.bottom - barTop}
                rx="6"
                className="chart-bar green"
                aria-label={`${label}, ${series[0].label}: ${value}`}
                {...pointEvents(index, 0)}
              />
              <text x={centerX} y={Math.max(plot.top + 11, barTop - 7)} textAnchor="middle" className="chart-value">{value}</text>
            </g>;
          })}
          {type === 'grouped' && labels.map((label, index) => {
            const centerX = plot.left + slotWidth * (index + 0.5);
            const groupLeft = centerX - groupWidth / 2;
            return <g key={`${label}-${index}`}>
              <rect
                x={plot.left + slotWidth * index}
                y={plot.top}
                width={slotWidth}
                height={plot.bottom - plot.top}
                className="chart-hit-area"
                tabIndex="0"
                aria-label={`${label}: ${series.map(item => `${item.label} ${item.values[index]}`).join(', ')}`}
                onFocus={() => setActivePoint({ index, seriesIndex: 0 })}
                onBlur={() => setActivePoint(null)}
                {...pointEvents(index, 0)}
              />
              {series.map((item, seriesIndex) => {
                const value = item.values[index];
                const barX = groupLeft + barWidth * seriesIndex + 1;
                const barTop = y(value);
                return <g key={item.label}>
                  <rect
                    x={barX}
                    y={barTop}
                    width={barWidth - 3}
                    height={plot.bottom - barTop}
                    rx="5"
                    className={`chart-bar ${item.tone}`}
                    aria-label={`${label}, ${item.label}: ${value}`}
                    {...pointEvents(index, seriesIndex)}
                  />
                  <text x={barX + (barWidth - 3) / 2} y={Math.max(plot.top + 11, barTop - 7)} textAnchor="middle" className="chart-value">{value}</text>
                </g>;
              })}
            </g>;
          })}
          {labels.map((label, index) => <text key={`${label}-${index}`} x={x(index)} y="228" textAnchor="middle" className="chart-label">{label}</text>)}
        </>}
      </svg>
      {activePoint && <div
        className={`chart-tooltip ${activePosition.y < plot.top + 54 ? 'chart-tooltip-below' : ''}`}
        style={{ left: `${tooltipLeft}%`, top: `${(activePosition.y / height) * 100}%` }}
        role="status"
      >
        <strong>{labels[activePoint.index]}</strong>
        {series.map(item => <span key={item.label}><i className={item.tone}/>{item.label}<b>{item.values[activePoint.index]}</b></span>)}
      </div>}
    </div>
    <div className="chart-legend">{series.map(item => <span key={item.label}><i className={item.tone}/>{item.label}</span>)}</div>
  </Panel>;
}

function ActivityFeed({ items, jobsById }) {
  if (!items.length) return <p className="empty-inline">No recent activity has been recorded.</p>;
  return <div className="activity-feed">{items.map(item => {
    const job = jobsById.get(item.jobId);
    const Icon = item.kind === 'delivery' ? Truck
      : item.kind === 'operator' ? Printer
        : item.kind === 'customer' ? Users
          : Activity;
    return <Link className="activity-item" key={item.id} to={job ? `/jobs/${job.id}` : '/jobs'}>
      <span className={`activity-icon ${item.kind}`}><Icon size={16}/></span>
      <span className="activity-copy">
        <strong>{item.title}</strong>
        <small>{item.detail}</small>
      </span>
      <time>{formatDateTime(item.timestamp)}</time>
    </Link>;
  })}</div>;
}

export default function Dashboard() {
  const { state } = useApp();
  return state.role === 'Printing Operator' ? <OperatorDashboard/> : <BusinessDashboard/>;
}

function BusinessDashboard() {
  const { state } = useApp();
  const navigate = useNavigate();
  const currentUser = state.users.find(user => user.id === state.currentUserId);
  const jobs = useMemo(() => selectJobsForRole(state.jobs, state.role, currentUser), [state.jobs, state.role, currentUser]);
  const statusCounts = useMemo(() => Object.fromEntries(
    STATUSES.map(status => [status, jobs.filter(job => job.status === status).length])
  ), [jobs]);
  const today = new Date();
  const todayKey = localDateKey(today);
  const pendingDeliveries = jobs.filter(job => DELIVERY_OPEN.includes(job.deliveryStatus));
  const dueToday = pendingDeliveries.filter(job => job.dueDate === todayKey);
  const overdue = pendingDeliveries.filter(job => job.dueDate && job.dueDate < todayKey);
  const waitingAssignment = jobs.filter(job => ['Job Entered', 'Rejected'].includes(job.status));
  const lowStock = state.inventory.filter(item => Number(item.balance) <= Number(item.reorderLevel));
  const invoiceData = canViewFinancials(state.role) ? state.invoices : [];
  const revenue = invoiceData.reduce((sum, invoice) => sum + Number(invoice.paid || 0), 0);
  const outstanding = invoiceData.reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0);
  const unpaidInvoices = invoiceData.filter(invoice => getInvoiceBalance(invoice) > 0).length;
  const financialsVisible = canViewFinancials(state.role);
  const monthRanges = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1);
    return { key: localDateKey(date), label: date.toLocaleDateString('en-IN', { month: 'short' }) };
  });
  const recentDates = Array.from({ length: 7 }, (_, index) => localDateKey(dateOffset(new Date(today.getFullYear(), today.getMonth(), today.getDate()), index - 6)));
  const chartLabels = recentDates.map(date => {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('en-IN', { weekday: 'short' });
  });

  const analytics = useMemo(() => {
    const completions = jobs.map(job => ({ timestamp: completionTimestamp(job, state.auditLog) })).filter(item => item.timestamp);
    const createdByDay = countByDate(jobs, job => job.createdAt, recentDates);
    const completedByDay = countByDate(completions, item => item.timestamp, recentDates);
    const createdByMonth = Object.fromEntries(monthRanges.map(month => [month.key.slice(0, 7), 0]));
    const completedByMonth = { ...createdByMonth };
    jobs.forEach(job => {
      const month = localDateKey(job.createdAt).slice(0, 7);
      if (Object.prototype.hasOwnProperty.call(createdByMonth, month)) createdByMonth[month] += 1;
    });
    completions.forEach(item => {
      const month = localDateKey(item.timestamp).slice(0, 7);
      if (Object.prototype.hasOwnProperty.call(completedByMonth, month)) completedByMonth[month] += 1;
    });
    const deliveredByDay = countByDate(
      jobs.filter(job => job.deliveryStatus === 'Delivered' && job.deliveredAt),
      job => job.deliveredAt,
      recentDates
    );
    const deliveryIssuesByDay = countByDate(
      state.auditLog.filter(entry => entry.type === 'delivery' && ['Delivery Failed', 'Rescheduled'].includes(entry.to)),
      entry => entry.timestamp,
      recentDates
    );
    return {
      createdByDay: recentDates.map(date => createdByDay[date]),
      completedByDay: recentDates.map(date => completedByDay[date]),
      createdByMonth: monthRanges.map(month => createdByMonth[month.key.slice(0, 7)]),
      completedByMonth: monthRanges.map(month => completedByMonth[month.key.slice(0, 7)]),
      deliveredByDay: recentDates.map(date => deliveredByDay[date]),
      deliveryIssuesByDay: recentDates.map(date => deliveryIssuesByDay[date])
    };
  }, [jobs, state.auditLog, recentDates, monthRanges]);

  const jobsById = new Map(jobs.map(job => [job.id, job]));
  const activityItems = [
    ...jobs.filter(job => job.createdAt).map(job => ({
      id: `job-created-${job.id}`,
      jobId: job.id,
      kind: 'customer',
      timestamp: job.createdAt,
      title: `New job for ${job.customer}`,
      detail: `${job.id} · ${job.product} · Job entered`
    })),
    ...state.auditLog.filter(entry => entry.type === 'delivery'
      || (entry.type === 'status' && entry.to === 'Delivered')
      || (entry.role === 'Printing Operator' && entry.type === 'status')).map(entry => ({
      id: entry.id,
      jobId: entry.jobId,
      kind: entry.type === 'delivery' || entry.to === 'Delivered' ? 'delivery' : 'operator',
      timestamp: entry.timestamp,
      title: entry.type === 'delivery'
        ? `Delivery ${entry.to.toLowerCase()}`
        : entry.to === 'Delivered'
          ? 'Delivery completed'
        : `${entry.user} updated a job`,
      detail: `${entry.jobId} · ${entry.type === 'delivery' ? entry.user : `${entry.from} → ${entry.to}`}`
    })),
    ...(state.notifications || []).map(notification => ({
      id: notification.id,
      jobId: notification.jobId,
      kind: 'operator',
      timestamp: notification.timestamp,
      title: notification.message,
      detail: `Operator update · ${notification.user}`
    }))
  ].filter(item => item.timestamp).sort((left, right) => new Date(right.timestamp) - new Date(left.timestamp)).slice(0, 8);

  return <div className="business-dashboard">
    <PageHeader title="Business Overview" description="A clear, real-time view of your jobs, delivery pipeline and shop operations."/>

    <section className="dashboard-welcome" aria-label="Welcome">
      <div className="welcome-copy">
        <span className="welcome-eyebrow">YOUR WORKSPACE</span>
        <h2>Welcome back, {currentUser?.name || 'there'}!</h2>
        <p>Here’s what’s happening across your print shop today.</p>
        <div className="welcome-actions">
          <Link className="welcome-primary-action" to="/jobs/new"><Plus size={16}/> Create a job</Link>
          <Link className="welcome-secondary-action" to="/delivery"><Truck size={15}/> View deliveries</Link>
          <Link className="welcome-secondary-action" to="/jobs"><ClipboardList size={15}/> Browse jobs</Link>
        </div>
      </div>
      <div className="welcome-visual">
        <img
          className="welcome-machine-image"
          src="https://images.unsplash.com/photo-1693031630369-bd429a57f115?auto=format&fit=crop&w=1400&q=90"
          alt="Large industrial digital printer feeding a colorful banner"
          onError={event => { event.currentTarget.style.display = 'none'; }}
        />
        <span className="welcome-visual-label">QUALITY DIGITAL SIGNS · TRIPLICANE</span>
        <div className="welcome-branding"><span>Print Bigger...</span><strong>Print Better...</strong></div>
        <div className="welcome-meta">
          <span className="welcome-role"><BadgeCheck size={15}/>{state.role}</span>
          <span className="welcome-date"><CalendarDays size={15}/>{today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </div>
      </div>
    </section>

    <div className="dashboard-section-heading"><div><h2>Business overview</h2><p>Key numbers across jobs, customers and stock.</p></div></div>
    <div className="metric-grid business-metrics">
      <StatCard label="Total jobs" value={jobs.length} note="Across all workflows" icon={BriefcaseBusiness} onClick={() => navigate('/jobs')}/>
      <StatCard label="New jobs" value={statusCounts['Job Entered']} note="Waiting for assignment" icon={Sparkles} tone="orange" onClick={() => navigate('/jobs?status=Job%20Entered')}/>
      <StatCard label="In progress" value={ACTIVE_STATUSES.reduce((sum, status) => sum + statusCounts[status], 0)} note="Assigned through finishing" icon={Activity} onClick={() => navigate('/jobs')}/>
      <StatCard label="Completed" value={statusCounts.Completed} note="Ready for delivery" icon={CheckCircle2} tone="green" onClick={() => navigate('/jobs?status=Completed')}/>
      <StatCard label="Delivered" value={statusCounts.Delivered} note="Successfully delivered" icon={PackageCheck} tone="green" onClick={() => navigate('/delivery')}/>
      <StatCard label="Pending deliveries" value={pendingDeliveries.length} note="Pending, failed or rescheduled" icon={Truck} tone="orange" onClick={() => navigate('/delivery')}/>
      <StatCard label="Total customers" value={state.customers.length} note="In customer records" icon={Users} onClick={() => navigate('/customers')}/>
      <StatCard label="Inventory alerts" value={lowStock.length} note="At or below reorder level" icon={Package} tone={lowStock.length ? 'orange' : 'green'} onClick={() => navigate('/inventory')}/>
    </div>

    <div className="dashboard-section-heading category-section-heading"><div><h2>Made for every print</h2><p>From vivid banners to standout signage, bring your next idea to life.</p></div></div>
    <div className="printing-category-grid">
      {PRINTING_CATEGORIES.map(category => <Link className="printing-category-card" to="/jobs" key={category.name} aria-label={`Browse jobs · ${category.name}`}>
        <img
          src={category.image}
          alt=""
          loading="lazy"
          onError={event => { event.currentTarget.style.display = 'none'; }}
        />
        <span className="printing-category-caption"><strong>{category.name}</strong><i><ArrowUpRight size={17}/></i></span>
      </Link>)}
    </div>

    {financialsVisible && <div className="dashboard-financial-section">
      <div className="dashboard-section-heading"><div><h2>Financial overview</h2><p>Invoice and payment totals for Super Admin.</p></div><Link to="/billing" className="dashboard-inline-link">Open billing <ArrowRight size={14}/></Link></div>
      <div className="metric-grid business-metrics financial-metrics">
        <StatCard label="Revenue received" value={money(revenue)} note="Recorded invoice payments" icon={Wallet} tone="green"/>
        <StatCard label="Outstanding payments" value={money(outstanding)} note="Remaining invoice balances" icon={Receipt} tone="orange"/>
        <StatCard label="Total invoices" value={invoiceData.length} note="All recorded invoices" icon={ClipboardList}/>
        <StatCard label="Pending payments" value={unpaidInvoices} note="Invoices with an open balance" icon={Clock3} tone="orange"/>
      </div>
    </div>}

    <div className="dashboard-section-heading"><div><h2>Job workflow</h2><p>Live distribution by current job status.</p></div><Link to="/jobs" className="dashboard-inline-link">View all jobs <ArrowRight size={14}/></Link></div>
    <Panel className="workflow-panel" title="Production pipeline" description="Each count reflects the job’s current status.">
      <div className="workflow-stages">{STATUSES.map((status, index) => {
        const count = statusCounts[status];
        const maxCount = Math.max(1, ...Object.values(statusCounts));
        const StageIcon = [Plus, UserRound, BadgeCheck, Printer, Sparkles, CheckCircle2, PackageCheck][index];
        return <Link className="workflow-stage" key={status} to={`/jobs?status=${encodeURIComponent(status)}`}>
          <span className={`workflow-stage-icon stage-${index}`}><StageIcon size={17}/></span>
          <span className="workflow-stage-label">{status}</span>
          <strong>{count}</strong>
          <span className="workflow-track"><i style={{ width: `${count ? Math.max(5, (count / maxCount) * 100) : 0}%` }}/></span>
        </Link>;
      })}</div>
    </Panel>

    <section className="dashboard-analytics-section" aria-labelledby="trends-heading">
      <div className="dashboard-analytics-heading">
        <span className="dashboard-analytics-icon"><Activity size={20}/></span>
        <div><h2 id="trends-heading">Trends &amp; Performance</h2><p>Track job activity, production progress and delivery outcomes.</p></div>
      </div>
      <div className="dashboard-chart-grid">
        <PerformanceChart type="line" title="Last 7 Days Job Overview" description="Jobs entered compared with jobs completed each day." labels={chartLabels} series={[
          { label: 'Jobs Entered', values: analytics.createdByDay, tone: 'blue' },
          { label: 'Jobs Completed', values: analytics.completedByDay, tone: 'green' }
        ]}/>
        <PerformanceChart type="bar" title="Daily Job Completion" description="Completed jobs for each of the last seven days." labels={chartLabels} series={[
          { label: 'Jobs Completed', values: analytics.completedByDay, tone: 'green' }
        ]}/>
        <PerformanceChart type="grouped" title="Monthly Job Trends" description="Job entries and completions across the last six months." labels={monthRanges.map(month => month.label)} series={[
          { label: 'Jobs Entered', values: analytics.createdByMonth, tone: 'blue' },
          { label: 'Jobs Completed', values: analytics.completedByMonth, tone: 'green' }
        ]}/>
        <PerformanceChart type="stacked" title="Delivery Performance" description="Successful deliveries compared with failed or rescheduled outcomes." labels={chartLabels} series={[
          { label: 'Delivered', values: analytics.deliveredByDay, tone: 'green' },
          { label: 'Failed / Rescheduled', values: analytics.deliveryIssuesByDay, tone: 'orange' }
        ]}/>
      </div>
    </section>

    <div className="dashboard-section-heading"><div><h2>What needs attention</h2><p>Upcoming deliveries, overdue work and operational alerts.</p></div></div>
    <div className="business-dashboard-grid">
      <Panel title="Delivery alerts" description="Today's due deliveries and overdue delivery jobs." action={<Link className="text-action" to="/delivery">Open deliveries</Link>}>
        <div className="alert-summary">
          <span className="alert-count today"><CalendarDays size={17}/><b>{dueToday.length}</b><small>Due today</small></span>
          <span className="alert-count overdue"><AlertTriangle size={17}/><b>{overdue.length}</b><small>Overdue</small></span>
        </div>
        {dueToday.length || overdue.length ? <div className="watch-list">{[...dueToday, ...overdue].slice(0, 6).map(job => <Link className="list-row" key={job.id} to={`/jobs/${job.id}`}>
          <span><strong>{job.id} · {job.customer}</strong><small>Due {job.dueDate} · {job.deliveryStatus}</small></span><StatusBadge status={job.deliveryStatus}/>
        </Link>)}</div> : <p className="empty-inline">No deliveries are due today or overdue.</p>}
      </Panel>
      <Panel title="Assignment & stock alerts" description="Jobs without an active operator and low-stock inventory.">
        <div className="attention-subsection">
          <div className="attention-subhead"><span><UserRound size={15}/> Operator assignment</span><Badge tone={waitingAssignment.length ? 'orange' : 'green'}>{waitingAssignment.length}</Badge></div>
          {waitingAssignment.length ? <div className="watch-list">{waitingAssignment.slice(0, 3).map(job => <Link className="list-row" key={job.id} to={`/jobs/${job.id}`}>
            <span><strong>{job.id} · {job.customer}</strong><small>{job.status === 'Rejected' ? 'Rejected · reassignment required' : 'Waiting for an operator'}</small></span><StatusBadge status={job.status}/>
          </Link>)}</div> : <p className="empty-inline">All active jobs have an operator assigned.</p>}
        </div>
        <div className="attention-subsection">
          <div className="attention-subhead"><span><Package size={15}/> Low stock</span><Badge tone={lowStock.length ? 'red' : 'green'}>{lowStock.length}</Badge></div>
          {lowStock.length ? <div className="watch-list">{lowStock.slice(0, 3).map(item => <div className="list-row" key={item.id}>
            <span><strong>{item.name}</strong><small>{item.balance} {item.unit} remaining · reorder at {item.reorderLevel}</small></span><Badge tone="red"><AlertTriangle size={12}/> Low</Badge>
          </div>)}</div> : <p className="empty-inline">All stock is above its reorder level.</p>}
        </div>
      </Panel>
    </div>

    <div className="dashboard-section-heading"><div><h2>Recent activity</h2><p>Recent job, operator and delivery updates.</p></div><Link to="/jobs" className="dashboard-inline-link">Browse jobs <ArrowRight size={14}/></Link></div>
    <Panel className="recent-activity-panel" title="Latest updates" description="Recent activity across jobs and customer work.">
      <ActivityFeed items={activityItems} jobsById={jobsById}/>
    </Panel>

    <div className="dashboard-section-heading"><div><h2>Quick actions</h2><p>Jump straight into common tasks.</p></div></div>
    <Panel className="quick-actions-panel">
      <div className="dashboard-quick-links">
        <Link to="/jobs/new"><Plus size={17}/>Create a job</Link>
        <Link to="/jobs"><ClipboardList size={17}/>Review jobs</Link>
        <Link to="/customers"><Users size={17}/>Customers</Link>
        <Link to="/inventory"><Package size={17}/>Inventory</Link>
        <Link to="/delivery"><Truck size={17}/>Deliveries</Link>
        {financialsVisible && <Link to="/billing"><Receipt size={17}/>Billing</Link>}
      </div>
    </Panel>
  </div>;
}
