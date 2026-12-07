import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFinance } from '../context/FinanceContext';
import { InvoiceStatus } from '../types/finance';
import {
  AGING_CATEGORIES,
  computeDashboardMetrics,
  formatDateIN,
  formatINR,
  getInvoiceOutstandingBalance,
  getInvoicePaidAmount,
} from '../utils/financeEngine';

const STATUS_ORDER: InvoiceStatus[] = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Partially Paid',
  'Paid',
  'Rejected',
];

export function DashboardPage() {
  const { state, setCurrentPage, navigateToInvoice, setOpenCreateInvoiceOnAp } = useFinance();

  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);

  const statusCounts = useMemo(() => {
    const map: Record<InvoiceStatus, { count: number; total: number }> = {
      Draft: { count: 0, total: 0 },
      'Pending Approval': { count: 0, total: 0 },
      Approved: { count: 0, total: 0 },
      Rejected: { count: 0, total: 0 },
      'Partially Paid': { count: 0, total: 0 },
      Paid: { count: 0, total: 0 },
    };
    for (const inv of state.invoices) {
      map[inv.status].count += 1;
      map[inv.status].total += inv.invoiceTotal;
    }
    return map;
  }, [state.invoices]);

  const maxAgingAmount = useMemo(() => {
    const vals = AGING_CATEGORIES.map((c) => metrics.aging.categoryTotals[c]);
    return Math.max(1, ...vals);
  }, [metrics.aging.categoryTotals]);

  const maxRevExp = Math.max(1, metrics.recordedRevenue, metrics.recognizedExpenses);

  const demoInv1001 = state.invoices.find(
    (inv) => inv.invoiceNumber.toUpperCase() === 'INV-1001'
  );
  const demoInv1001Paid = demoInv1001
    ? getInvoicePaidAmount(demoInv1001.id, state.payments)
    : 0;
  const demoInv1001Balance = demoInv1001
    ? getInvoiceOutstandingBalance(demoInv1001, state.payments)
    : 0;

  const pendingApprovals = state.invoices.filter((i) => i.status === 'Pending Approval');

  return (
    <div className="space-y-6">
      {/* Context Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {state.companyName} · {state.fiscalYear} · Educational Prototype — Demo Data
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
            Finance Operations Overview
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            All KPIs, aging buckets, and profit figures below calculate dynamically from stored
            Payables, Receivables, and General Ledger records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setOpenCreateInvoiceOnAp(true);
              setCurrentPage('accounts-payable');
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors whitespace-nowrap"
          >
            Create Supplier Invoice
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('reports')}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
          >
            View Financial Reports
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Payables Outstanding</span>
            <IndianRupee className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatINR(metrics.totalPayablesOutstanding)}
          </div>
          <div className="mt-2 text-xs text-slate-600">
            {metrics.aging.rows.length} approved unpaid{' '}
            {metrics.aging.rows.length === 1 ? 'invoice' : 'invoices'} ·{' '}
            <span className="text-rose-700 font-medium">
              {metrics.overdueInvoicesCount} overdue
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Receivables Outstanding</span>
            <FileText className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatINR(metrics.totalReceivablesOutstanding)}
          </div>
          <div className="mt-2 text-xs text-slate-600">
            From {state.customerInvoices.length} customer{' '}
            {state.customerInvoices.length === 1 ? 'invoice' : 'invoices'} (AR)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending & Overdue AP</span>
            <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-3 font-mono tabular-nums">
            <span className="text-2xl font-bold text-amber-700">
              {metrics.pendingInvoicesCount}
            </span>
            <span className="text-xs font-sans text-slate-500">pending/draft</span>
            <span className="text-slate-300">/</span>
            <span className="text-2xl font-bold text-rose-700">
              {metrics.overdueInvoicesCount}
            </span>
            <span className="text-xs font-sans text-slate-500">overdue</span>
          </div>
          <div className="mt-2 text-xs text-slate-600">
            {pendingApprovals.length} awaiting manager approval
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Net Profit / Loss (P&L)</span>
            <TrendingUp className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              metrics.netProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINR(metrics.netProfitOrLoss)}
          </div>
          <div className="mt-2 text-xs text-slate-600 font-mono tabular-nums">
            Rev {formatINR(metrics.recordedRevenue)} − Exp {formatINR(metrics.recognizedExpenses)}
            {metrics.profitMarginPercent !== null && (
              <span className="font-sans text-slate-500">
                {' '}
                · {metrics.profitMarginPercent.toFixed(1)}% margin
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* AP Aging Visualization */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Accounts Payable Aging Breakdown
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Calculated dynamically from invoice due dates vs. current date
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentPage('reports')}
              className="text-xs font-semibold text-[#0F4C81] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Full Aging Report</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {AGING_CATEGORIES.map((category) => {
              const amount = metrics.aging.categoryTotals[category];
              const count = metrics.aging.categoryCounts[category];
              const pct = Math.round((amount / maxAgingAmount) * 100);
              const isOverdue = category !== 'Not Due';
              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {category}{' '}
                      <span className="text-slate-400 font-normal">({count})</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(amount)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        category === 'Not Due'
                          ? 'bg-sky-600'
                          : category === '1–30 days overdue'
                          ? 'bg-amber-500'
                          : category === '31–60 days overdue'
                          ? 'bg-orange-500'
                          : isOverdue
                          ? 'bg-rose-600'
                          : 'bg-slate-400'
                      }`}
                      style={{ width: `${amount > 0 ? Math.max(3, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Financial Summary & Invoice Status */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Revenue vs. Recognized Expenses
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  P&L basis · General Ledger{' '}
                  {metrics.glBalanced ? (
                    <span className="text-emerald-700 font-medium">Balanced</span>
                  ) : (
                    <span className="text-rose-700 font-medium">Unbalanced</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentPage('general-ledger')}
                className="text-xs font-semibold text-[#0F4C81] hover:underline whitespace-nowrap"
              >
                View GL
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">Recorded Revenue (AR)</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(metrics.recordedRevenue)}
                  </span>
                </div>
                <div className="h-3 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-600"
                    style={{
                      width: `${
                        metrics.recordedRevenue > 0
                          ? Math.max(4, Math.round((metrics.recordedRevenue / maxRevExp) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700">
                    Recognized Expenses (Approved AP)
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(metrics.recognizedExpenses)}
                  </span>
                </div>
                <div className="h-3 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-[#0F4C81]"
                    style={{
                      width: `${
                        metrics.recognizedExpenses > 0
                          ? Math.max(4, Math.round((metrics.recognizedExpenses / maxRevExp) * 100))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-900 mb-2.5">
              Supplier Invoice Status Summary
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              {STATUS_ORDER.map((st) => (
                <div key={st} className="flex items-center justify-between py-1">
                  <StatusBadge status={st} />
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {statusCounts[st].count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Demonstration Transaction Highlight & Pending Approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Reference Demonstration Transaction
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Fictional Demo Data · Pre-configured end-to-end AP-to-GL traceability
              </p>
            </div>
            {demoInv1001 && (
              <button
                type="button"
                onClick={() => navigateToInvoice(demoInv1001.id)}
                className="text-xs font-semibold text-[#0F4C81] hover:underline whitespace-nowrap"
              >
                Inspect INV-1001
              </button>
            )}
          </div>

          {demoInv1001 ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {demoInv1001.invoiceNumber}
                  </span>
                  <span className="text-slate-300 mx-2">·</span>
                  <span className="text-sm font-medium text-slate-700">
                    {demoInv1001.supplierName}
                  </span>
                </div>
                <StatusBadge status={demoInv1001.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div>
                  <div className="text-slate-500">Expense + GST</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {formatINR(demoInv1001.expenseAmount)} + {formatINR(demoInv1001.gstAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Invoice Total</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {formatINR(demoInv1001.invoiceTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Amount Paid</div>
                  <div className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {formatINR(demoInv1001Paid)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Outstanding Balance</div>
                  <div className="font-mono font-semibold text-amber-700 tabular-nums mt-0.5">
                    {formatINR(demoInv1001Balance)}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 text-xs text-slate-500">
              INV-1001 is not present in current storage. Use Settings → Reset Demo Data to restore
              it.
            </div>
          )}
        </section>

        {/* Action Queue: Pending Approvals */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Invoices Awaiting Approval ({pendingApprovals.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Payments and GL posting are locked until manager approval
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentPage('accounts-payable')}
              className="text-xs font-semibold text-[#0F4C81] hover:underline whitespace-nowrap"
            >
              All Invoices
            </button>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>All submitted invoices have been reviewed.</span>
            </div>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {pendingApprovals.slice(0, 4).map((inv) => (
                <div
                  key={inv.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      <span className="font-mono font-semibold">{inv.invoiceNumber}</span> ·{' '}
                      {inv.supplierName}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      Due {formatDateIN(inv.dueDate)} · {inv.expenseCategory}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(inv.invoiceTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateToInvoice(inv.id)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-[#0F4C81] bg-sky-50 hover:bg-sky-100 rounded transition-colors"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Financial Activity</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Latest recorded invoices, approvals, payments, and receipts
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage('transactions')}
            className="text-xs font-semibold text-[#0F4C81] hover:underline whitespace-nowrap"
          >
            Full Audit Log
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Reference</th>
                <th className="py-2.5 px-4">Activity Summary</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {state.auditEvents.slice(0, 6).map((evt) => (
                <tr key={evt.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {evt.reference}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{evt.summary}</td>
                  <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">{evt.actor}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {evt.amount !== undefined ? formatINR(evt.amount) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {metrics.overdueInvoicesCount > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between gap-4 text-xs text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>{metrics.overdueInvoicesCount} approved supplier invoices</strong> are
              currently past their due date. Review the AP Aging Report to prioritize disbursements.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage('reports')}
            className="font-semibold text-amber-900 underline whitespace-nowrap shrink-0"
          >
            Open Aging Report
          </button>
        </div>
      )}
    </div>
  );
}
