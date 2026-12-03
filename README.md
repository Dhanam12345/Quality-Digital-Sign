# Quality Digital Signs (Triplicane)

Frontend-only job, billing and inventory prototype for a flex/banner/large-format print shop. Uses React, Vite, TypeScript, Tailwind CSS, React Router, Zustand, Recharts and Lucide icons. All data is hardcoded in `src/data/mockData.ts`; state is held in Zustand and resets on refresh.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Demo login accepts any username/password. Use the role selector in the top bar to switch roles.

## Reference design

The supplied dashboard image is copied unchanged to `public/dashboard-reference.png`.

## Routes and access

| Route | Screen | Access |
|---|---|---|
| `/` | Dashboard | All roles; financial cards Super Admin only |
| `/jobs` | Jobs list and create job | All roles; Operator sees assigned work only; Delivery sees completed jobs only |
| `/customers` | Customers | Super Admin, Admin |
| `/billing` | Billing / invoices | Super Admin only |
| `/periodic-billing` | Periodic Billing | Super Admin only |
| `/inventory` | Inventory / stock transactions / bulk upload mock | Super Admin, Admin |
| `/tally` | Tally / B2B Ledger | Super Admin only |
| `/printers` | Printer Performance | Super Admin, Admin |
| `/reports` | Reports | Super Admin, Admin; financial reports are Super Admin only |
| `/users` | User Management and audit log | Super Admin only |

Unauthorized direct route access renders a No Access screen. Financial amounts are only rendered for Super Admin. Admin does not get invoice creation or price data. Operator and Delivery Staff get job-focused navigation and data.

## BRD coverage by screen

- **Login / role switcher:** fake login, persistent top-bar role selector, role-based navigation.
- **Dashboard:** job counts, productivity trend, recent work; Super Admin additionally gets revenue, outstanding and low-stock widgets.
- **Jobs:** search, status filter, create job modal, generated `QDS-2026-####` ID, printer assignment, status progression control.
- **Customers:** customer master list, GST/non-GST, regular/one-time, periodic flag, customer detail preview and job history placeholder.
- **Billing:** GST and Non-GST invoice series, invoice listing, print action, create-invoice wizard placeholder.
- **Periodic Billing:** customer selection, variable period preview, day/job itemization, paid/partial/outstanding workflow mock.
- **Inventory:** 15 stock items, threshold alerts, incoming stock, job-linked consumption, transaction history and bulk CSV/Excel import preview mock.
- **Tally / B2B Ledger:** party selection, running balance, job/bill-tagged and manual-entry mock.
- **Printer Performance:** four machines/operators, period selector, completed-job chart, leaderboard and turnaround times.
- **Reports:** report selector, date filters, CSV/PDF export mock; financial reports restricted to Super Admin.
- **User Management:** user list, role assignment, add-user mock and global audit-log view.

## Notes

This is a clickable frontend prototype, not a production accounting system. Authentication, persistence, WhatsApp delivery, actual CSV parsing/import, PDF/CSV generation, GST calculations and backend validation are mocked or represented as UI placeholders. For production, enforce the same authorization rules on the server and API; frontend route guards alone are not security.
