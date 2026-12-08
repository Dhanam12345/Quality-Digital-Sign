# Quality Digital Signs (Triplicane)

Responsive front-end prototype for print-shop jobs, customers, billing, inventory, and operations. It uses mock data, React Context + `useReducer`, and browser `localStorage`; there is no backend.

## Run locally

```sh
npm install
npm run dev
```

Use the **Reset demo data** button in the prototype banner to restore the initial sample data.

## Demo accounts

Sign in with an individual account. The application determines the role from that account; there is no role selector.

| Account | Username | Password |
| --- | --- | --- |
| Super Admin (Dhana) | `dhana` | `qds123` |
| Admin (Priya) | `priya` | `qds123` |
| Printing Operator (Ravi) | `ravi` | `ravi123` |
| Printing Operator (Karthik) | `karthik` | `karthik123` |
| Printing Operator (Suresh) | `suresh` | `suresh123` |
| Delivery Staff (Bala) | `bala` | `bala123` |

Operator accounts see only their own jobs and can accept/reject, then explicitly confirm each production status update. Acceptance and rejection events appear on the Admin dashboard. Delivery Staff and Admin can move completed jobs to Delivered; operators cannot. Financial routes and administrative screens are role-protected, and job selectors remove pricing fields for non-owner roles before rendering. Job status changes and price edits are added to the audit log.

## Prototype notes

- Job IDs use the `QDS-YYYY-####` sequence.
- Admin assigns a printer and operator when creating a job; operators accept or reject assigned work. Rejected jobs appear on the Admin dashboard for reassignment, with assignment history recorded on the job.
- Job/customer, invoice, ledger, inventory, user, and preference changes are stored in localStorage.
- Authentication is mock-only: demo credentials and app data live in browser localStorage. Do not use these credentials or this client-side prototype as production authentication or authorization.
- Inventory bulk upload accepts CSV and Excel (`.xlsx`) files using the inventory template. Invalid rows are previewed and skipped.
- Invoice print preview uses the browser print dialog. WhatsApp actions open an editable message in a `wa.me` page.
- XeniaMobi and flexiPRINT are independent; no integration is included.
