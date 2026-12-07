export type InvoiceStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Partially Paid'
  | 'Paid';

export type CustomerInvoiceStatus = 'Issued' | 'Partially Paid' | 'Paid';

export type PaymentMethod =
  | 'NEFT'
  | 'RTGS'
  | 'IMPS'
  | 'UPI'
  | 'Corporate Cheque'
  | 'Bank Transfer';

export type ExpenseCategory =
  | 'Office Supplies'
  | 'Cloud & IT Infrastructure'
  | 'Professional Services'
  | 'Logistics & Courier'
  | 'Facility Management'
  | 'Telecommunications'
  | 'Hardware & Equipment'
  | 'Travel & Conveyance';

export type AgingCategory =
  | 'Not Due'
  | '1–30 days overdue'
  | '31–60 days overdue'
  | '61–90 days overdue'
  | 'Over 90 days overdue';

export type PageId =
  | 'dashboard'
  | 'accounts-payable'
  | 'suppliers'
  | 'invoice-detail'
  | 'payments'
  | 'accounts-receivable'
  | 'general-ledger'
  | 'reports'
  | 'transactions'
  | 'settings';

export type SettingsTabId =
  | 'general'
  | 'qa-tests'
  | 'screenshots'
  | 'ia2-q5'
  | 'group-q6'
  | 'publishing';

export interface Supplier {
  id: string;
  name: string;
  gstin: string;
  category: ExpenseCategory;
  email: string;
  phone: string;
  city: string;
  paymentTermsDays: number;
  isDemoData?: boolean;
}

export interface SupplierInvoice {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  invoiceDate: string;
  dueDate: string;
  description: string;
  expenseCategory: ExpenseCategory;
  expenseAmount: number;
  gstRate: number;
  gstAmount: number;
  invoiceTotal: number;
  status: InvoiceStatus;
  createdAt: string;
  approvedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  isDemoData?: boolean;
}

export interface PaymentRecord {
  id: string;
  paymentReference: string;
  invoiceId: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  amount: number;
  notes?: string;
  createdAt: string;
  isDemoData?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  gstin: string;
  email: string;
  city: string;
  isDemoData?: boolean;
}

export interface CustomerInvoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  invoiceDate: string;
  dueDate: string;
  description: string;
  revenueCategory: string;
  amount: number;
  status: CustomerInvoiceStatus;
  createdAt: string;
  isDemoData?: boolean;
}

export interface CustomerReceipt {
  id: string;
  receiptReference: string;
  customerInvoiceId: string;
  invoiceNumber: string;
  customerName: string;
  receiptDate: string;
  paymentMethod: PaymentMethod;
  amount: number;
  createdAt: string;
  isDemoData?: boolean;
}

export interface JournalLine {
  id: string;
  account: string;
  debit: number;
  credit: number;
}

export type JournalSourceType =
  | 'AP_INVOICE'
  | 'AP_PAYMENT'
  | 'AR_INVOICE'
  | 'AR_RECEIPT'
  | 'MANUAL';

export interface JournalEntry {
  id: string;
  journalId: string;
  transactionDate: string;
  reference: string;
  sourceType: JournalSourceType;
  sourceId: string;
  description: string;
  lines: JournalLine[];
  createdAt: string;
  isDemoData?: boolean;
}

export type AuditEventType =
  | 'INVOICE_CREATED'
  | 'INVOICE_SUBMITTED'
  | 'INVOICE_APPROVED'
  | 'INVOICE_REJECTED'
  | 'PAYMENT_RECORDED'
  | 'AR_INVOICE_CREATED'
  | 'AR_RECEIPT_RECORDED'
  | 'JOURNAL_POSTED'
  | 'SUPPLIER_ADDED'
  | 'SUPPLIER_UPDATED'
  | 'SYSTEM_RESET';

export interface AuditEvent {
  id: string;
  timestamp: string;
  eventType: AuditEventType;
  reference: string;
  actor: string;
  summary: string;
  amount?: number;
  isDemoData?: boolean;
}

export interface FinanceState {
  version: number;
  companyName: string;
  fiscalYear: string;
  suppliers: Supplier[];
  invoices: SupplierInvoice[];
  payments: PaymentRecord[];
  customers: Customer[];
  customerInvoices: CustomerInvoice[];
  customerReceipts: CustomerReceipt[];
  journalEntries: JournalEntry[];
  auditEvents: AuditEvent[];
}

export interface InvoiceValidationErrors {
  invoiceNumber?: string;
  supplierId?: string;
  invoiceDate?: string;
  dueDate?: string;
  description?: string;
  expenseCategory?: string;
  expenseAmount?: string;
  gstRate?: string;
}

export interface PaymentValidationErrors {
  paymentReference?: string;
  invoiceId?: string;
  paymentDate?: string;
  paymentMethod?: string;
  amount?: string;
}

export interface ApAgingRow {
  invoice: SupplierInvoice;
  amountPaid: number;
  outstandingBalance: number;
  daysOverdue: number;
  agingCategory: AgingCategory;
}

export interface ApAgingSummary {
  rows: ApAgingRow[];
  totalOutstandingPayables: number;
  categoryTotals: Record<AgingCategory, number>;
  categoryCounts: Record<AgingCategory, number>;
}

export interface ProfitAndLossSummary {
  totalRevenue: number;
  recognizedExpenses: number;
  netProfitOrLoss: number;
  profitMarginPercent: number | null;
  expenseByCategory: { category: ExpenseCategory; amount: number; percentage: number }[];
  revenueInvoiceCount: number;
  expenseInvoiceCount: number;
}

export interface TestCaseResult {
  id: string;
  name: string;
  category: string;
  steps: string;
  expectedResult: string;
  actualResult: string;
  status: 'Pass' | 'Fail' | 'Not Run';
  executedAt?: string;
  automated: boolean;
}
