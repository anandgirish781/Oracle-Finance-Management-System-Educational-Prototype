import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Play,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFinance } from '../context/FinanceContext';
import { createSeedState } from '../data/seedData';
import { PageId, SettingsTabId, TestCaseResult } from '../types/finance';
import {
  buildApAgingReport,
  buildProfitAndLossReport,
  calculateGstAndTotal,
  computeJournalEntryTotals,
  formatINR,
  getInvoiceOutstandingBalance,
  validatePayment,
  validateStatusTransition,
  validateSupplierInvoice,
} from '../utils/financeEngine';

const TABS: { id: SettingsTabId; label: string }[] = [
  { id: 'general', label: 'System & Data Reset' },
  { id: 'qa-tests', label: 'QA Test Suite' },
  { id: 'screenshots', label: 'Screenshot Checklist (14)' },
  { id: 'ia2-q5', label: 'IA2 Q5 Templates' },
  { id: 'group-q6', label: 'Group Q6 Templates' },
  { id: 'publishing', label: 'Publishing Guide' },
];

const INITIAL_TESTS: TestCaseResult[] = [
  {
    id: 'test-1',
    name: 'TEST 1 — Valid Supplier Invoice Calculation',
    category: 'Accounts Payable',
    steps: 'Enter expense ₹10,000 and 18% GST (₹1,800) with unique invoice number INV-9001.',
    expectedResult: 'Validation passes; GST = ₹1,800 and Invoice Total = ₹11,800.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-2',
    name: 'TEST 2 — Duplicate Invoice Number Rejection',
    category: 'Accounts Payable',
    steps: 'Attempt to create a second supplier invoice with existing number INV-1001.',
    expectedResult: 'Reject duplicate invoice number and preserve existing INV-1001 intact.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-3',
    name: 'TEST 3 — Overpayment Rejection',
    category: 'Payment Management',
    steps: 'On approved INV-1001 with ₹6,800 outstanding, attempt to pay ₹7,000.',
    expectedResult: 'Reject payment exceeding remaining balance and preserve ₹6,800 outstanding.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-4',
    name: 'TEST 4 — Unapproved & Rejected Invoice Payment Block',
    category: 'Invoice Approval',
    steps: 'Attempt to record a payment against Draft, Pending Approval, and Rejected invoices.',
    expectedResult: 'Reject payment for all non-approved invoices; allow valid transitions only.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-5',
    name: 'TEST 5 — Partial & Full Payment Balance Update',
    category: 'Payment Management',
    steps: 'Validate ₹5,000 partial payment then ₹6,800 final payment on ₹11,800 invoice.',
    expectedResult: 'Remaining balance updates to ₹6,800 (Partially Paid), then ₹0 (Paid).',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-6',
    name: 'TEST 6 — Dynamic Report Recalculation (Aging & P&L)',
    category: 'Financial Reports',
    steps: 'Recalculate AP Aging and P&L before and after adding a new payment.',
    expectedResult: 'AP Aging outstanding decreases by payment amount; P&L expenses remain accrual-based without double counting.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-7',
    name: 'TEST 7 — Balanced General Ledger Entries',
    category: 'General Ledger',
    steps: 'Sum all debit and credit lines across all stored General Ledger journal entries.',
    expectedResult: 'Every journal entry balances and Total Debits === Total Credits.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-8',
    name: 'TEST 8 — Search & Status Filtering',
    category: 'Accounts Payable',
    steps: 'Filter stored invoices by search query "INV-1001" and status "Partially Paid".',
    expectedResult: 'Matching record INV-1001 (ABC Office Supplies) is returned accurately.',
    actualResult: 'Not yet executed. Click "Run Automated QA Suite" to test.',
    status: 'Not Run',
    automated: true,
  },
  {
    id: 'test-9',
    name: 'TEST 9 — Persistence Across Browser Refresh',
    category: 'Storage',
    steps: 'Create an invoice or payment, refresh the browser tab (F5 / Cmd+R), and reopen Accounts Payable.',
    expectedResult: 'Created records remain visible from localStorage without duplicate sample records.',
    actualResult: 'Manual browser refresh required. Verify in browser then mark Pass or Fail.',
    status: 'Not Run',
    automated: false,
  },
];

interface ScreenshotItem {
  num: number;
  title: string;
  questionRef: string;
  caption: string;
  howToCapture: string;
  targetPage: PageId;
}

const SCREENSHOT_CHECKLIST: ScreenshotItem[] = [
  {
    num: 1,
    title: 'Main Dashboard',
    questionRef: 'IA2 Q5(a) · Group Q6(b)',
    caption: 'Figure 1: Main Financial Operations Dashboard showing live INR KPIs, AP Aging chart, and P&L summary (Educational Prototype).',
    howToCapture: 'Open Dashboard with demo data loaded.',
    targetPage: 'dashboard',
  },
  {
    num: 2,
    title: 'Supplier Invoice Form Filled Before Saving',
    questionRef: 'IA2 Q5(b) · Group Q6(b)',
    caption: 'Figure 2: Supplier Invoice Creation form populated with ₹10,000 expense and 18% GST auto-calculating ₹11,800 total.',
    howToCapture: 'Open Accounts Payable -> Create Supplier Invoice, enter details (do not click Save yet).',
    targetPage: 'accounts-payable',
  },
  {
    num: 3,
    title: 'Saved Invoice Showing Total',
    questionRef: 'IA2 Q5(b) · Group Q6(b)',
    caption: 'Figure 3: Saved supplier invoice displaying ₹10,000 expense, ₹1,800 GST, and ₹11,800 total.',
    howToCapture: 'Save the invoice and capture the confirmation banner + table row or Invoice Details screen.',
    targetPage: 'accounts-payable',
  },
  {
    num: 4,
    title: 'Invoice Search & Filter Results',
    questionRef: 'IA2 Q5(b)',
    caption: 'Figure 4: Accounts Payable table filtered by search query and invoice status.',
    howToCapture: 'Type "INV-1001" or "ABC Office" in Accounts Payable search bar and select status filter.',
    targetPage: 'accounts-payable',
  },
  {
    num: 5,
    title: 'Approved Invoice',
    questionRef: 'IA2 Q5(b) · Group Q6(b)',
    caption: 'Figure 5: Invoice Details & Approval screen showing Approved status and unlocked payment capability.',
    howToCapture: 'Open a Pending Approval invoice (e.g. INV-1003 or your new invoice) and click Approve Invoice.',
    targetPage: 'invoice-detail',
  },
  {
    num: 6,
    title: 'Payment Entry & Payment History',
    questionRef: 'IA2 Q5(b) · Group Q6(b)',
    caption: 'Figure 6: Payment Management screen showing partial payment entry and payment history ledger.',
    howToCapture: 'Open Payment Management with INV-1001 or an approved invoice selected and payment history visible below.',
    targetPage: 'payments',
  },
  {
    num: 7,
    title: 'Updated Outstanding Balance',
    questionRef: 'IA2 Q5(b) · Group Q6(b)',
    caption: 'Figure 7: Updated invoice showing ₹5,000 paid, ₹6,800 remaining balance, and Partially Paid status.',
    howToCapture: 'View INV-1001 in Invoice Details or Accounts Payable after partial payment.',
    targetPage: 'invoice-detail',
  },
  {
    num: 8,
    title: 'Duplicate Invoice Error',
    questionRef: 'IA2 Q5(d) — Test 2',
    caption: 'Figure 8: Validation error rejecting duplicate invoice number INV-1001.',
    howToCapture: 'In Accounts Payable -> Create Supplier Invoice, enter INV-1001 and click Save.',
    targetPage: 'accounts-payable',
  },
  {
    num: 9,
    title: 'Overpayment Error',
    questionRef: 'IA2 Q5(d) — Test 3',
    caption: 'Figure 9: Validation error rejecting ₹7,000 payment against INV-1001 with ₹6,800 outstanding.',
    howToCapture: 'In Payment Management, select INV-1001 (₹6,800 remaining), enter 7000, and click Post Payment.',
    targetPage: 'payments',
  },
  {
    num: 10,
    title: 'Balanced General Ledger Journal',
    questionRef: 'IA2 Q5(b) · Group Q6(b)',
    caption: 'Figure 10: General Ledger showing balanced double-entry postings (Debits = Credits).',
    howToCapture: 'Open General Ledger page showing JE entries and the BALANCED trial balance indicator.',
    targetPage: 'general-ledger',
  },
  {
    num: 11,
    title: 'Accounts Payable Aging Report',
    questionRef: 'IA2 Q5(c) · Group Q6(c)',
    caption: 'Figure 11: Dynamic Accounts Payable Aging Report with bucket totals and distribution chart.',
    howToCapture: 'Open Financial Reports -> Report A: AP Aging.',
    targetPage: 'reports',
  },
  {
    num: 12,
    title: 'Profit and Loss Summary',
    questionRef: 'IA2 Q5(c) · Group Q6(c)',
    caption: 'Figure 12: Dynamic Profit & Loss Summary displaying revenue, recognized expenses, net profit, and margin.',
    howToCapture: 'Open Financial Reports -> Report B: Profit & Loss.',
    targetPage: 'reports',
  },
  {
    num: 13,
    title: 'Test Results',
    questionRef: 'IA2 Q5(d)',
    caption: 'Figure 13: Executed QA Test Suite showing Test 1, Test 2, Test 3 and system verification statuses.',
    howToCapture: 'Open Settings & About -> QA Test Suite and click Run Automated QA Suite.',
    targetPage: 'settings',
  },
  {
    num: 14,
    title: 'Published Application Open in Browser',
    questionRef: 'IA2 Q5(e) · Group Q6(b)',
    caption: 'Figure 14: Published educational prototype running at the verified public URL in a web browser.',
    howToCapture: 'Publish the app, open the live URL in a clean browser tab showing the address bar, and capture.',
    targetPage: 'dashboard',
  },
];

export function SettingsAboutPage() {
  const {
    state,
    settingsTab,
    setSettingsTab,
    setCurrentPage,
    setOpenCreateInvoiceOnAp,
    resetDemoData,
    pushToast,
  } = useFinance();

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [tests, setTests] = useState<TestCaseResult[]>(INITIAL_TESTS);
  const [publishedUrlInput, setPublishedUrlInput] = useState('');

  const runAutomatedTests = () => {
    const seed = createSeedState();
    const nowLabel = new Date().toLocaleTimeString('en-IN');

    // Test 1: Valid Invoice (10,000 + 18% GST = 11,800)
    const t1Errors = validateSupplierInvoice(
      {
        invoiceNumber: 'INV-9001',
        supplierId: seed.suppliers[0].id,
        invoiceDate: '2026-12-07',
        dueDate: '2026-12-22',
        description: 'Automated test invoice',
        expenseCategory: 'Office Supplies',
        expenseAmount: 10000,
        gstRate: 18,
      },
      seed.invoices
    );
    const t1Calc = calculateGstAndTotal(10000, 18);
    const t1Pass = Object.keys(t1Errors).length === 0 && t1Calc.invoiceTotal === 11800;

    // Test 2: Duplicate Invoice INV-1001
    const t2Errors = validateSupplierInvoice(
      {
        invoiceNumber: 'INV-1001',
        supplierId: seed.suppliers[0].id,
        invoiceDate: '2026-12-07',
        dueDate: '2026-12-22',
        description: 'Duplicate test',
        expenseCategory: 'Office Supplies',
        expenseAmount: 10000,
        gstRate: 18,
      },
      seed.invoices
    );
    const t2Pass = Boolean(t2Errors.invoiceNumber) && seed.invoices.filter((i) => i.invoiceNumber === 'INV-1001').length === 1;

    // Test 3: Overpayment ₹7,000 on INV-1001 (₹6,800 remaining)
    const inv1001 = seed.invoices.find((i) => i.invoiceNumber === 'INV-1001')!;
    const outstandingBefore = getInvoiceOutstandingBalance(inv1001, seed.payments);
    const t3Errors = validatePayment(
      {
        paymentReference: 'PAY-TEST-OVER',
        invoiceId: inv1001.id,
        paymentDate: '2026-12-07',
        paymentMethod: 'NEFT',
        amount: 7000,
      },
      seed.invoices,
      seed.payments
    );
    const t3Pass = Boolean(t3Errors.amount) && outstandingBefore === 6800;

    // Test 4: Unapproved / Rejected invoice payment block
    const invDraft = seed.invoices.find((i) => i.status === 'Draft')!;
    const invPending = seed.invoices.find((i) => i.status === 'Pending Approval')!;
    const invRejected = seed.invoices.find((i) => i.status === 'Rejected')!;
    const eDraft = validatePayment(
      {
        paymentReference: 'PAY-T4-1',
        invoiceId: invDraft.id,
        paymentDate: '2026-12-07',
        paymentMethod: 'NEFT',
        amount: 100,
      },
      seed.invoices,
      seed.payments
    );
    const ePending = validatePayment(
      {
        paymentReference: 'PAY-T4-2',
        invoiceId: invPending.id,
        paymentDate: '2026-12-07',
        paymentMethod: 'NEFT',
        amount: 100,
      },
      seed.invoices,
      seed.payments
    );
    const eRejected = validatePayment(
      {
        paymentReference: 'PAY-T4-3',
        invoiceId: invRejected.id,
        paymentDate: '2026-12-07',
        paymentMethod: 'NEFT',
        amount: 100,
      },
      seed.invoices,
      seed.payments
    );
    const badTransition = validateStatusTransition('Draft', 'Paid');
    const t4Pass =
      Boolean(eDraft.invoiceId) &&
      Boolean(ePending.invoiceId) &&
      Boolean(eRejected.invoiceId) &&
      !badTransition.valid;

    // Test 5: Partial & Full payment math
    const simulatedPayments = [
      ...seed.payments,
      {
        id: 'sim-pay-full',
        paymentReference: 'PAY-SIM-FINAL',
        invoiceId: inv1001.id,
        invoiceNumber: inv1001.invoiceNumber,
        supplierId: inv1001.supplierId,
        supplierName: inv1001.supplierName,
        paymentDate: '2026-12-07',
        paymentMethod: 'NEFT' as const,
        amount: 6800,
        createdAt: new Date().toISOString(),
      },
    ];
    const outstandingAfterFull = getInvoiceOutstandingBalance(inv1001, simulatedPayments);
    const t5Pass = outstandingBefore === 6800 && outstandingAfterFull === 0;

    // Test 6: Report recalculation
    const agingBefore = buildApAgingReport(seed.invoices, seed.payments, { asOfDate: '2026-12-07' });
    const agingAfter = buildApAgingReport(seed.invoices, simulatedPayments, {
      asOfDate: '2026-12-07',
    });
    const pnl = buildProfitAndLossReport(seed.invoices, seed.customerInvoices);
    const t6Pass =
      agingBefore.totalOutstandingPayables - agingAfter.totalOutstandingPayables === 6800 &&
      pnl.recognizedExpenses === 130000;

    // Test 7: Balanced GL across live state
    const allLiveBalanced = state.journalEntries.every(
      (je) => computeJournalEntryTotals(je.lines).isBalanced
    );
    const liveTotals = state.journalEntries.reduce(
      (acc, je) => {
        const t = computeJournalEntryTotals(je.lines);
        return { d: acc.d + t.totalDebits, c: acc.c + t.totalCredits };
      },
      { d: 0, c: 0 }
    );
    const t7Pass = allLiveBalanced && Math.abs(liveTotals.d - liveTotals.c) < 0.005;

    // Test 8: Search & Filtering
    const matched = state.invoices.filter(
      (i) =>
        (i.invoiceNumber.toLowerCase().includes('inv-1001') ||
          i.supplierName.toLowerCase().includes('abc office')) &&
        i.status === 'Partially Paid'
    );
    const t8Pass = matched.length === 1 && matched[0].invoiceNumber === 'INV-1001';

    setTests((prev) =>
      prev.map((tc) => {
        if (tc.id === 'test-1') {
          return {
            ...tc,
            status: t1Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: `Validation errors: ${Object.keys(t1Errors).length}; Calculated GST = ${formatINR(t1Calc.gstAmount)}, Total = ${formatINR(t1Calc.invoiceTotal)}.`,
          };
        }
        if (tc.id === 'test-2') {
          return {
            ...tc,
            status: t2Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: t2Errors.invoiceNumber || 'Unexpectedly accepted duplicate.',
          };
        }
        if (tc.id === 'test-3') {
          return {
            ...tc,
            status: t3Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: `${t3Errors.amount || 'Unexpectedly accepted overpayment'} Remaining balance preserved at ${formatINR(outstandingBefore)}.`,
          };
        }
        if (tc.id === 'test-4') {
          return {
            ...tc,
            status: t4Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: `Blocked payments on Draft, Pending Approval, and Rejected invoices; blocked invalid Draft->Paid transition.`,
          };
        }
        if (tc.id === 'test-5') {
          return {
            ...tc,
            status: t5Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: `Initial INV-1001 balance: ${formatINR(outstandingBefore)}; after ₹6,800 settlement: ${formatINR(outstandingAfterFull)}.`,
          };
        }
        if (tc.id === 'test-6') {
          return {
            ...tc,
            status: t6Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: `AP Aging dropped from ${formatINR(agingBefore.totalOutstandingPayables)} to ${formatINR(agingAfter.totalOutstandingPayables)} (-₹6,800); P&L Recognized Expenses = ${formatINR(pnl.recognizedExpenses)}.`,
          };
        }
        if (tc.id === 'test-7') {
          return {
            ...tc,
            status: t7Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult: `Verified ${state.journalEntries.length} GL journals: Total Debits ${formatINR(liveTotals.d)} === Total Credits ${formatINR(liveTotals.c)}.`,
          };
        }
        if (tc.id === 'test-8') {
          return {
            ...tc,
            status: t8Pass ? 'Pass' : 'Fail',
            executedAt: nowLabel,
            actualResult:
              matched.length > 0
                ? `Search & filter returned ${matched[0].invoiceNumber} (${matched[0].supplierName}, ${matched[0].status}).`
                : 'INV-1001 not currently in Partially Paid state (Reset Demo Data to verify baseline).',
          };
        }
        return tc;
      })
    );

    pushToast('success', 'Automated QA Test Suite executed', 'Observed results updated.');
  };

  const copyText = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    pushToast('info', `${label} copied to clipboard`);
  };

  const test1 = tests.find((t) => t.id === 'test-1')!;
  const test2 = tests.find((t) => t.id === 'test-2')!;
  const test3 = tests.find((t) => t.id === 'test-3')!;

  const ia2Template = `INDIVIDUAL ASSIGNMENT 2 — QUESTION 5(a)–5(e)

5(a) User Interface & Navigation Explanation
The Oracle Finance Management System — Educational Prototype for ABC Technologies Pvt. Ltd. (Currency: INR ₹) provides a responsive enterprise ERP workspace featuring a persistent left sidebar with 10 functional modules (Dashboard, Accounts Payable, Supplier Management, Invoice Details & Approval, Payment Management, Accounts Receivable, General Ledger, Financial Reports, Transaction History, and Settings & About), a top bar with live search, action alerts, and user context, flat 1px-bordered KPI cards, tabular numeric tables, semantic status indicators, and a visible "Educational Prototype — Demo Data" label.
Screenshot Evidence: Figure 1 (Main Dashboard) and Figure 14 (Published Application).

5(b) Five Working Functionalities
1. Supplier Invoice Creation (Figure 2 & Figure 3): Captures invoice number, supplier, dates, description, expense category, expense amount, and GST rate; auto-calculates GST amount and invoice total; validates mandatory fields, valid dates, positive amounts, and unique invoice numbers.
2. Invoice Search & Filtering (Figure 4): Searches stored invoices by invoice number or supplier name, filters by approval/payment status and due date, and supports multi-column sorting.
3. Simplified Invoice Approval Workflow (Figure 5): Transitions invoices across Draft -> Pending Approval -> Approved / Rejected -> Partially Paid -> Paid, preventing payments on unapproved/rejected bills and auto-posting balanced GL entries upon approval.
4. Payment Management (Figure 6 & Figure 7): Allows partial or full payments strictly on Approved/Partially Paid invoices, blocks zero/negative, duplicate reference, and overpayment entries, and recalculates outstanding balance (e.g., INV-1001: ₹11,800 - ₹5,000 = ₹6,800).
5. Dynamic Financial Reports & General Ledger (Figure 10, Figure 11, Figure 12): Generates live Accounts Payable Aging and Profit & Loss Summary reports plus balanced double-entry General Ledger postings directly from stored transactions.

5(c) Two Dynamic Reports & Managerial Relevance
- Report A (Accounts Payable Aging Report): Categorizes approved unpaid payables into Not Due, 1–30, 31–60, 61–90, and Over 90 days overdue from current date vs. due date, excluding fully paid invoices. Managerial relevance: Helps finance managers prioritize overdue vendor settlements, protect supplier credit relationships, and plan short-term cash outflows.
- Report B (Profit & Loss Summary): Computes Total Revenue (from AR) minus Total Recognized Expenses (from approved AP invoices without double-counting payments) and Profit Margin %. Managerial relevance: Enables management to monitor operating profitability, control top expense categories, and evaluate margin trends over specific date ranges.

5(d) Test Cases & Observed Execution Results
- Test 1 (${test1.name}): Expected: ${test1.expectedResult} | Actual: ${test1.actualResult} | Status: ${test1.status}
- Test 2 (${test2.name}): Expected: ${test2.expectedResult} | Actual: ${test2.actualResult} | Status: ${test2.status}
- Test 3 (${test3.name}): Expected: ${test3.expectedResult} | Actual: ${test3.actualResult} | Status: ${test3.status}

5(e) Published URL, Capabilities & Limitations
Verified Published URL: ${publishedUrlInput.trim() || '[INSERT VERIFIED PUBLISHED URL AFTER DEPLOYMENT]'}
Capabilities: End-to-end supplier invoice-to-payment workflow, GST auto-calculation, simplified approval controls, balanced GL double-entry automation, AR separation, dynamic AP Aging & P&L reporting with CSV export, and browser persistence.
Limitations: Uses browser localStorage (single-device, unencrypted, not a multi-user centralized database), lacks role-based server authentication, multi-currency conversion, three-way PO/GRN matching, and statutory GST filing exports.`;

  const groupQ6Template = `GROUP ASSIGNMENT — QUESTION 6(a)–6(e)

6(a) Business Case, Problem Statement, Solution & Benefits
- Business Case & Problem Statement: Mid-sized organizations like ABC Technologies Pvt. Ltd. often struggle when supplier bills, approvals, partial payments, and aging calculations are tracked in disconnected spreadsheets, causing duplicate invoice payments, missed due dates, and delayed P&L visibility.
- Proposed Solution: An interactive educational finance ERP prototype modeled on enterprise AP/AR/GL workflows with automated GST math, approval gates, overpayment controls, balanced double-entry GL postings, and real-time AP Aging and P&L reporting.
- Objectives & Expected Benefits: Eliminate duplicate invoice entry, enforce approval-before-payment controls, maintain real-time payable aging visibility in INR, and ensure trial-balance integrity (Debits = Credits).

6(b) End-to-End Supplier Invoice-to-Payment Workflow
Published Prototype Link: ${publishedUrlInput.trim() || '[INSERT VERIFIED PUBLISHED URL HERE]'}
- Inputs: Supplier master record, invoice number (e.g. INV-1001), dates, expense amount (₹10,000), GST rate (18%).
- Processing: Validation -> GST & Total calculation (₹11,800) -> Manager Approval -> Auto-posting GL entry (Dr Expense ₹10,000, Dr Input GST ₹1,800, Cr Accounts Payable ₹11,800) -> Partial payment ₹5,000 (Dr AP ₹5,000, Cr Cash/Bank ₹5,000).
- Outputs: Updated status (Partially Paid), Remaining Balance (₹6,800), updated AP Aging row, and P&L recognized expense (₹10,000).
- Sequential Screenshots: Capture Figures 1 -> 2 -> 3 -> 5 -> 6 -> 7 -> 10 -> 11 -> 12 -> 14.

6(c) Managerial Decision Relevance of Both Financial Reports
- AP Aging Report supports working-capital allocation, early-payment discount capture, and overdue vendor escalation.
- Profit & Loss Summary supports departmental cost control, revenue-to-expense margin analysis, and periodic executive performance reviews.

6(d) Comparison with Oracle Fusion Cloud ERP – Financials (Gap Analysis)
1. Accounting Engine: Prototype uses simplified 2–3 line journals; Oracle Fusion uses Subledger Accounting (SLA) with configurable mapping sets, multi-ledger, and multi-GAAP support.
2. Approvals: Prototype uses a 1-tier manual status flow; Oracle Fusion uses BPM Worklist with hierarchical amount limits, delegation, and automated routing rules.
3. Security & Access Control: Prototype has single-browser demo profile; Oracle Fusion enforces RBAC, duty roles, data access sets, and SSO/MFA.
4. Integrations: Prototype is standalone; Oracle Fusion integrates natively with Procurement (3-way PO/Receipt matching), Inventory, Projects, and Bank feeds (ISO 20022).
5. Multi-User & Database Infrastructure: Prototype uses client-side localStorage; Oracle Fusion runs on enterprise cloud RDBMS with ACID concurrency, audit trails, and disaster recovery.
6. Advanced Functionality: Oracle Fusion supports multi-currency revaluation, TDS/withholding tax automation, e-invoicing, intercompany eliminations, and consolidated close.

6(e) Individual Contribution, Challenges, Corrections & Interview Summary
[CUSTOMIZE HONESTLY BEFORE SUBMISSION]
- Individual Contribution: [e.g., Designed AP validation logic, tested INV-1001 end-to-end flow, and compiled AP Aging evidence.]
- Challenges & Corrections: [e.g., Prevented supplier payments from double-counting as expenses in P&L; enforced strict approval-before-payment checks.]
- Learning Outcomes: Hands-on understanding of Procure-to-Pay accounting, GST input tax separation, double-entry balancing, and aging analytics.
- Job-Interview Summary (30-second pitch): "I built and tested an educational ERP finance prototype in INR modeling Oracle Fusion Payables, Approvals, Payments, AR, General Ledger, and dynamic AP Aging & P&L reports—enforcing duplicate invoice prevention, overpayment blocks, and balanced double-entry accounting."`;

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSettingsTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              settingsTab === t.id
                ? 'bg-[#0F4C81] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SYSTEM & DATA RESET */}
      {settingsTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Application Profile & Educational Disclaimer
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                System metadata and scope documentation
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
              <div>
                <div className="text-slate-500">Application Title</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  Oracle Finance Management System — Educational Prototype
                </div>
              </div>
              <div>
                <div className="text-slate-500">Fictional Organization</div>
                <div className="font-semibold text-slate-900 mt-0.5">{state.companyName}</div>
              </div>
              <div>
                <div className="text-slate-500">Reporting Currency & Fiscal Year</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  INR (₹) · {state.fiscalYear}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Reference Inspiration</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  Oracle Fusion Cloud ERP – Financials (Educational Prototype Only)
                </div>
              </div>
            </div>

            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-md text-xs text-amber-950 space-y-2">
              <div className="font-semibold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Storage Security & Educational Prototype Limitations</span>
              </div>
              <p>
                This application is an <strong>educational prototype</strong> designed for academic
                assignments and demonstrations. It is <strong>not</strong> an official Oracle
                Corporation product and does not imply Oracle affiliation.
              </p>
              <p>
                <strong>Browser Storage Notice:</strong> All records persist locally in browser{' '}
                <code>localStorage</code> so transactions survive page refreshes without backend
                setup. Browser storage is <strong>not</strong> a secure, encrypted, centralized
                multi-user enterprise database and should never be used for confidential production
                financial data.
              </p>
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Demo Data Management</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Your workspace currently stores <strong>{state.invoices.length}</strong> supplier
                invoices, <strong>{state.payments.length}</strong> supplier payments,{' '}
                <strong>{state.customerInvoices.length}</strong> customer invoices, and{' '}
                <strong>{state.journalEntries.length}</strong> General Ledger journals.
              </p>
              <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">Baseline Demo Dataset Includes:</div>
                <div>• INV-1001 (ABC Office Supplies · ₹11,800 · ₹5,000 paid · ₹6,800 due)</div>
                <div>• All 5 AP Aging buckets (Not Due through Over 90 days)</div>
                <div>• Sample AR customer revenue & receipts for P&L reporting</div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Demo Data (Requires Confirmation)</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: QA TEST SUITE */}
      {settingsTab === 'qa-tests' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Verification & QA Test Suite
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Tests 1–8 execute live assertions against the actual validation and accounting
                engine. Test 9 requires manual browser refresh verification.
              </p>
            </div>
            <button
              type="button"
              onClick={runAutomatedTests}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run Automated QA Suite</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Test Name</th>
                  <th className="py-3 px-4">Steps</th>
                  <th className="py-3 px-4">Expected Result</th>
                  <th className="py-3 px-4">Actual Observed Result</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {tests.map((tc) => (
                  <tr key={tc.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 min-w-[200px]">
                      <div>{tc.name}</div>
                      <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                        {tc.category} {tc.executedAt ? `· Ran ${tc.executedAt}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 min-w-[200px]">{tc.steps}</td>
                    <td className="py-3.5 px-4 text-slate-700 min-w-[200px]">
                      {tc.expectedResult}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 min-w-[220px]">
                      {tc.actualResult}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {tc.automated ? (
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            tc.status === 'Pass'
                              ? 'text-emerald-700'
                              : tc.status === 'Fail'
                              ? 'text-rose-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {tc.status === 'Pass' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {tc.status === 'Fail' && <XCircle className="w-3.5 h-3.5" />}
                          <span>{tc.status}</span>
                        </span>
                      ) : (
                        <div className="space-y-1.5">
                          <span
                            className={`block font-semibold ${
                              tc.status === 'Pass'
                                ? 'text-emerald-700'
                                : tc.status === 'Fail'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {tc.status}
                          </span>
                          <select
                            aria-label="Manual test status"
                            value={tc.status}
                            onChange={(e) => {
                              const next = e.target.value as 'Pass' | 'Fail' | 'Not Run';
                              setTests((prev) =>
                                prev.map((item) =>
                                  item.id === tc.id
                                    ? {
                                        ...item,
                                        status: next,
                                        actualResult:
                                          next === 'Pass'
                                            ? 'Verified manually by user after browser page refresh.'
                                            : next === 'Fail'
                                            ? 'Marked failed during manual browser refresh check.'
                                            : 'Manual browser refresh required. Verify in browser then mark Pass or Fail.',
                                      }
                                    : item
                                )
                              );
                            }}
                            className="px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                          >
                            <option value="Not Run">Not Run</option>
                            <option value="Pass">Mark Pass</option>
                            <option value="Fail">Mark Fail</option>
                          </select>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: SCREENSHOT CHECKLIST */}
      {settingsTab === 'screenshots' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              Screenshot Evidence Checklist (14 Required States)
            </h2>
            <p className="text-xs text-slate-600">
              Capture genuine browser screenshots of each state below. Clearly label prototype
              screenshots as <strong>Educational Prototype</strong> and distinguish them from any
              authentic Oracle Fusion Cloud ERP reference screenshots used in your academic
              comparison.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {SCREENSHOT_CHECKLIST.map((item) => (
              <div
                key={item.num}
                className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0F4C81]">
                      #{String(item.num).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-slate-900">{item.title}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 font-medium">{item.questionRef}</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>How to capture:</strong> {item.howToCapture}
                  </div>
                  <div className="text-xs text-slate-500 italic">{item.caption}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (item.num === 2 || item.num === 8) {
                      setOpenCreateInvoiceOnAp(true);
                    }
                    setCurrentPage(item.targetPage);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F4C81] bg-sky-50 hover:bg-sky-100 rounded-md whitespace-nowrap self-start md:self-center"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Go to Screen</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: IA2 Q5 TEMPLATES */}
      {settingsTab === 'ia2-q5' && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Individual Assignment 2 — Question 5(a)–5(e) Template
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Auto-populates your live QA test results. Add your verified published URL below
                before copying.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('IA2 Q5 template', ia2Template)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md self-start"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Full IA2 Template</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Verified Published URL (Optional — updates 5(e) & 6(b) placeholders)
            </label>
            <input
              type="url"
              value={publishedUrlInput}
              onChange={(e) => setPublishedUrlInput(e.target.value)}
              placeholder="Paste your verified published URL after deploying..."
              className="w-full max-w-xl px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>

          <textarea
            readOnly
            rows={22}
            value={ia2Template}
            className="w-full p-4 text-xs font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-md text-slate-800"
          />
        </section>
      )}

      {/* TAB 5: GROUP Q6 TEMPLATES */}
      {settingsTab === 'group-q6' && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Group Assignment — Question 6(a)–6(e) Template
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Includes business case, end-to-end AP workflow, managerial relevance, Oracle Fusion
                Cloud ERP gap analysis, and customizable Q6(e) reflection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('Group Q6 template', groupQ6Template)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md self-start"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Full Group Q6 Template</span>
            </button>
          </div>

          <textarea
            readOnly
            rows={24}
            value={groupQ6Template}
            className="w-full p-4 text-xs font-mono leading-relaxed bg-slate-50 border border-slate-200 rounded-md text-slate-800"
          />
        </section>
      )}

      {/* TAB 6: PUBLISHING GUIDE */}
      {settingsTab === 'publishing' && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 text-xs text-slate-700 leading-relaxed">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Publishing & URL Verification Handover Guide
            </h2>
            <p className="text-slate-600 mt-1">
              Follow these steps in Google AI Studio to publish the prototype and verify your live
              URL honestly before submission.
            </p>
          </div>

          <ol className="list-decimal pl-5 space-y-2.5">
            <li>
              <strong>Run Final Tests First:</strong> Open the{' '}
              <button
                type="button"
                onClick={() => setSettingsTab('qa-tests')}
                className="text-[#0F4C81] font-semibold underline"
              >
                QA Test Suite
              </button>{' '}
              tab and execute the automated suite, then perform a browser refresh check for Test 9.
            </li>
            <li>
              <strong>Reset to Clean Demo State (Optional):</strong> Use <em>Reset Demo Data</em>{' '}
              if you want <code>INV-1001</code> restored to its exact ₹5,000 paid / ₹6,800
              remaining demonstration state before capturing screenshots.
            </li>
            <li>
              <strong>Deploy / Share from Google AI Studio:</strong> Use the Deploy / Share App
              button in the Google AI Studio toolbar to publish the build to a live Cloud Run URL.
            </li>
            <li>
              <strong>Verify Live URL:</strong> Open the generated URL in a fresh browser window or
              incognito session, confirm the Dashboard loads cleanly with zero errors, and capture
              Figure 14 showing the address bar.
            </li>
            <li>
              <strong>Update Assignment Templates:</strong> Paste your verified URL into the{' '}
              <button
                type="button"
                onClick={() => setSettingsTab('ia2-q5')}
                className="text-[#0F4C81] font-semibold underline"
              >
                IA2 Q5 Templates
              </button>{' '}
              input to auto-fill Q5(e) and Q6(b).
            </li>
          </ol>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md flex items-start gap-2.5">
            <ClipboardCheck className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
            <div>
              <strong>Academic Integrity Reminder:</strong> Never fabricate a published URL,
              screenshot, or test status. Mark any unexecuted manual test as <em>Not Run</em> until
              you have observed the result yourself.
            </div>
          </div>

          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-md flex items-start gap-2.5 text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>No Secrets Exposed:</strong> This prototype runs purely client-side with
              browser <code>localStorage</code>; no API keys, database credentials, or secrets are
              stored or transmitted.
            </div>
          </div>
        </section>
      )}

      <ConfirmModal
        open={resetModalOpen}
        title="Reset Demo Data?"
        description="This will restore all suppliers, invoices, payments, customers, receipts, and General Ledger entries to the initial educational demo dataset (including INV-1001). Any new records you created will be cleared."
        confirmLabel="Yes, Reset Demo Data"
        cancelLabel="Keep Current Data"
        destructive
        onConfirm={() => {
          resetDemoData();
          setResetModalOpen(false);
        }}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}
