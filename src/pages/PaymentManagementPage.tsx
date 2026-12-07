import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Info } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFinance } from '../context/FinanceContext';
import { PaymentMethod, PaymentValidationErrors } from '../types/finance';
import {
  formatDateIN,
  formatINR,
  getInvoiceOutstandingBalance,
  getInvoicePaidAmount,
  isPayableStatus,
  round2,
  todayISO,
} from '../utils/financeEngine';

const PAYMENT_METHODS: PaymentMethod[] = [
  'NEFT',
  'RTGS',
  'IMPS',
  'UPI',
  'Corporate Cheque',
  'Bank Transfer',
];

export function PaymentManagementPage() {
  const { state, recordPayment, navigateToInvoice } = useFinance();

  const payableInvoices = useMemo(
    () =>
      state.invoices.filter((inv) => {
        if (!isPayableStatus(inv.status)) return false;
        return getInvoiceOutstandingBalance(inv, state.payments) > 0;
      }),
    [state.invoices, state.payments]
  );

  const suggestPaymentRef = () => {
    const count = state.payments.length + 1;
    return `PAY-2026-${String(count).padStart(3, '0')}`;
  };

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    () => payableInvoices.find((i) => i.invoiceNumber === 'INV-1001')?.id || payableInvoices[0]?.id || ''
  );
  const [paymentReference, setPaymentReference] = useState<string>(suggestPaymentRef);
  const [paymentDate, setPaymentDate] = useState<string>(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('NEFT');
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [errors, setErrors] = useState<PaymentValidationErrors>({});
  const [lastReceipt, setLastReceipt] = useState<{
    ref: string;
    invoiceNumber: string;
    amount: number;
    remaining: number;
  } | null>(null);

  const activeInvoice = useMemo(
    () => payableInvoices.find((i) => i.id === selectedInvoiceId) || payableInvoices[0],
    [payableInvoices, selectedInvoiceId]
  );

  const activePaid = activeInvoice
    ? getInvoicePaidAmount(activeInvoice.id, state.payments)
    : 0;
  const activeRemaining = activeInvoice
    ? getInvoiceOutstandingBalance(activeInvoice, state.payments)
    : 0;

  const totalPaymentsSettled = useMemo(
    () => round2(state.payments.reduce((sum, p) => sum + p.amount, 0)),
    [state.payments]
  );

  const totalRemainingApproved = useMemo(
    () =>
      round2(
        payableInvoices.reduce(
          (sum, inv) => sum + getInvoiceOutstandingBalance(inv, state.payments),
          0
        )
      ),
    [payableInvoices, state.payments]
  );

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setLastReceipt(null);
    const targetId = activeInvoice?.id || '';
    const res = recordPayment({
      paymentReference,
      invoiceId: targetId,
      paymentDate,
      paymentMethod,
      amount: Number(amount),
      notes,
    });

    if (!res.ok) {
      setErrors(res.errors || {});
      return;
    }

    setErrors({});
    if (res.payment && activeInvoice) {
      const nextRemaining = Math.max(0, round2(activeRemaining - res.payment.amount));
      setLastReceipt({
        ref: res.payment.paymentReference,
        invoiceNumber: activeInvoice.invoiceNumber,
        amount: res.payment.amount,
        remaining: nextRemaining,
      });
    }
    setAmount('');
    setNotes('');
    setPaymentReference(`PAY-2026-${String(state.payments.length + 2).padStart(3, '0')}`);
  };

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Payments Disbursed</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
            {formatINR(totalPaymentsSettled)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {state.payments.length} recorded transactions
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Remaining Payable Balance</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatINR(totalRemainingApproved)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {payableInvoices.length} approved unpaid invoices
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Payment Control Rule</div>
          <div className="mt-1.5 text-sm font-semibold text-slate-900">
            Approved Invoices Only
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Draft, Pending Approval, Rejected, and Paid invoices are locked
          </div>
        </div>
      </div>

      {/* Payment Recording Form */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
        <div className="pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Record Supplier Payment</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Supports partial and full settlement. Overpayments, zero/negative amounts, and
              duplicate payment references are automatically blocked.
            </p>
          </div>
        </div>

        {lastReceipt && (
          <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-md flex items-center gap-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              Recorded <strong className="font-mono">{lastReceipt.ref}</strong> for{' '}
              <strong className="font-mono">{formatINR(lastReceipt.amount)}</strong> on{' '}
              <strong className="font-mono">{lastReceipt.invoiceNumber}</strong>. Remaining
              outstanding balance:{' '}
              <strong className="font-mono">{formatINR(lastReceipt.remaining)}</strong>.
            </span>
          </div>
        )}

        {payableInvoices.length === 0 ? (
          <div className="mt-5 p-6 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-600 flex items-center gap-2.5">
            <Info className="w-4 h-4 text-[#0F4C81] shrink-0" />
            <span>
              There are no approved unpaid invoices available for payment. Approve a pending invoice
              first.
            </span>
          </div>
        ) : (
          <form onSubmit={handleRecordPayment} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Approved Invoice Select */}
              <div className="lg:col-span-2">
                <label
                  htmlFor="pay-invoice"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Approved Invoice <span className="text-rose-600">*</span>
                </label>
                <select
                  id="pay-invoice"
                  value={activeInvoice?.id || ''}
                  onChange={(e) => {
                    setSelectedInvoiceId(e.target.value);
                    setErrors({});
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
                >
                  {payableInvoices.map((inv) => {
                    const rem = getInvoiceOutstandingBalance(inv, state.payments);
                    return (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} — {inv.supplierName} (Remaining: {formatINR(rem)} ·{' '}
                        {inv.status})
                      </option>
                    );
                  })}
                </select>
                {errors.invoiceId && (
                  <p className="mt-1 text-xs text-rose-700">{errors.invoiceId}</p>
                )}
              </div>

              {/* Payment Reference */}
              <div>
                <label
                  htmlFor="pay-ref"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Payment Reference <span className="text-rose-600">*</span>
                </label>
                <input
                  id="pay-ref"
                  type="text"
                  value={paymentReference}
                  onChange={(e) => {
                    setPaymentReference(e.target.value);
                    if (errors.paymentReference) {
                      setErrors({ ...errors, paymentReference: undefined });
                    }
                  }}
                  placeholder="PAY-2026-003"
                  className={`w-full px-3 py-2 text-sm font-mono border rounded-md focus:outline-none ${
                    errors.paymentReference
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 focus:border-[#0F4C81]'
                  }`}
                />
                {errors.paymentReference && (
                  <p className="mt-1 text-xs text-rose-700 flex items-start gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{errors.paymentReference}</span>
                  </p>
                )}
              </div>

              {/* Payment Date */}
              <div>
                <label
                  htmlFor="pay-date"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Payment Date <span className="text-rose-600">*</span>
                </label>
                <input
                  id="pay-date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => {
                    setPaymentDate(e.target.value);
                    if (errors.paymentDate) setErrors({ ...errors, paymentDate: undefined });
                  }}
                  className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none ${
                    errors.paymentDate
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 focus:border-[#0F4C81]'
                  }`}
                />
                {errors.paymentDate && (
                  <p className="mt-1 text-xs text-rose-700">{errors.paymentDate}</p>
                )}
              </div>

              {/* Payment Method */}
              <div>
                <label
                  htmlFor="pay-method"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Payment Method <span className="text-rose-600">*</span>
                </label>
                <select
                  id="pay-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Amount */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="pay-amount" className="text-xs font-semibold text-slate-700">
                    Payment Amount (₹) <span className="text-rose-600">*</span>
                  </label>
                  {activeInvoice && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmount(String(activeRemaining));
                        if (errors.amount) setErrors({ ...errors, amount: undefined });
                      }}
                      className="text-[11px] font-semibold text-[#0F4C81] hover:underline"
                    >
                      Fill Full Balance ({formatINR(activeRemaining)})
                    </button>
                  )}
                </div>
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errors.amount) setErrors({ ...errors, amount: undefined });
                  }}
                  placeholder={`Max ${activeRemaining}`}
                  className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-md focus:outline-none ${
                    errors.amount
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 focus:border-[#0F4C81]'
                  }`}
                />
                {errors.amount && (
                  <p className="mt-1 text-xs text-rose-700 flex items-start gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{errors.amount}</span>
                  </p>
                )}
              </div>
            </div>

            {activeInvoice && (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-0.5">
                  <div className="text-slate-500">Selected Supplier</div>
                  <div className="font-semibold text-slate-900">{activeInvoice.supplierName}</div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-slate-500">Invoice Total</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(activeInvoice.invoiceTotal)}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-slate-500">Previously Paid</div>
                  <div className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatINR(activePaid)}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-slate-500">Remaining Outstanding</div>
                  <div className="font-mono font-bold text-[#0F4C81] tabular-nums">
                    {formatINR(activeRemaining)}
                  </div>
                </div>
                <div>
                  <StatusBadge status={activeInvoice.status} />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional remittance notes..."
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors whitespace-nowrap"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Post Payment</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Payment History Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Payment History ({state.payments.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Every valid payment automatically debits Accounts Payable and credits Cash/Bank in the
            General Ledger.
          </p>
        </div>

        {state.payments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No supplier payments have been recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Payment Ref</th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Payment Date</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {state.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {p.paymentReference}
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigateToInvoice(p.invoiceId)}
                        className="text-[#0F4C81] font-semibold hover:underline"
                      >
                        {p.invoiceNumber}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-slate-800 font-medium">{p.supplierName}</td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateIN(p.paymentDate)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {p.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{p.notes || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
