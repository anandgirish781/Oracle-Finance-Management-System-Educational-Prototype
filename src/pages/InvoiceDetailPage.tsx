import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Info,
  Send,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFinance } from '../context/FinanceContext';
import {
  computeDaysOverdue,
  formatDateIN,
  formatINR,
  getAgingCategory,
  getInvoiceOutstandingBalance,
  getInvoicePaidAmount,
  isPayableStatus,
} from '../utils/financeEngine';

export function InvoiceDetailPage() {
  const {
    state,
    selectedInvoiceId,
    setSelectedInvoiceId,
    setCurrentPage,
    submitInvoiceForApproval,
    approveInvoice,
    rejectInvoice,
  } = useFinance();

  const [rejectMode, setRejectMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState('');

  const invoice = useMemo(
    () => state.invoices.find((i) => i.id === selectedInvoiceId) || state.invoices[0],
    [state.invoices, selectedInvoiceId]
  );

  const supplier = useMemo(
    () => state.suppliers.find((s) => s.id === invoice?.supplierId),
    [state.suppliers, invoice]
  );

  const invoicePayments = useMemo(
    () => (invoice ? state.payments.filter((p) => p.invoiceId === invoice.id) : []),
    [state.payments, invoice]
  );

  const linkedJournals = useMemo(() => {
    if (!invoice) return [];
    const paymentIds = new Set(invoicePayments.map((p) => p.id));
    return state.journalEntries.filter(
      (je) =>
        (je.sourceType === 'AP_INVOICE' && je.sourceId === invoice.id) ||
        (je.sourceType === 'AP_PAYMENT' && paymentIds.has(je.sourceId))
    );
  }, [state.journalEntries, invoice, invoicePayments]);

  if (!invoice) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center">
        <p className="text-sm font-medium text-slate-800">No supplier invoices available.</p>
        <button
          type="button"
          onClick={() => setCurrentPage('accounts-payable')}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md"
        >
          Go to Accounts Payable
        </button>
      </div>
    );
  }

  const paid = getInvoicePaidAmount(invoice.id, state.payments);
  const outstanding = getInvoiceOutstandingBalance(invoice, state.payments);
  const daysOverdue =
    invoice.status !== 'Paid' && invoice.status !== 'Rejected' && outstanding > 0
      ? computeDaysOverdue(invoice.dueDate)
      : 0;
  const agingCategory = getAgingCategory(daysOverdue);
  const canPay = isPayableStatus(invoice.status) && outstanding > 0;

  const handleSubmitApproval = () => {
    setActionError('');
    const res = submitInvoiceForApproval(invoice.id);
    if (!res.ok) setActionError(res.message);
  };

  const handleApprove = () => {
    setActionError('');
    const res = approveInvoice(invoice.id);
    if (!res.ok) setActionError(res.message);
  };

  const handleReject = () => {
    setActionError('');
    const res = rejectInvoice(invoice.id, rejectionReason);
    if (!res.ok) {
      setActionError(res.message);
      return;
    }
    setRejectMode(false);
    setRejectionReason('');
  };

  const workflowSteps = [
    { key: 'Draft', label: '1. Draft Created' },
    { key: 'Pending Approval', label: '2. Pending Approval' },
    {
      key: invoice.status === 'Rejected' ? 'Rejected' : 'Approved',
      label: invoice.status === 'Rejected' ? '3. Rejected' : '3. Approved & GL Posted',
    },
    { key: 'Partially Paid', label: '4. Partially Paid' },
    { key: 'Paid', label: '5. Settled (Paid)' },
  ];

  const activeStepIndex =
    invoice.status === 'Draft'
      ? 0
      : invoice.status === 'Pending Approval'
      ? 1
      : invoice.status === 'Approved' || invoice.status === 'Rejected'
      ? 2
      : invoice.status === 'Partially Paid'
      ? 3
      : 4;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCurrentPage('accounts-payable')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to AP List</span>
          </button>
          <span className="text-xs text-slate-500">
            Simplified Educational Approval Workflow
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="invoice-switcher" className="text-xs font-medium text-slate-600">
            Select Invoice:
          </label>
          <select
            id="invoice-switcher"
            value={invoice.id}
            onChange={(e) => {
              setSelectedInvoiceId(e.target.value);
              setRejectMode(false);
              setActionError('');
            }}
            className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
          >
            {state.invoices.map((i) => (
              <option key={i.id} value={i.id}>
                {i.invoiceNumber} — {i.supplierName} ({i.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Educational Workflow Notice */}
      <div className="bg-sky-50/70 border border-sky-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
        <Info className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
        <div>
          <strong>Simplified Educational Approval Workflow:</strong> Invoices progress from{' '}
          <em>Draft</em> to <em>Pending Approval</em>, then <em>Approved</em> or <em>Rejected</em>.
          Only <strong>Approved</strong> or <strong>Partially Paid</strong> invoices can receive
          payments. Approving automatically posts a balanced General Ledger journal entry.
        </div>
      </div>

      {/* Main Invoice Card */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-bold font-mono text-slate-900">
                {invoice.invoiceNumber}
              </h2>
              <StatusBadge status={invoice.status} />
              {invoice.isDemoData && (
                <span className="text-xs text-slate-500">· Fictional Demo Data</span>
              )}
            </div>
            <p className="text-sm text-slate-700 mt-1.5 font-medium">{invoice.supplierName}</p>
            {supplier?.gstin && (
              <p className="text-xs text-slate-500 font-mono mt-0.5">GSTIN: {supplier.gstin}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {invoice.status === 'Draft' && (
              <button
                type="button"
                onClick={handleSubmitApproval}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit for Approval</span>
              </button>
            )}

            {invoice.status === 'Pending Approval' && (
              <>
                <button
                  type="button"
                  onClick={handleApprove}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRejectMode((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md transition-colors"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject Invoice</span>
                </button>
              </>
            )}

            {invoice.status === 'Rejected' && (
              <button
                type="button"
                onClick={handleSubmitApproval}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Resubmit for Approval</span>
              </button>
            )}

            {canPay && (
              <button
                type="button"
                onClick={() => setCurrentPage('payments')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Record Payment</span>
              </button>
            )}
          </div>
        </div>

        {/* Workflow Progress Bar */}
        <div className="py-5 border-b border-slate-100">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {workflowSteps.map((step, idx) => {
              const isCurrent = idx === activeStepIndex;
              const isPast = idx < activeStepIndex;
              const isRejected = invoice.status === 'Rejected' && idx === 2;
              return (
                <div
                  key={step.key}
                  className={`px-3 py-2 rounded-md border text-xs font-medium ${
                    isRejected
                      ? 'bg-rose-50 border-rose-200 text-rose-800 font-semibold'
                      : isCurrent
                      ? 'bg-sky-50 border-sky-300 text-[#0F4C81] font-semibold'
                      : isPast
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  {step.label}
                </div>
              );
            })}
          </div>
        </div>

        {actionError && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800">
            {actionError}
          </div>
        )}

        {rejectMode && (
          <div className="mt-4 p-4 bg-rose-50/60 border border-rose-200 rounded-md space-y-3">
            <label className="block text-xs font-semibold text-rose-900">
              Rejection Reason (Required)
            </label>
            <input
              type="text"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Incorrect GST rate or missing purchase order reference"
              className="w-full px-3 py-2 text-sm bg-white border border-rose-300 rounded-md focus:outline-none focus:border-rose-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectMode(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReject}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        )}

        {invoice.status === 'Rejected' && invoice.rejectionReason && (
          <div className="mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-900">
            <strong>Rejection Reason:</strong> {invoice.rejectionReason}
          </div>
        )}

        {!canPay && invoice.status !== 'Paid' && (
          <div className="mt-4 p-3.5 bg-amber-50/70 border border-amber-200 rounded-md flex items-center gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Payment is blocked because this invoice is currently{' '}
              <strong>{invoice.status}</strong>. Only Approved or Partially Paid invoices can be
              paid.
            </span>
          </div>
        )}

        {/* Invoice Amounts & Metadata */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          <div>
            <div className="text-slate-500">Invoice Date</div>
            <div className="font-semibold text-slate-900 mt-1 tabular-nums">
              {formatDateIN(invoice.invoiceDate)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Due Date & Aging</div>
            <div className="font-semibold text-slate-900 mt-1 tabular-nums">
              {formatDateIN(invoice.dueDate)}{' '}
              {invoice.status !== 'Paid' && invoice.status !== 'Rejected' && (
                <span className={daysOverdue > 0 ? 'text-rose-700' : 'text-sky-700'}>
                  ({agingCategory})
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Expense Category</div>
            <div className="font-semibold text-slate-900 mt-1">{invoice.expenseCategory}</div>
          </div>
          <div>
            <div className="text-slate-500">Description</div>
            <div className="text-slate-800 mt-1">{invoice.description}</div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div>
            <div className="text-xs text-slate-500">Expense Amount</div>
            <div className="text-base font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatINR(invoice.expenseAmount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">GST ({invoice.gstRate}%)</div>
            <div className="text-base font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatINR(invoice.gstAmount)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Invoice Total</div>
            <div className="text-base font-mono font-bold text-slate-900 tabular-nums mt-0.5">
              {formatINR(invoice.invoiceTotal)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Paid</div>
            <div className="text-base font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
              {formatINR(paid)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Outstanding Balance</div>
            <div className="text-base font-mono font-bold text-[#0F4C81] tabular-nums mt-0.5">
              {invoice.status === 'Rejected' ? '—' : formatINR(outstanding)}
            </div>
          </div>
        </div>
      </section>

      {/* Linked Payments & Linked GL Entries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Payment History ({invoicePayments.length})
            </h3>
            {canPay && (
              <button
                type="button"
                onClick={() => setCurrentPage('payments')}
                className="text-xs font-semibold text-[#0F4C81] hover:underline"
              >
                + Record Payment
              </button>
            )}
          </div>
          {invoicePayments.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No payments recorded against {invoice.invoiceNumber} yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Payment Ref</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoicePayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                      {p.paymentReference}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 tabular-nums">
                      {formatDateIN(p.paymentDate)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{p.paymentMethod}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              General Ledger Postings ({linkedJournals.length})
            </h3>
            <button
              type="button"
              onClick={() => setCurrentPage('general-ledger')}
              className="text-xs font-semibold text-[#0F4C81] hover:underline"
            >
              Open General Ledger
            </button>
          </div>
          {linkedJournals.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No GL entries posted yet. Journal entries are created when this invoice is Approved.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {linkedJournals.map((je) => (
                <div key={je.id} className="p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between font-medium text-slate-900">
                    <span className="font-mono font-semibold">
                      {je.journalId} · {je.reference}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {formatDateIN(je.transactionDate)}
                    </span>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-[11px] text-slate-500 border-b border-slate-100">
                        <th className="py-1">Account</th>
                        <th className="py-1 text-right">Debit</th>
                        <th className="py-1 text-right">Credit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {je.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-1 text-slate-700">{line.account}</td>
                          <td className="py-1 text-right font-mono tabular-nums text-slate-900">
                            {line.debit > 0 ? formatINR(line.debit) : '—'}
                          </td>
                          <td className="py-1 text-right font-mono tabular-nums text-slate-900">
                            {line.credit > 0 ? formatINR(line.credit) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
