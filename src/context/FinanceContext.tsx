import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createSeedState } from '../data/seedData';
import {
  AuditEvent,
  Customer,
  CustomerInvoice,
  CustomerReceipt,
  ExpenseCategory,
  FinanceState,
  InvoiceValidationErrors,
  JournalEntry,
  JournalLine,
  PageId,
  PaymentMethod,
  PaymentRecord,
  PaymentValidationErrors,
  SettingsTabId,
  Supplier,
  SupplierInvoice,
} from '../types/finance';
import {
  buildApInvoiceJournalEntry,
  buildApPaymentJournalEntry,
  buildArInvoiceJournalEntry,
  buildArReceiptJournalEntry,
  calculateGstAndTotal,
  computeCustomerInvoiceStatus,
  computeJournalEntryTotals,
  formatINR,
  getCustomerInvoiceOutstanding,
  getCustomerInvoiceReceivedAmount,
  getInvoicePaidAmount,
  parseIsoDateUTC,
  round2,
  validatePayment,
  validateStatusTransition,
  validateSupplierInvoice,
} from '../utils/financeEngine';

const STORAGE_KEY = 'ofms_edu_prototype_v1';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

interface CreateInvoiceInput {
  invoiceNumber: string;
  supplierId: string;
  invoiceDate: string;
  dueDate: string;
  description: string;
  expenseCategory: ExpenseCategory;
  expenseAmount: number;
  gstRate: number;
}

interface RecordPaymentInput {
  paymentReference: string;
  invoiceId: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  amount: number;
  notes?: string;
}

interface FinanceContextValue {
  state: FinanceState;
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;
  selectedInvoiceId: string;
  setSelectedInvoiceId: (id: string) => void;
  navigateToInvoice: (invoiceId: string) => void;
  settingsTab: SettingsTabId;
  setSettingsTab: (tab: SettingsTabId) => void;
  navigateToSettings: (tab: SettingsTabId) => void;
  openCreateInvoiceOnAp: boolean;
  setOpenCreateInvoiceOnAp: (open: boolean) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (type: ToastMessage['type'], title: string, detail?: string) => void;
  createSupplierInvoice: (
    input: CreateInvoiceInput,
    submitForApproval?: boolean
  ) => { ok: boolean; invoice?: SupplierInvoice; errors?: InvoiceValidationErrors };
  submitInvoiceForApproval: (invoiceId: string) => { ok: boolean; message: string };
  approveInvoice: (invoiceId: string) => { ok: boolean; message: string };
  rejectInvoice: (invoiceId: string, reason: string) => { ok: boolean; message: string };
  recordPayment: (
    input: RecordPaymentInput
  ) => { ok: boolean; payment?: PaymentRecord; errors?: PaymentValidationErrors };
  createSupplier: (
    input: Omit<Supplier, 'id' | 'isDemoData'>
  ) => { ok: boolean; message: string; supplier?: Supplier };
  updateSupplier: (
    id: string,
    input: Omit<Supplier, 'id' | 'isDemoData'>
  ) => { ok: boolean; message: string };
  createCustomer: (
    input: Omit<Customer, 'id' | 'isDemoData'>
  ) => { ok: boolean; message: string; customer?: Customer };
  createCustomerInvoice: (input: {
    invoiceNumber: string;
    customerId: string;
    invoiceDate: string;
    dueDate: string;
    description: string;
    revenueCategory: string;
    amount: number;
  }) => { ok: boolean; message: string; invoice?: CustomerInvoice };
  recordCustomerReceipt: (input: {
    receiptReference: string;
    customerInvoiceId: string;
    receiptDate: string;
    paymentMethod: PaymentMethod;
    amount: number;
  }) => { ok: boolean; message: string };
  createManualJournalEntry: (input: {
    transactionDate: string;
    reference: string;
    description: string;
    lines: { account: string; debit: number; credit: number }[];
  }) => { ok: boolean; message: string };
  resetDemoData: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadInitialState(): FinanceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as FinanceState;
    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray(parsed.suppliers) &&
      Array.isArray(parsed.invoices) &&
      Array.isArray(parsed.payments) &&
      Array.isArray(parsed.journalEntries)
    ) {
      return parsed;
    }
  } catch {
    // Fallback to clean seed state if localStorage is corrupted
  }
  const seeded = createSeedState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
  return seeded;
}

function nextJournalNumber(entries: JournalEntry[]): number {
  let maxNum = 1000;
  for (const je of entries) {
    const m = /^JE-(\d+)$/.exec(je.journalId);
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return maxNum + 1;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinanceState>(loadInitialState);
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('inv-1001');
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('general');
  const [openCreateInvoiceOnAp, setOpenCreateInvoiceOnAp] = useState<boolean>(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors if blocked
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = uid('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const navigateToInvoice = useCallback((invoiceId: string) => {
    setSelectedInvoiceId(invoiceId);
    setCurrentPage('invoice-detail');
  }, []);

  const navigateToSettings = useCallback((tab: SettingsTabId) => {
    setSettingsTab(tab);
    setCurrentPage('settings');
  }, []);

  const createSupplierInvoice = useCallback(
    (input: CreateInvoiceInput, submitForApproval = true) => {
      const errors = validateSupplierInvoice(input, state.invoices);
      if (Object.keys(errors).length > 0) {
        return { ok: false, errors };
      }

      const supplier = state.suppliers.find((s) => s.id === input.supplierId);
      if (!supplier) {
        return { ok: false, errors: { supplierId: 'Selected supplier does not exist.' } };
      }

      const calc = calculateGstAndTotal(input.expenseAmount, input.gstRate);
      const nowIso = new Date().toISOString();
      const status = submitForApproval ? 'Pending Approval' : 'Draft';

      const newInvoice: SupplierInvoice = {
        id: uid('inv'),
        invoiceNumber: input.invoiceNumber.trim(),
        supplierId: supplier.id,
        supplierName: supplier.name,
        invoiceDate: input.invoiceDate,
        dueDate: input.dueDate,
        description: input.description.trim(),
        expenseCategory: input.expenseCategory,
        expenseAmount: calc.expenseAmount,
        gstRate: input.gstRate,
        gstAmount: calc.gstAmount,
        invoiceTotal: calc.invoiceTotal,
        status,
        createdAt: nowIso,
        isDemoData: false,
      };

      const evt: AuditEvent = {
        id: uid('evt'),
        timestamp: nowIso,
        eventType: submitForApproval ? 'INVOICE_SUBMITTED' : 'INVOICE_CREATED',
        reference: newInvoice.invoiceNumber,
        actor: 'Priya Nair (AP Executive)',
        summary: `${submitForApproval ? 'Created and submitted' : 'Saved Draft'} invoice ${newInvoice.invoiceNumber} for ${supplier.name} (${formatINR(newInvoice.invoiceTotal)}).`,
        amount: newInvoice.invoiceTotal,
      };

      setState((prev) => ({
        ...prev,
        invoices: [newInvoice, ...prev.invoices],
        auditEvents: [evt, ...prev.auditEvents],
      }));

      pushToast(
        'success',
        `Invoice ${newInvoice.invoiceNumber} saved (${status})`,
        `Total ${formatINR(newInvoice.invoiceTotal)} including ${newInvoice.gstRate}% GST.`
      );
      return { ok: true, invoice: newInvoice };
    },
    [state.invoices, state.suppliers, pushToast]
  );

  const submitInvoiceForApproval = useCallback(
    (invoiceId: string) => {
      const inv = state.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, message: 'Invoice not found.' };
      const check = validateStatusTransition(inv.status, 'Pending Approval');
      if (!check.valid) return { ok: false, message: check.message || 'Invalid transition.' };

      const nowIso = new Date().toISOString();
      const evt: AuditEvent = {
        id: uid('evt'),
        timestamp: nowIso,
        eventType: 'INVOICE_SUBMITTED',
        reference: inv.invoiceNumber,
        actor: 'Priya Nair (AP Executive)',
        summary: `Submitted ${inv.invoiceNumber} (${inv.supplierName}, ${formatINR(inv.invoiceTotal)}) for approval.`,
        amount: inv.invoiceTotal,
      };

      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((item) =>
          item.id === invoiceId
            ? { ...item, status: 'Pending Approval', rejectionReason: undefined }
            : item
        ),
        auditEvents: [evt, ...prev.auditEvents],
      }));

      pushToast('success', `${inv.invoiceNumber} submitted for approval`);
      return { ok: true, message: 'Submitted for approval.' };
    },
    [state.invoices, pushToast]
  );

  const approveInvoice = useCallback(
    (invoiceId: string) => {
      const inv = state.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, message: 'Invoice not found.' };
      const check = validateStatusTransition(inv.status, 'Approved');
      if (!check.valid) return { ok: false, message: check.message || 'Invalid transition.' };

      const nowIso = new Date().toISOString();
      const updatedInvoice: SupplierInvoice = {
        ...inv,
        status: 'Approved',
        approvedAt: nowIso,
      };

      setState((prev) => {
        const alreadyPosted = prev.journalEntries.some(
          (je) => je.sourceType === 'AP_INVOICE' && je.sourceId === inv.id
        );
        const newEntries = alreadyPosted
          ? prev.journalEntries
          : [
              buildApInvoiceJournalEntry(updatedInvoice, nextJournalNumber(prev.journalEntries)),
              ...prev.journalEntries,
            ];

        const evt: AuditEvent = {
          id: uid('evt'),
          timestamp: nowIso,
          eventType: 'INVOICE_APPROVED',
          reference: inv.invoiceNumber,
          actor: 'Aarav Mehta (Finance Manager)',
          summary: `Approved ${inv.invoiceNumber} (${inv.supplierName}, ${formatINR(inv.invoiceTotal)}) and posted balanced General Ledger entry.`,
          amount: inv.invoiceTotal,
        };

        return {
          ...prev,
          invoices: prev.invoices.map((item) => (item.id === invoiceId ? updatedInvoice : item)),
          journalEntries: newEntries,
          auditEvents: [evt, ...prev.auditEvents],
        };
      });

      pushToast(
        'success',
        `${inv.invoiceNumber} approved`,
        'Balanced General Ledger journal entry posted automatically.'
      );
      return { ok: true, message: 'Invoice approved and posted to General Ledger.' };
    },
    [state.invoices, pushToast]
  );

  const rejectInvoice = useCallback(
    (invoiceId: string, reason: string) => {
      const inv = state.invoices.find((i) => i.id === invoiceId);
      if (!inv) return { ok: false, message: 'Invoice not found.' };
      const check = validateStatusTransition(inv.status, 'Rejected');
      if (!check.valid) return { ok: false, message: check.message || 'Invalid transition.' };
      const cleanReason = reason.trim();
      if (!cleanReason) {
        return { ok: false, message: 'Please provide a rejection reason.' };
      }

      const nowIso = new Date().toISOString();
      const evt: AuditEvent = {
        id: uid('evt'),
        timestamp: nowIso,
        eventType: 'INVOICE_REJECTED',
        reference: inv.invoiceNumber,
        actor: 'Aarav Mehta (Finance Manager)',
        summary: `Rejected ${inv.invoiceNumber} (${inv.supplierName}, ${formatINR(inv.invoiceTotal)}) — ${cleanReason}`,
        amount: inv.invoiceTotal,
      };

      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((item) =>
          item.id === invoiceId
            ? {
                ...item,
                status: 'Rejected',
                rejectedAt: nowIso,
                rejectionReason: cleanReason,
              }
            : item
        ),
        auditEvents: [evt, ...prev.auditEvents],
      }));

      pushToast('info', `${inv.invoiceNumber} rejected`, cleanReason);
      return { ok: true, message: 'Invoice rejected.' };
    },
    [state.invoices, pushToast]
  );

  const recordPayment = useCallback(
    (input: RecordPaymentInput) => {
      const errors = validatePayment(input, state.invoices, state.payments);
      if (Object.keys(errors).length > 0) {
        return { ok: false, errors };
      }

      const invoice = state.invoices.find((i) => i.id === input.invoiceId)!;
      const nowIso = new Date().toISOString();
      const payAmt = round2(input.amount);

      const newPayment: PaymentRecord = {
        id: uid('pay'),
        paymentReference: input.paymentReference.trim(),
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        supplierId: invoice.supplierId,
        supplierName: invoice.supplierName,
        paymentDate: input.paymentDate,
        paymentMethod: input.paymentMethod,
        amount: payAmt,
        notes: input.notes?.trim() || undefined,
        createdAt: nowIso,
        isDemoData: false,
      };

      const updatedPaidTotal = round2(
        getInvoicePaidAmount(invoice.id, state.payments) + payAmt
      );
      const remaining = Math.max(0, round2(invoice.invoiceTotal - updatedPaidTotal));
      const nextStatus = remaining === 0 ? 'Paid' : 'Partially Paid';

      setState((prev) => {
        const alreadyPosted = prev.journalEntries.some(
          (je) => je.sourceType === 'AP_PAYMENT' && je.sourceId === newPayment.id
        );
        const nextEntries = alreadyPosted
          ? prev.journalEntries
          : [
              buildApPaymentJournalEntry(newPayment, nextJournalNumber(prev.journalEntries)),
              ...prev.journalEntries,
            ];

        const evt: AuditEvent = {
          id: uid('evt'),
          timestamp: nowIso,
          eventType: 'PAYMENT_RECORDED',
          reference: newPayment.paymentReference,
          actor: 'Aarav Mehta (Finance Manager)',
          summary: `Recorded ${formatINR(payAmt)} (${newPayment.paymentMethod}) against ${invoice.invoiceNumber}. Remaining balance: ${formatINR(remaining)}.`,
          amount: payAmt,
        };

        return {
          ...prev,
          payments: [newPayment, ...prev.payments],
          invoices: prev.invoices.map((item) =>
            item.id === invoice.id ? { ...item, status: nextStatus } : item
          ),
          journalEntries: nextEntries,
          auditEvents: [evt, ...prev.auditEvents],
        };
      });

      pushToast(
        'success',
        `Payment ${newPayment.paymentReference} recorded`,
        `${formatINR(payAmt)} paid against ${invoice.invoiceNumber}. Status: ${nextStatus}.`
      );
      return { ok: true, payment: newPayment };
    },
    [state.invoices, state.payments, pushToast]
  );

  const createSupplier = useCallback(
    (input: Omit<Supplier, 'id' | 'isDemoData'>) => {
      const cleanName = input.name.trim();
      if (!cleanName) return { ok: false, message: 'Supplier name is required.' };
      if (
        state.suppliers.some((s) => s.name.trim().toLowerCase() === cleanName.toLowerCase())
      ) {
        return { ok: false, message: `Supplier "${cleanName}" already exists.` };
      }

      const newSupplier: Supplier = {
        id: uid('sup'),
        ...input,
        name: cleanName,
        gstin: input.gstin.trim().toUpperCase(),
        isDemoData: false,
      };
      const evt: AuditEvent = {
        id: uid('evt'),
        timestamp: new Date().toISOString(),
        eventType: 'SUPPLIER_ADDED',
        reference: newSupplier.gstin || newSupplier.name,
        actor: 'Priya Nair (AP Executive)',
        summary: `Added supplier master record: ${newSupplier.name} (${newSupplier.city}).`,
      };

      setState((prev) => ({
        ...prev,
        suppliers: [...prev.suppliers, newSupplier],
        auditEvents: [evt, ...prev.auditEvents],
      }));
      pushToast('success', `Supplier "${newSupplier.name}" added`);
      return { ok: true, message: 'Supplier created.', supplier: newSupplier };
    },
    [state.suppliers, pushToast]
  );

  const updateSupplier = useCallback(
    (id: string, input: Omit<Supplier, 'id' | 'isDemoData'>) => {
      const cleanName = input.name.trim();
      if (!cleanName) return { ok: false, message: 'Supplier name is required.' };

      const evt: AuditEvent = {
        id: uid('evt'),
        timestamp: new Date().toISOString(),
        eventType: 'SUPPLIER_UPDATED',
        reference: input.gstin.trim().toUpperCase() || cleanName,
        actor: 'Priya Nair (AP Executive)',
        summary: `Updated supplier master details for ${cleanName}.`,
      };

      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) =>
          s.id === id ? { ...s, ...input, name: cleanName, gstin: input.gstin.trim().toUpperCase() } : s
        ),
        invoices: prev.invoices.map((inv) =>
          inv.supplierId === id ? { ...inv, supplierName: cleanName } : inv
        ),
        payments: prev.payments.map((pay) =>
          pay.supplierId === id ? { ...pay, supplierName: cleanName } : pay
        ),
        auditEvents: [evt, ...prev.auditEvents],
      }));
      pushToast('success', `Supplier "${cleanName}" updated`);
      return { ok: true, message: 'Supplier updated.' };
    },
    [pushToast]
  );

  const createCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'isDemoData'>) => {
      const cleanName = input.name.trim();
      if (!cleanName) return { ok: false, message: 'Customer name is required.' };
      if (
        state.customers.some((c) => c.name.trim().toLowerCase() === cleanName.toLowerCase())
      ) {
        return { ok: false, message: `Customer "${cleanName}" already exists.` };
      }

      const customer: Customer = {
        id: uid('cust'),
        ...input,
        name: cleanName,
        gstin: input.gstin.trim().toUpperCase(),
        isDemoData: false,
      };
      setState((prev) => ({
        ...prev,
        customers: [...prev.customers, customer],
      }));
      pushToast('success', `Customer "${cleanName}" added`);
      return { ok: true, message: 'Customer added.', customer };
    },
    [state.customers, pushToast]
  );

  const createCustomerInvoice = useCallback(
    (input: {
      invoiceNumber: string;
      customerId: string;
      invoiceDate: string;
      dueDate: string;
      description: string;
      revenueCategory: string;
      amount: number;
    }) => {
      const cleanNum = input.invoiceNumber.trim();
      if (!cleanNum) return { ok: false, message: 'Customer invoice number is required.' };
      if (
        state.customerInvoices.some(
          (ci) => ci.invoiceNumber.trim().toLowerCase() === cleanNum.toLowerCase()
        )
      ) {
        return { ok: false, message: `Duplicate AR invoice number "${cleanNum}".` };
      }
      const customer = state.customers.find((c) => c.id === input.customerId);
      if (!customer) return { ok: false, message: 'Select a valid customer.' };

      const invUtc = parseIsoDateUTC(input.invoiceDate);
      const dueUtc = parseIsoDateUTC(input.dueDate);
      if (invUtc === null || dueUtc === null || dueUtc < invUtc) {
        return { ok: false, message: 'Ensure valid invoice and due dates (due >= invoice).' };
      }
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, message: 'Invoice amount must be greater than ₹0.' };
      }

      const nowIso = new Date().toISOString();
      const newAr: CustomerInvoice = {
        id: uid('ar'),
        invoiceNumber: cleanNum,
        customerId: customer.id,
        customerName: customer.name,
        invoiceDate: input.invoiceDate,
        dueDate: input.dueDate,
        description: input.description.trim() || 'Enterprise Services',
        revenueCategory: input.revenueCategory.trim() || 'Consulting Services',
        amount: round2(input.amount),
        status: 'Issued',
        createdAt: nowIso,
        isDemoData: false,
      };

      setState((prev) => {
        const je = buildArInvoiceJournalEntry(newAr, nextJournalNumber(prev.journalEntries));
        const evt: AuditEvent = {
          id: uid('evt'),
          timestamp: nowIso,
          eventType: 'AR_INVOICE_CREATED',
          reference: newAr.invoiceNumber,
          actor: 'Aarav Mehta (Finance Manager)',
          summary: `Issued customer invoice ${newAr.invoiceNumber} to ${customer.name} (${formatINR(newAr.amount)}).`,
          amount: newAr.amount,
        };
        return {
          ...prev,
          customerInvoices: [newAr, ...prev.customerInvoices],
          journalEntries: [je, ...prev.journalEntries],
          auditEvents: [evt, ...prev.auditEvents],
        };
      });

      pushToast('success', `Customer invoice ${newAr.invoiceNumber} issued`);
      return { ok: true, message: 'Customer invoice issued.', invoice: newAr };
    },
    [state.customerInvoices, state.customers, pushToast]
  );

  const recordCustomerReceipt = useCallback(
    (input: {
      receiptReference: string;
      customerInvoiceId: string;
      receiptDate: string;
      paymentMethod: PaymentMethod;
      amount: number;
    }) => {
      const cleanRef = input.receiptReference.trim();
      if (!cleanRef) return { ok: false, message: 'Receipt reference is required.' };
      if (
        state.customerReceipts.some(
          (r) => r.receiptReference.trim().toLowerCase() === cleanRef.toLowerCase()
        )
      ) {
        return { ok: false, message: `Duplicate receipt reference "${cleanRef}".` };
      }
      const arInv = state.customerInvoices.find((ci) => ci.id === input.customerInvoiceId);
      if (!arInv) return { ok: false, message: 'Customer invoice not found.' };

      const outstanding = getCustomerInvoiceOutstanding(arInv, state.customerReceipts);
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { ok: false, message: 'Receipt amount must be greater than ₹0.' };
      }
      if (round2(input.amount) > outstanding) {
        return {
          ok: false,
          message: `Receipt ${formatINR(input.amount)} exceeds outstanding balance ${formatINR(outstanding)}.`,
        };
      }

      const nowIso = new Date().toISOString();
      const recAmt = round2(input.amount);
      const receipt: CustomerReceipt = {
        id: uid('rec'),
        receiptReference: cleanRef,
        customerInvoiceId: arInv.id,
        invoiceNumber: arInv.invoiceNumber,
        customerName: arInv.customerName,
        receiptDate: input.receiptDate,
        paymentMethod: input.paymentMethod,
        amount: recAmt,
        createdAt: nowIso,
        isDemoData: false,
      };

      const totalReceived = round2(
        getCustomerInvoiceReceivedAmount(arInv.id, state.customerReceipts) + recAmt
      );
      const nextStatus = computeCustomerInvoiceStatus(arInv.amount, totalReceived);

      setState((prev) => {
        const je = buildArReceiptJournalEntry(receipt, nextJournalNumber(prev.journalEntries));
        const evt: AuditEvent = {
          id: uid('evt'),
          timestamp: nowIso,
          eventType: 'AR_RECEIPT_RECORDED',
          reference: receipt.receiptReference,
          actor: 'Aarav Mehta (Finance Manager)',
          summary: `Recorded receipt ${formatINR(recAmt)} against ${arInv.invoiceNumber} (${arInv.customerName}).`,
          amount: recAmt,
        };
        return {
          ...prev,
          customerReceipts: [receipt, ...prev.customerReceipts],
          customerInvoices: prev.customerInvoices.map((ci) =>
            ci.id === arInv.id ? { ...ci, status: nextStatus } : ci
          ),
          journalEntries: [je, ...prev.journalEntries],
          auditEvents: [evt, ...prev.auditEvents],
        };
      });

      pushToast('success', `Receipt ${receipt.receiptReference} recorded`);
      return { ok: true, message: 'Receipt recorded.' };
    },
    [state.customerInvoices, state.customerReceipts, pushToast]
  );

  const createManualJournalEntry = useCallback(
    (input: {
      transactionDate: string;
      reference: string;
      description: string;
      lines: { account: string; debit: number; credit: number }[];
    }) => {
      if (parseIsoDateUTC(input.transactionDate) === null) {
        return { ok: false, message: 'Enter a valid transaction date.' };
      }
      if (!input.reference.trim()) {
        return { ok: false, message: 'Journal reference is required.' };
      }
      if (!input.description.trim()) {
        return { ok: false, message: 'Journal description is required.' };
      }

      const validLines: JournalLine[] = input.lines
        .filter((l) => l.account.trim() && (l.debit > 0 || l.credit > 0))
        .map((l, idx) => ({
          id: uid(`jl-${idx}`),
          account: l.account.trim(),
          debit: round2(Math.max(0, l.debit)),
          credit: round2(Math.max(0, l.credit)),
        }));

      if (validLines.length < 2) {
        return { ok: false, message: 'A journal entry requires at least two valid lines.' };
      }

      const totals = computeJournalEntryTotals(validLines);
      if (!totals.isBalanced) {
        return {
          ok: false,
          message: `Unbalanced journal rejected: Total Debits (${formatINR(totals.totalDebits)}) must equal Total Credits (${formatINR(totals.totalCredits)}).`,
        };
      }

      const nowIso = new Date().toISOString();
      setState((prev) => {
        const entry: JournalEntry = {
          id: uid('je-man'),
          journalId: `JE-${nextJournalNumber(prev.journalEntries)}`,
          transactionDate: input.transactionDate,
          reference: input.reference.trim(),
          sourceType: 'MANUAL',
          sourceId: uid('manual'),
          description: input.description.trim(),
          lines: validLines,
          createdAt: nowIso,
          isDemoData: false,
        };
        const evt: AuditEvent = {
          id: uid('evt'),
          timestamp: nowIso,
          eventType: 'JOURNAL_POSTED',
          reference: entry.journalId,
          actor: 'Aarav Mehta (Finance Manager)',
          summary: `Posted manual balanced journal ${entry.journalId} (${formatINR(totals.totalDebits)}).`,
          amount: totals.totalDebits,
        };
        return {
          ...prev,
          journalEntries: [entry, ...prev.journalEntries],
          auditEvents: [evt, ...prev.auditEvents],
        };
      });

      pushToast('success', 'Balanced journal entry posted to General Ledger');
      return { ok: true, message: 'Journal posted.' };
    },
    [pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    const resetEvt: AuditEvent = {
      id: uid('evt-reset'),
      timestamp: new Date().toISOString(),
      eventType: 'SYSTEM_RESET',
      reference: 'DEMO-RESET',
      actor: 'System Administrator',
      summary: 'Reset application storage to baseline educational demo dataset (including INV-1001).',
    };
    const nextState: FinanceState = {
      ...fresh,
      auditEvents: [resetEvt, ...fresh.auditEvents],
    };
    setState(nextState);
    setSelectedInvoiceId('inv-1001');
    pushToast(
      'info',
      'Demo data restored',
      'All sample records including INV-1001 have been reset cleanly.'
    );
  }, [pushToast]);

  return (
    <FinanceContext.Provider
      value={{
        state,
        currentPage,
        setCurrentPage,
        selectedInvoiceId,
        setSelectedInvoiceId,
        navigateToInvoice,
        settingsTab,
        setSettingsTab,
        navigateToSettings,
        openCreateInvoiceOnAp,
        setOpenCreateInvoiceOnAp,
        globalSearchQuery,
        setGlobalSearchQuery,
        toasts,
        dismissToast,
        pushToast,
        createSupplierInvoice,
        submitInvoiceForApproval,
        approveInvoice,
        rejectInvoice,
        recordPayment,
        createSupplier,
        updateSupplier,
        createCustomer,
        createCustomerInvoice,
        recordCustomerReceipt,
        createManualJournalEntry,
        resetDemoData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
