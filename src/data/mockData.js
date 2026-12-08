const daysAgo = days => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
};

const dateIn = days => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

export const initialData = () => {
  const customers = [
    { id: 'c1', name: 'Meesho', phone: '9876543210', address: 'Triplicane, Chennai', gstin: '33AAAAA0000A1Z5', isPeriodic: false, periodic: false, paidTillDate: null, carryForwardBalance: 0 },
    { id: 'c2', name: 'Sri Lakshmi Stores', phone: '9840012345', address: 'Royapettah, Chennai', gstin: '33BBBBB1111B1Z2', isPeriodic: true, periodic: true, paidTillDate: '2026-12-04', carryForwardBalance: 3500 },
    { id: 'c3', name: 'Tata Motors', phone: '9003012345', address: 'Guindy, Chennai', gstin: '33CCCCC2222C1Z3', isPeriodic: false, periodic: false, paidTillDate: null, carryForwardBalance: 0 },
    { id: 'c4', name: 'Nila Events', phone: '9884012345', address: 'T. Nagar, Chennai', gstin: '', isPeriodic: true, periodic: true, paidTillDate: '2026-12-04', carryForwardBalance: 0 },
    { id: 'c5', name: 'Arun Agencies', phone: '9444011223', address: 'Mylapore, Chennai', gstin: '', isPeriodic: false, periodic: false, paidTillDate: null, carryForwardBalance: 0 },
    { id: 'c6', name: 'Sunrise Advertising', phone: '9841023456', address: 'Adyar, Chennai', gstin: '33DDDDD3333D1Z4', isPeriodic: true, periodic: true, paidTillDate: '2026-12-04', carryForwardBalance: 3000 },
    { id: 'c7', name: 'V.V. Associates', phone: '9841034567', address: 'Anna Nagar, Chennai', gstin: '33EEEEE4444E1Z5', isPeriodic: true, periodic: true, paidTillDate: '2026-12-04', carryForwardBalance: 1600 },
    { id: 'c8', name: 'Apollo Hospitals', phone: '9841045678', address: 'Greams Road, Chennai', gstin: '33FFFFF5555F1Z6', isPeriodic: true, periodic: true, paidTillDate: '2026-12-04', carryForwardBalance: 7500 },
    { id: 'c9', name: 'L&T Constructions', phone: '9841056789', address: 'Mount Road, Chennai', gstin: '33GGGGG6666G1Z7', isPeriodic: true, periodic: true, paidTillDate: '2026-12-04', carryForwardBalance: 2500 }
  ];

  const users = [
    { id: 'u1', name: 'Dhana', username: 'dhana', password: 'qds123', role: 'Super Admin', active: true },
    { id: 'u2', name: 'Priya', username: 'priya', password: 'qds123', role: 'Admin', active: true },
    { id: 'u3', name: 'Ravi', username: 'ravi', password: 'ravi123', email: 'ravi@qds.local', role: 'Printing Operator', active: true },
    { id: 'u4', name: 'Karthik', username: 'karthik', password: 'karthik123', email: 'karthik@qds.local', role: 'Printing Operator', active: true },
    { id: 'u5', name: 'Bala', username: 'bala', password: 'bala123', role: 'Delivery Staff', active: true },
    { id: 'u6', name: 'Suresh', username: 'suresh', password: 'suresh123', email: 'suresh@qds.local', role: 'Printing Operator', active: true }
  ];

  const printers = [
    { id: 'p1', name: 'Printer 1', model: 'EcoSolvent 1.8m', active: true },
    { id: 'p2', name: 'Printer 2', model: 'UV Flatbed', active: true },
    { id: 'p3', name: 'Printer 3', model: 'Latex Wide Format', active: true }
  ];

  const definitions = [
    ['Meesho', 'Flex Banner', 'Processing', 'Printer 1', 'Ravi', -1, 1500, 'GST'],
    ['Sri Lakshmi Stores', 'Vinyl Sticker', 'Completed', 'Printer 2', 'Karthik', -2, 850, 'GST'],
    ['Tata Motors', 'ACP Board', 'Assigned', 'Printer 3', 'Suresh', 1, 6200, 'GST'],
    ['Nila Events', 'Standee', 'Finishing', 'Printer 1', 'Ravi', 0, 2100, 'Non-GST'],
    ['Arun Agencies', 'Poster', 'Job Entered', 'Printer 2', '', 3, 900, 'Non-GST'],
    ['Meesho', 'Backlit Flex', 'Delivered', 'Printer 1', 'Ravi', -8, 3200, 'GST'],
    ['Sri Lakshmi Stores', 'Sunboard', 'Accepted', 'Printer 3', 'Karthik', 2, 2700, 'GST'],
    ['Tata Motors', 'Signage', 'Completed', 'Printer 2', 'Suresh', -3, 7800, 'GST'],
    ['Nila Events', 'Flex Banner', 'Processing', 'Printer 1', 'Ravi', 1, 1800, 'Non-GST'],
    ['Arun Agencies', 'Vinyl Sticker', 'Assigned', 'Printer 2', 'Karthik', 4, 1250, 'Non-GST'],
    ['Meesho', 'Poster', 'Completed', 'Printer 3', 'Suresh', -5, 1100, 'GST'],
    ['Sri Lakshmi Stores', 'ACP Board', 'Delivered', 'Printer 3', 'Karthik', -12, 5500, 'GST'],
    ['Tata Motors', 'Flex Banner', 'Assigned', 'Printer 1', 'Ravi', 0, 2400, 'GST'],
    ['Nila Events', 'Standee', 'Job Entered', 'Printer 2', '', 2, 1900, 'Non-GST']
  ];

  let auditSequence = 0;
  const audit = [];
  const jobs = definitions.map(([customerName, product, status, printer, operator, dueDelta, basePrice, gstType], index) => {
    const customer = customers.find(item => item.name === customerName);
    const assignedUser = users.find(user => user.role === 'Printing Operator' && user.name === operator);
    const createdAt = daysAgo(13 - index);
    const statusIndex = ['Job Entered', 'Assigned', 'Accepted', 'Processing', 'Finishing', 'Completed', 'Delivered'].indexOf(status);
    const history = [];
    for (let step = 1; step <= statusIndex; step += 1) {
      const at = new Date(new Date(createdAt).getTime() + step * 45 * 60 * 1000).toISOString();
      const from = ['Job Entered', 'Assigned', 'Accepted', 'Processing', 'Finishing', 'Completed'][step - 1];
      const to = ['Assigned', 'Accepted', 'Processing', 'Finishing', 'Completed', 'Delivered'][step - 1];
      const by = step === 1 || step === 6 ? 'Priya' : operator || 'Ravi';
      history.push({ id: `a-${++auditSequence}`, jobId: `QDS-${new Date().getFullYear()}-${String(1001 + index).padStart(4, '0')}`, type: 'status', from, to, user: by, role: step === 1 || step === 6 ? 'Admin' : 'Printing Operator', timestamp: at });
    }

    return {
      id: `QDS-${new Date().getFullYear()}-${String(1001 + index).padStart(4, '0')}`,
      customerId: customer.id,
      customer: customer.name,
      product,
      material: product,
      width: String(2 + (index % 5)),
      height: String(2 + (index % 3)),
      unit: 'ft',
      qty: 1 + (index % 12),
      details: index % 2 ? ['Cutting'] : ['Lamination', 'Eyelets'],
      dueDate: dateIn(dueDelta),
      artwork: `${product} artwork ${index + 1}`,
      referenceFiles: [],
      notes: 'Mock production instructions',
      printer,
      operator,
      operatorId: assignedUser?.id || '',
      operatorEmail: assignedUser?.email || '',
      priority: dueDelta < 0 ? 'High' : 'Normal',
      assignmentHistory: assignedUser ? [{
        id: `assignment-${1001 + index}`,
        fromOperatorId: null,
        fromOperator: '',
        toOperatorId: assignedUser.id,
        toOperator: assignedUser.name,
        toOperatorEmail: assignedUser.email,
        user: 'Priya',
        role: 'Admin',
        timestamp: new Date(new Date(createdAt).getTime() + 45 * 60 * 1000).toISOString()
      }] : [],
      status,
      deliveryStatus: status === 'Delivered'
        ? 'Delivered'
        : status === 'Completed'
          ? 'Delivery Pending'
          : '',
      gstType,
      hsn: '4911',
      taxRate: 18,
      createdAt,
      acceptedAt: statusIndex >= 2 ? new Date(new Date(createdAt).getTime() + 90 * 60 * 1000).toISOString() : null,
      acceptedBy: statusIndex >= 2 ? operator : '',
      acceptedByEmail: statusIndex >= 2 ? assignedUser?.email || '' : '',
      referenceFiles: index % 4 === 0 ? [{ name: `${product} reference ${index + 1}.pdf`, type: 'application/pdf', size: 184320 }] : [],
      completedAt: statusIndex >= 5 ? daysAgo(Math.max(0, 13 - index - 4)) : null,
      basePrice,
      addonPrices: index % 2 ? [{ name: 'Cutting', amount: 150 }] : [{ name: 'Lamination', amount: 250 }]
    };
  });

  const periodicJobs = [
    {
      id: 'J2612-A101', displayId: '#J2612-A101', customerId: 'c2', customer: 'Sri Lakshmi Stores',
      product: 'Flex Banner', displayName: 'Flex Banner (Star)', material: 'Star', details: [],
      width: '10', height: '4', unit: 'ft', qty: 1, quantitySize: '1 / 40 sq ft',
      status: 'Completed', completedAt: '2026-12-04T09:00:00.000Z', createdAt: '2026-12-04T08:00:00.000Z',
      dueDate: '2026-12-04', printer: 'Printer 1', operator: 'Ravi', operatorId: 'u3', gstType: 'GST',
      basePrice: 1800, addonPrices: [], isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null,
      notes: 'Star flex banner for storefront'
    },
    {
      id: 'J2612-A105', displayId: '#J2612-A105', customerId: 'c2', customer: 'Sri Lakshmi Stores',
      product: 'ACP Signage', displayName: 'ACP Signage (Retro)', material: 'Retro finish',
      details: ['Cutting', 'Mounting'], width: '6', height: '4', unit: 'ft', qty: 1, quantitySize: '1 / 24 sq ft',
      status: 'Completed', completedAt: '2026-12-05T09:00:00.000Z', createdAt: '2026-12-04T10:00:00.000Z',
      dueDate: '2026-12-05', printer: 'Printer 2', operator: 'Karthik', operatorId: 'u4', gstType: 'GST',
      basePrice: 14000, addonPrices: [{ name: 'Cutting', amount: 1000 }, { name: 'Mounting', amount: 1500 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Outdoor ACP signage'
    },
    {
      id: 'J2612-A110', displayId: '#J2612-A110', customerId: 'c2', customer: 'Sri Lakshmi Stores',
      product: 'Vinyl Sticker', displayName: 'Vinyl Sticker (Matte)', material: 'Matte vinyl',
      details: ['Lamination'], width: '1', height: '1', unit: 'ft', qty: 50, quantitySize: '50 / 1x1 ft',
      status: 'Completed', completedAt: '2026-12-06T08:00:00.000Z', createdAt: '2026-12-05T11:00:00.000Z',
      dueDate: '2026-12-06', printer: 'Printer 3', operator: 'Suresh', operatorId: 'u6', gstType: 'GST',
      basePrice: 3200, addonPrices: [{ name: 'Lamination', amount: 400 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Matte finish labels'
    },
    {
      id: 'J2612-A111', displayId: '#J2612-A111', customerId: 'c2', customer: 'Sri Lakshmi Stores',
      product: 'Retro Reflector Board', displayName: 'Retro Reflector Board (Retro Sheet)',
      material: 'Retro sheet', details: ['Board Type 1'], width: '4', height: '4', unit: 'ft', qty: 1,
      quantitySize: '1 / 4x4 ft', status: 'Delivered', completedAt: '2026-12-06T09:00:00.000Z',
      deliveredAt: '2026-12-06T10:00:00.000Z', createdAt: '2026-12-05T12:00:00.000Z',
      dueDate: '2026-12-06', printer: 'Printer 2', operator: 'Karthik', operatorId: 'u4', gstType: 'GST',
      basePrice: 5000, addonPrices: [{ name: 'Board Type 1', amount: 1200 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Reflective safety board'
    },
    {
      id: 'J2612-B201', displayId: '#J2612-B201', customerId: 'c6', customer: 'Sunrise Advertising',
      product: 'LED Signage', displayName: 'LED Signage (Acrylic)', material: 'Acrylic',
      details: ['Cutting', 'Mounting'], width: '8', height: '3', unit: 'ft', qty: 1, quantitySize: '1 / 24 sq ft',
      status: 'Completed', completedAt: '2026-12-05T11:00:00.000Z', createdAt: '2026-12-04T12:00:00.000Z',
      dueDate: '2026-12-05', printer: 'Printer 2', operator: 'Karthik', operatorId: 'u4', gstType: 'GST',
      basePrice: 12000, addonPrices: [{ name: 'Cutting', amount: 800 }, { name: 'Mounting', amount: 2200 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Acrylic business sign'
    },
    {
      id: 'J2612-B202', displayId: '#J2612-B202', customerId: 'c6', customer: 'Sunrise Advertising',
      product: 'Flex Banner', displayName: 'Flex Banner (Backlit)', material: 'Backlit flex',
      details: ['Lamination'], width: '8', height: '4', unit: 'ft', qty: 1, quantitySize: '1 / 32 sq ft',
      status: 'Completed', completedAt: '2026-12-06T07:00:00.000Z', createdAt: '2026-12-05T08:00:00.000Z',
      dueDate: '2026-12-06', printer: 'Printer 1', operator: 'Ravi', operatorId: 'u3', gstType: 'GST',
      basePrice: null, addonPrices: [], isBilled: false, billingStatus: 'UNBILLED',
      billedInvoiceId: null, createdBy: 'Priya', createdByRole: 'Admin', notes: 'Awaiting owner pricing'
    },
    {
      id: 'J2612-C301', displayId: '#J2612-C301', customerId: 'c7', customer: 'V.V. Associates',
      product: 'Name Board', displayName: 'Name Board (Sunboard)', material: 'Sunboard',
      details: ['Board Type 1', 'Cutting'], width: '5', height: '3', unit: 'ft', qty: 1, quantitySize: '1 / 15 sq ft',
      status: 'Completed', completedAt: '2026-12-06T06:00:00.000Z', createdAt: '2026-12-05T09:00:00.000Z',
      dueDate: '2026-12-06', printer: 'Printer 3', operator: 'Suresh', operatorId: 'u6', gstType: 'Non-GST',
      basePrice: 3800, addonPrices: [{ name: 'Board Type 1', amount: 650 }, { name: 'Cutting', amount: 250 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Office entrance board'
    },
    {
      id: 'J2612-D401', displayId: '#J2612-D401', customerId: 'c8', customer: 'Apollo Hospitals',
      product: 'Wayfinding Sign', displayName: 'Wayfinding Sign (Acrylic)', material: 'Acrylic',
      details: ['Lamination', 'Mounting'], width: '3', height: '2', unit: 'ft', qty: 4, quantitySize: '4 / 3x2 ft',
      status: 'Delivered', completedAt: '2026-12-06T05:00:00.000Z', createdAt: '2026-12-05T10:00:00.000Z',
      dueDate: '2026-12-06', printer: 'Printer 2', operator: 'Karthik', operatorId: 'u4', gstType: 'GST',
      basePrice: 6400, addonPrices: [{ name: 'Lamination', amount: 600 }, { name: 'Mounting', amount: 1000 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Interior wayfinding signs'
    },
    {
      id: 'J2612-E501', displayId: '#J2612-E501', customerId: 'c9', customer: 'L&T Constructions',
      product: 'Site Safety Board', displayName: 'Site Safety Board (Reflective)',
      material: 'Reflective sheet', details: ['Board Type 1', 'Cutting'], width: '6', height: '4',
      unit: 'ft', qty: 2, quantitySize: '2 / 6x4 ft', status: 'Completed',
      completedAt: '2026-12-05T13:00:00.000Z', createdAt: '2026-12-04T14:00:00.000Z',
      dueDate: '2026-12-05', printer: 'Printer 3', operator: 'Suresh', operatorId: 'u6', gstType: 'Non-GST',
      basePrice: 7000, addonPrices: [{ name: 'Board Type 1', amount: 1200 }, { name: 'Cutting', amount: 300 }],
      isBilled: false, billingStatus: 'UNBILLED', billedInvoiceId: null, notes: 'Construction site safety signage'
    }
  ];
  jobs.push(...periodicJobs);

  const inventory = [
    { id: 'i1', name: 'Flex roll', category: 'Printing media', unit: 'm', balance: 240, reorderLevel: 50 },
    { id: 'i2', name: 'Vinyl roll', category: 'Printing media', unit: 'm', balance: 118, reorderLevel: 30 },
    { id: 'i3', name: 'Lamination sheet', category: 'Finishing', unit: 'sheets', balance: 18, reorderLevel: 25 },
    { id: 'i4', name: 'Sunboard', category: 'Board', unit: 'sheets', balance: 72, reorderLevel: 20 },
    { id: 'i5', name: 'Ink cartridge', category: 'Ink', unit: 'units', balance: 3, reorderLevel: 5 },
    { id: 'i6', name: 'Eyelets', category: 'Finishing', unit: 'packs', balance: 16, reorderLevel: 4 }
  ];

  const stockTransactions = [
    { id: 'tx1', itemId: 'i1', itemName: 'Flex roll', type: 'Stock In', quantity: 240, reference: 'Opening balance', date: daysAgo(20) },
    { id: 'tx2', itemId: 'i3', itemName: 'Lamination sheet', type: 'Stock Out', quantity: 4, reference: 'QDS-2026-0991', date: daysAgo(1) },
    { id: 'tx3', itemId: 'i5', itemName: 'Ink cartridge', type: 'Stock In', quantity: 3, reference: 'Supplier invoice', date: daysAgo(5) }
  ];

  const openingBalances = [
    { customerId: 'c2', number: 'PER-NGST-2026-001', total: 5000, paid: 1500 },
    { customerId: 'c6', number: 'PER-NGST-2026-002', total: 4500, paid: 1500 },
    { customerId: 'c7', number: 'PER-NGST-2026-003', total: 3000, paid: 1400 },
    { customerId: 'c8', number: 'PER-NGST-2026-004', total: 10000, paid: 2500 },
    { customerId: 'c9', number: 'PER-NGST-2026-005', total: 4000, paid: 1500 }
  ];
  const invoices = openingBalances.map((opening, index) => {
    const customer = customers.find(item => item.id === opening.customerId);
    return {
      id: `periodic-opening-${opening.customerId}`,
      number: opening.number,
      periodic: true,
      invoiceType: 'Non-GST',
      gstType: 'Non-GST',
      customerId: customer.id,
      customerName: customer.name,
      customerSnapshot: {
        name: customer.name,
        address: customer.address,
        phone: customer.phone,
        gstin: customer.gstin
      },
      jobIds: [],
      lines: [{
        product: 'Previous account balance',
        description: 'Unpaid balance brought forward from earlier print-shop jobs',
        amount: opening.total,
        gstType: 'Non-GST'
      }],
      date: `2026-12-04T${String(10 + index).padStart(2, '0')}:00:00.000Z`,
      periodStart: '2026-11-01',
      periodEnd: '2026-12-04',
      subtotal: opening.total,
      taxableSubtotal: 0,
      nonTaxableSubtotal: opening.total,
      taxBreakdown: [],
      cgst: 0,
      sgst: 0,
      total: opening.total,
      paid: opening.paid,
      payments: [{
        id: `payment-opening-${opening.customerId}`,
        amount: opening.paid,
        method: 'Bank Transfer',
        date: '2026-12-04T12:00:00.000Z',
        reference: `DEMO-${opening.customerId}`
      }],
      paymentStatus: 'Partially Paid'
    };
  });
  const ledgerEntries = invoices.flatMap(invoice => [
    {
      id: `ledger-opening-payment-${invoice.customerId}`,
      partyId: invoice.customerId,
      partyName: invoice.customerName,
      date: '2026-12-04T12:00:00.000Z',
      type: 'Payment',
      reference: `DEMO-${invoice.customerId}`,
      debit: 0,
      credit: invoice.paid,
      note: 'Demo payment against opening balance',
      invoiceId: invoice.id
    },
    {
      id: `ledger-opening-invoice-${invoice.customerId}`,
      partyId: invoice.customerId,
      partyName: invoice.customerName,
      date: '2026-11-30T12:00:00.000Z',
      type: 'Periodic invoice',
      reference: invoice.number,
      debit: invoice.total,
      credit: 0,
      note: 'Opening demo balance',
      invoiceId: invoice.id
    }
  ]);
  const auditLog = audit;

  return {
    role: '',
    currentUserId: '',
    authError: '',
    operatorId: '',
    customers,
    users,
    printers,
    jobs,
    inventory,
    stockTransactions,
    invoices,
    ledgerEntries,
    auditLog,
    notifications: [],
    settings: { whatsappMode: 'Manual' },
    nextJobNumber: 1015
  };
};
