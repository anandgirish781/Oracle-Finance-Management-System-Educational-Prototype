import {
  AgingCategory,
  ApAgingRow,
  ApAgingSummary,
  CustomerInvoice,
  CustomerInvoiceStatus,
  CustomerReceipt,
  ExpenseCategory,
  FinanceState,
  InvoiceStatus,
  InvoiceValidationErrors,
  JournalEntry,
  JournalLine,
  PaymentRecord,
  PaymentValidationErrors,
  ProfitAndLossSummary,
  SupplierInvoice,
} from '../types/finance';

export const AGING_CATEGORIES: AgingCategory[] = [
  'Not Due',
  '1–30 days overdue',
  '31–60 days overdue',
  '61–90 days overdue',
  'Over 90 days overdue',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Office Supplies',
  'Cloud & IT Infrastructure',
  'Professional Services',
  'Logistics & Courier',
  'Facility Management',
  'Telecommunications',
  'Hardware & Equipment',
  'Travel & Conveyance',
];

export const GST_RATES = [0, 5, 12, 18, 28];

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : Number.isInteger(round2(safe)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(round2(safe));
}

export function formatDateIN(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDateUTC(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function calculateGstAndTotal(expenseAmount: number, gstRate: number) {
  const safeExpense = Number.isFinite(expenseAmount) && expenseAmount > 0 ? round2(expenseAmount) : 0;
  const safeRate = Number.isFinite(gstRate) && gstRate >= 0 ? gstRate : 0;
  const gstAmount = round2((safeExpense * safeRate) / 100);
  const invoiceTotal = round2(safeExpense + gstAmount);
  return { expenseAmount: safeExpense, gstAmount, invoiceTotal };
}

export function getInvoicePaidAmount(invoiceId: string, payments: PaymentRecord[]): number {
  return round2(
    payments
      .filter((p) => p.invoiceId === invoiceId && p.amount > 0)
      .reduce((sum, p) => sum + p.amount, 0)
  );
}

export function getInvoiceOutstandingBalance(
  invoice: SupplierInvoice,
  payments: PaymentRecord[]
): number {
  const paid = getInvoicePaidAmount(invoice.id, payments);
  return Math.max(0, round2(invoice.invoiceTotal - paid));
}

export function getCustomerInvoiceReceivedAmount(
  customerInvoiceId: string,
  receipts: CustomerReceipt[]
): number {
  return round2(
    receipts
      .filter((r) => r.customerInvoiceId === customerInvoiceId && r.amount > 0)
      .reduce((sum, r) => sum + r.amount, 0)
  );
}

export function getCustomerInvoiceOutstanding(
  invoice: CustomerInvoice,
  receipts: CustomerReceipt[]
): number {
  const received = getCustomerInvoiceReceivedAmount(invoice.id, receipts);
  return Math.max(0, round2(invoice.amount - received));
}

export function computeDaysOverdue(dueDate: string, asOfDate: string = todayISO()): number {
  const dueUtc = parseIsoDateUTC(dueDate);
  const asOfUtc = parseIsoDateUTC(asOfDate);
  if (dueUtc === null || asOfUtc === null) return 0;
  const diffDays = Math.floor((asOfUtc - dueUtc) / 86_400_000);
  return diffDays > 0 ? diffDays : 0;
}

export function getAgingCategory(daysOverdue: number): AgingCategory {
  if (daysOverdue <= 0) return 'Not Due';
  if (daysOverdue <= 30) return '1–30 days overdue';
  if (daysOverdue <= 60) return '31–60 days overdue';
  if (daysOverdue <= 90) return '61–90 days overdue';
  return 'Over 90 days overdue';
}

export function isPostedApStatus(status: InvoiceStatus): boolean {
  return status === 'Approved' || status === 'Partially Paid' || status === 'Paid';
}

export function isPayableStatus(status: InvoiceStatus): boolean {
  return status === 'Approved' || status === 'Partially Paid';
}

export function validateSupplierInvoice(
  input: {
    invoiceNumber: string;
    supplierId: string;
    invoiceDate: string;
    dueDate: string;
    description: string;
    expenseCategory: string;
    expenseAmount: string | number;
    gstRate: string | number;
  },
  existingInvoices: SupplierInvoice[]
): InvoiceValidationErrors {
  const errors: InvoiceValidationErrors = {};
  const trimmedNum = input.invoiceNumber.trim();

  if (!trimmedNum) {
    errors.invoiceNumber = 'Invoice number is required.';
  } else if (
    existingInvoices.some(
      (inv) => inv.invoiceNumber.trim().toLowerCase() === trimmedNum.toLowerCase()
    )
  ) {
    errors.invoiceNumber = `Duplicate invoice number "${trimmedNum}". Each supplier invoice number must be unique.`;
  }

  if (!input.supplierId.trim()) {
    errors.supplierId = 'Please select a supplier.';
  }

  const invUtc = parseIsoDateUTC(input.invoiceDate);
  if (invUtc === null) {
    errors.invoiceDate = 'Enter a valid invoice date (YYYY-MM-DD).';
  }

  const dueUtc = parseIsoDateUTC(input.dueDate);
  if (dueUtc === null) {
    errors.dueDate = 'Enter a valid due date (YYYY-MM-DD).';
  } else if (invUtc !== null && dueUtc < invUtc) {
    errors.dueDate = 'Due date cannot be earlier than the invoice date.';
  }

  if (!input.description.trim()) {
    errors.description = 'Provide a brief expense description.';
  }

  if (!input.expenseCategory.trim()) {
    errors.expenseCategory = 'Select an expense category.';
  }

  const expNum = typeof input.expenseAmount === 'number'
    ? input.expenseAmount
    : Number(input.expenseAmount);
  if (!Number.isFinite(expNum) || expNum <= 0) {
    errors.expenseAmount = 'Expense amount must be greater than ₹0.';
  }

  const gstNum = typeof input.gstRate === 'number' ? input.gstRate : Number(input.gstRate);
  if (!Number.isFinite(gstNum) || gstNum < 0 || gstNum > 28) {
    errors.gstRate = 'GST rate must be between 0% and 28%.';
  }

  return errors;
}

export function validateStatusTransition(
  currentStatus: InvoiceStatus,
  targetStatus: InvoiceStatus
): { valid: boolean; message?: string } {
  if (currentStatus === targetStatus) {
    return { valid: false, message: `Invoice is already in "${currentStatus}" status.` };
  }

  const allowed: Record<InvoiceStatus, InvoiceStatus[]> = {
    Draft: ['Pending Approval'],
    'Pending Approval': ['Approved', 'Rejected'],
    Approved: ['Partially Paid', 'Paid'],
    Rejected: ['Pending Approval'],
    'Partially Paid': ['Paid'],
    Paid: [],
  };

  if (!allowed[currentStatus].includes(targetStatus)) {
    return {
      valid: false,
      message: `Invalid workflow transition from "${currentStatus}" to "${targetStatus}".`,
    };
  }
  return { valid: true };
}

export function validatePayment(
  input: {
    paymentReference: string;
    invoiceId: string;
    paymentDate: string;
    paymentMethod: string;
    amount: string | number;
  },
  invoices: SupplierInvoice[],
  payments: PaymentRecord[]
): PaymentValidationErrors {
  const errors: PaymentValidationErrors = {};
  const trimmedRef = input.paymentReference.trim();

  if (!trimmedRef) {
    errors.paymentReference = 'Payment reference number is required.';
  } else if (
    payments.some(
      (p) => p.paymentReference.trim().toLowerCase() === trimmedRef.toLowerCase()
    )
  ) {
    errors.paymentReference = `Duplicate payment reference "${trimmedRef}". Use a unique payment reference.`;
  }

  const invoice = invoices.find((inv) => inv.id === input.invoiceId);
  if (!invoice) {
    errors.invoiceId = 'Select an approved supplier invoice.';
    return errors;
  }

  if (!isPayableStatus(invoice.status)) {
    errors.invoiceId = `Cannot pay invoice ${invoice.invoiceNumber} because its status is "${invoice.status}". Only Approved or Partially Paid invoices can be paid.`;
  }

  const payUtc = parseIsoDateUTC(input.paymentDate);
  if (payUtc === null) {
    errors.paymentDate = 'Enter a valid payment date.';
  } else {
    const invUtc = parseIsoDateUTC(invoice.invoiceDate);
    if (invUtc !== null && payUtc < invUtc) {
      errors.paymentDate = 'Payment date cannot be earlier than the invoice date.';
    }
  }

  if (!input.paymentMethod.trim()) {
    errors.paymentMethod = 'Select a payment method.';
  }

  const payAmt = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  const outstanding = getInvoiceOutstandingBalance(invoice, payments);

  if (!Number.isFinite(payAmt) || payAmt <= 0) {
    errors.amount = 'Payment amount must be greater than ₹0.';
  } else if (round2(payAmt) > outstanding) {
    errors.amount = `Overpayment rejected: ${formatINR(payAmt)} exceeds remaining outstanding balance of ${formatINR(outstanding)}.`;
  }

  return errors;
}

export function computeJournalEntryTotals(lines: JournalLine[]): {
  totalDebits: number;
  totalCredits: number;
  isBalanced: boolean;
} {
  const totalDebits = round2(lines.reduce((sum, l) => sum + (l.debit || 0), 0));
  const totalCredits = round2(lines.reduce((sum, l) => sum + (l.credit || 0), 0));
  return {
    totalDebits,
    totalCredits,
    isBalanced: totalDebits > 0 && Math.abs(totalDebits - totalCredits) < 0.005,
  };
}

export function buildApAgingReport(
  invoices: SupplierInvoice[],
  payments: PaymentRecord[],
  options?: {
    asOfDate?: string;
    supplierId?: string;
    fromDate?: string;
    toDate?: string;
    includePendingApproval?: boolean;
  }
): ApAgingSummary {
  const asOfDate = options?.asOfDate || todayISO();
  const categoryTotals: Record<AgingCategory, number> = {
    'Not Due': 0,
    '1–30 days overdue': 0,
    '31–60 days overdue': 0,
    '61–90 days overdue': 0,
    'Over 90 days overdue': 0,
  };
  const categoryCounts: Record<AgingCategory, number> = {
    'Not Due': 0,
    '1–30 days overdue': 0,
    '31–60 days overdue': 0,
    '61–90 days overdue': 0,
    'Over 90 days overdue': 0,
  };

  const rows: ApAgingRow[] = [];

  for (const inv of invoices) {
    // Exclude Draft, Rejected, and Paid invoices from outstanding aging
    const eligibleStatus =
      inv.status === 'Approved' ||
      inv.status === 'Partially Paid' ||
      (options?.includePendingApproval && inv.status === 'Pending Approval');

    if (!eligibleStatus) continue;
    if (options?.supplierId && options.supplierId !== 'ALL' && inv.supplierId !== options.supplierId) {
      continue;
    }
    if (options?.fromDate && inv.invoiceDate < options.fromDate) continue;
    if (options?.toDate && inv.invoiceDate > options.toDate) continue;

    const amountPaid = getInvoicePaidAmount(inv.id, payments);
    const outstandingBalance = Math.max(0, round2(inv.invoiceTotal - amountPaid));
    if (outstandingBalance <= 0) continue;

    const daysOverdue = computeDaysOverdue(inv.dueDate, asOfDate);
    const agingCategory = getAgingCategory(daysOverdue);

    rows.push({
      invoice: inv,
      amountPaid,
      outstandingBalance,
      daysOverdue,
      agingCategory,
    });

    categoryTotals[agingCategory] = round2(categoryTotals[agingCategory] + outstandingBalance);
    categoryCounts[agingCategory] += 1;
  }

  rows.sort((a, b) => b.daysOverdue - a.daysOverdue);

  const totalOutstandingPayables = round2(
    rows.reduce((sum, r) => sum + r.outstandingBalance, 0)
  );

  return {
    rows,
    totalOutstandingPayables,
    categoryTotals,
    categoryCounts,
  };
}

export function buildProfitAndLossReport(
  invoices: SupplierInvoice[],
  customerInvoices: CustomerInvoice[],
  options?: {
    fromDate?: string;
    toDate?: string;
  }
): ProfitAndLossSummary {
  const filteredRevenue = customerInvoices.filter((ci) => {
    if (options?.fromDate && ci.invoiceDate < options.fromDate) return false;
    if (options?.toDate && ci.invoiceDate > options.toDate) return false;
    return true;
  });

  // Only approved / posted supplier invoices are recognized as expenses (never double-count payments)
  const filteredExpenses = invoices.filter((inv) => {
    if (!isPostedApStatus(inv.status)) return false;
    if (options?.fromDate && inv.invoiceDate < options.fromDate) return false;
    if (options?.toDate && inv.invoiceDate > options.toDate) return false;
    return true;
  });

  const totalRevenue = round2(filteredRevenue.reduce((sum, ci) => sum + ci.amount, 0));
  const recognizedExpenses = round2(
    filteredExpenses.reduce((sum, inv) => sum + inv.expenseAmount, 0)
  );
  const netProfitOrLoss = round2(totalRevenue - recognizedExpenses);
  const profitMarginPercent =
    totalRevenue > 0 ? round2((netProfitOrLoss / totalRevenue) * 100) : null;

  const catMap = new Map<ExpenseCategory, number>();
  for (const inv of filteredExpenses) {
    catMap.set(
      inv.expenseCategory,
      round2((catMap.get(inv.expenseCategory) || 0) + inv.expenseAmount)
    );
  }

  const expenseByCategory = Array.from(catMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: recognizedExpenses > 0 ? round2((amount / recognizedExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalRevenue,
    recognizedExpenses,
    netProfitOrLoss,
    profitMarginPercent,
    expenseByCategory,
    revenueInvoiceCount: filteredRevenue.length,
    expenseInvoiceCount: filteredExpenses.length,
  };
}

export function buildApInvoiceJournalEntry(
  invoice: SupplierInvoice,
  journalNumber: number
): JournalEntry {
  const lines: JournalLine[] = [
    {
      id: `${invoice.id}-jl-1`,
      account: `Expense — ${invoice.expenseCategory}`,
      debit: round2(invoice.expenseAmount),
      credit: 0,
    },
  ];

  if (invoice.gstAmount > 0) {
    lines.push({
      id: `${invoice.id}-jl-2`,
      account: `Input GST (${invoice.gstRate}%)`,
      debit: round2(invoice.gstAmount),
      credit: 0,
    });
  }

  lines.push({
    id: `${invoice.id}-jl-3`,
    account: 'Accounts Payable',
    debit: 0,
    credit: round2(invoice.invoiceTotal),
  });

  return {
    id: `je-ap-inv-${invoice.id}`,
    journalId: `JE-${journalNumber}`,
    transactionDate: invoice.approvedAt ? invoice.approvedAt.slice(0, 10) : invoice.invoiceDate,
    reference: invoice.invoiceNumber,
    sourceType: 'AP_INVOICE',
    sourceId: invoice.id,
    description: `Supplier invoice approved — ${invoice.supplierName} (${invoice.description})`,
    lines,
    createdAt: invoice.approvedAt || invoice.createdAt,
    isDemoData: invoice.isDemoData,
  };
}

export function buildApPaymentJournalEntry(
  payment: PaymentRecord,
  journalNumber: number
): JournalEntry {
  return {
    id: `je-ap-pay-${payment.id}`,
    journalId: `JE-${journalNumber}`,
    transactionDate: payment.paymentDate,
    reference: payment.paymentReference,
    sourceType: 'AP_PAYMENT',
    sourceId: payment.id,
    description: `Supplier payment (${payment.paymentMethod}) against ${payment.invoiceNumber} — ${payment.supplierName}`,
    lines: [
      {
        id: `${payment.id}-jl-1`,
        account: 'Accounts Payable',
        debit: round2(payment.amount),
        credit: 0,
      },
      {
        id: `${payment.id}-jl-2`,
        account: 'Cash / Bank',
        debit: 0,
        credit: round2(payment.amount),
      },
    ],
    createdAt: payment.createdAt,
    isDemoData: payment.isDemoData,
  };
}

export function buildArInvoiceJournalEntry(
  invoice: CustomerInvoice,
  journalNumber: number
): JournalEntry {
  return {
    id: `je-ar-inv-${invoice.id}`,
    journalId: `JE-${journalNumber}`,
    transactionDate: invoice.invoiceDate,
    reference: invoice.invoiceNumber,
    sourceType: 'AR_INVOICE',
    sourceId: invoice.id,
    description: `Customer invoice issued — ${invoice.customerName} (${invoice.description})`,
    lines: [
      {
        id: `${invoice.id}-jl-1`,
        account: 'Accounts Receivable',
        debit: round2(invoice.amount),
        credit: 0,
      },
      {
        id: `${invoice.id}-jl-2`,
        account: `Revenue — ${invoice.revenueCategory}`,
        debit: 0,
        credit: round2(invoice.amount),
      },
    ],
    createdAt: invoice.createdAt,
    isDemoData: invoice.isDemoData,
  };
}

export function buildArReceiptJournalEntry(
  receipt: CustomerReceipt,
  journalNumber: number
): JournalEntry {
  return {
    id: `je-ar-rec-${receipt.id}`,
    journalId: `JE-${journalNumber}`,
    transactionDate: receipt.receiptDate,
    reference: receipt.receiptReference,
    sourceType: 'AR_RECEIPT',
    sourceId: receipt.id,
    description: `Customer receipt (${receipt.paymentMethod}) against ${receipt.invoiceNumber} — ${receipt.customerName}`,
    lines: [
      {
        id: `${receipt.id}-jl-1`,
        account: 'Cash / Bank',
        debit: round2(receipt.amount),
        credit: 0,
      },
      {
        id: `${receipt.id}-jl-2`,
        account: 'Accounts Receivable',
        debit: 0,
        credit: round2(receipt.amount),
      },
    ],
    createdAt: receipt.createdAt,
    isDemoData: receipt.isDemoData,
  };
}

export function computeDashboardMetrics(state: FinanceState, asOfDate: string = todayISO()) {
  const aging = buildApAgingReport(state.invoices, state.payments, { asOfDate });
  const pnl = buildProfitAndLossReport(state.invoices, state.customerInvoices);

  const totalPayablesOutstanding = aging.totalOutstandingPayables;

  const totalReceivablesOutstanding = round2(
    state.customerInvoices.reduce(
      (sum, ci) => sum + getCustomerInvoiceOutstanding(ci, state.customerReceipts),
      0
    )
  );

  const pendingInvoicesCount = state.invoices.filter(
    (inv) => inv.status === 'Pending Approval' || inv.status === 'Draft'
  ).length;

  const overdueInvoicesCount = aging.rows.filter((r) => r.daysOverdue > 0).length;

  const glTotals = state.journalEntries.reduce(
    (acc, je) => {
      const t = computeJournalEntryTotals(je.lines);
      return {
        debits: round2(acc.debits + t.totalDebits),
        credits: round2(acc.credits + t.totalCredits),
      };
    },
    { debits: 0, credits: 0 }
  );

  return {
    totalPayablesOutstanding,
    totalReceivablesOutstanding,
    pendingInvoicesCount,
    overdueInvoicesCount,
    recordedRevenue: pnl.totalRevenue,
    recognizedExpenses: pnl.recognizedExpenses,
    netProfitOrLoss: pnl.netProfitOrLoss,
    profitMarginPercent: pnl.profitMarginPercent,
    aging,
    pnl,
    glBalanced: Math.abs(glTotals.debits - glTotals.credits) < 0.005,
    glTotalDebits: glTotals.debits,
    glTotalCredits: glTotals.credits,
  };
}

export function computeCustomerInvoiceStatus(
  invoiceAmount: number,
  totalReceived: number
): CustomerInvoiceStatus {
  if (totalReceived <= 0) return 'Issued';
  if (round2(totalReceived) >= round2(invoiceAmount)) return 'Paid';
  return 'Partially Paid';
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
