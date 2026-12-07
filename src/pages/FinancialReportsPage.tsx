import { useMemo, useState } from 'react';
import { Download, Info, Printer } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  AGING_CATEGORIES,
  buildApAgingReport,
  buildProfitAndLossReport,
  exportToCsv,
  formatDateIN,
  formatINR,
  todayISO,
} from '../utils/financeEngine';

export function FinancialReportsPage() {
  const { state, navigateToInvoice } = useFinance();

  const [activeTab, setActiveTab] = useState<'aging' | 'pnl'>('aging');

  // Report A filters
  const [agingSupplierId, setAgingSupplierId] = useState('ALL');
  const [agingAsOfDate, setAgingAsOfDate] = useState(todayISO());
  const [agingFromDate, setAgingFromDate] = useState('');
  const [agingToDate, setAgingToDate] = useState('');

  // Report B filters
  const [pnlFromDate, setPnlFromDate] = useState('');
  const [pnlToDate, setPnlToDate] = useState('');

  const agingReport = useMemo(
    () =>
      buildApAgingReport(state.invoices, state.payments, {
        asOfDate: agingAsOfDate || todayISO(),
        supplierId: agingSupplierId,
        fromDate: agingFromDate || undefined,
        toDate: agingToDate || undefined,
      }),
    [state.invoices, state.payments, agingAsOfDate, agingSupplierId, agingFromDate, agingToDate]
  );

  const pnlReport = useMemo(
    () =>
      buildProfitAndLossReport(state.invoices, state.customerInvoices, {
        fromDate: pnlFromDate || undefined,
        toDate: pnlToDate || undefined,
      }),
    [state.invoices, state.customerInvoices, pnlFromDate, pnlToDate]
  );

  const maxAgingCategoryTotal = useMemo(() => {
    const vals = AGING_CATEGORIES.map((c) => agingReport.categoryTotals[c]);
    return Math.max(1, ...vals);
  }, [agingReport]);

  const handleExportAgingCsv = () => {
    exportToCsv(
      `ap_aging_report_${agingAsOfDate}.csv`,
      [
        'Supplier',
        'Invoice Number',
        'Invoice Date',
        'Due Date',
        'Invoice Total (INR)',
        'Total Payments (INR)',
        'Outstanding Balance (INR)',
        'Days Overdue',
        'Aging Category',
      ],
      agingReport.rows.map((r) => [
        r.invoice.supplierName,
        r.invoice.invoiceNumber,
        r.invoice.invoiceDate,
        r.invoice.dueDate,
        r.invoice.invoiceTotal,
        r.amountPaid,
        r.outstandingBalance,
        r.daysOverdue,
        r.agingCategory,
      ])
    );
  };

  const handleExportPnlCsv = () => {
    const rows: (string | number)[][] = [
      ['Total Revenue (Customer Invoices)', pnlReport.totalRevenue, '100%'],
      ['Total Recognized Expenses (Approved AP)', pnlReport.recognizedExpenses, '—'],
      [
        'Net Profit or Loss',
        pnlReport.netProfitOrLoss,
        pnlReport.profitMarginPercent !== null ? `${pnlReport.profitMarginPercent}%` : 'N/A',
      ],
      ['---', '---', '---'],
      ...pnlReport.expenseByCategory.map((c) => [
        `Expense: ${c.category}`,
        c.amount,
        `${c.percentage}% of Expenses`,
      ]),
    ];
    exportToCsv('profit_and_loss_summary.csv', ['Line Item', 'Amount (INR)', 'Notes'], rows);
  };

  return (
    <div className="space-y-6">
      {/* Header & Report Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Dynamic Financial Reports</h2>
          <p className="text-sm text-slate-600">
            Calculated live from stored supplier invoices, payments, and customer revenue records.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('aging')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeTab === 'aging'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Report A: AP Aging
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pnl')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
              activeTab === 'pnl'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Report B: Profit & Loss
          </button>
        </div>
      </div>

      {/* REPORT A: ACCOUNTS PAYABLE AGING REPORT */}
      {activeTab === 'aging' && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-end justify-between gap-4 no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Supplier Filter
                </label>
                <select
                  value={agingSupplierId}
                  onChange={(e) => setAgingSupplierId(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="ALL">All Suppliers</option>
                  {state.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Aging As-Of Date
                </label>
                <input
                  type="date"
                  value={agingAsOfDate}
                  onChange={(e) => setAgingAsOfDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Invoice From Date
                </label>
                <input
                  type="date"
                  value={agingFromDate}
                  onChange={(e) => setAgingFromDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Invoice To Date
                </label>
                <input
                  type="date"
                  value={agingToDate}
                  onChange={(e) => setAgingToDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={handleExportAgingCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-[11px] font-medium text-slate-500">
                Total Outstanding Payables
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-[#0F4C81] tabular-nums">
                {formatINR(agingReport.totalOutstandingPayables)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {agingReport.rows.length} unpaid approved
              </div>
            </div>

            {AGING_CATEGORIES.map((cat) => (
              <div key={cat} className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-[11px] font-medium text-slate-500 truncate" title={cat}>
                  {cat}
                </div>
                <div
                  className={`mt-1 text-base font-bold font-mono tabular-nums ${
                    cat === 'Not Due' ? 'text-sky-700' : 'text-slate-900'
                  }`}
                >
                  {formatINR(agingReport.categoryTotals[cat])}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {agingReport.categoryCounts[cat]}{' '}
                  {agingReport.categoryCounts[cat] === 1 ? 'invoice' : 'invoices'}
                </div>
              </div>
            ))}
          </div>

          {/* Aging Chart */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 print-break-inside-avoid">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Payable Aging Distribution (As of {formatDateIN(agingAsOfDate)})
                </h3>
                <p className="text-xs text-slate-500">
                  Not Due represents upcoming obligations; overdue buckets count days past due date.
                  Fully paid & rejected invoices are excluded.
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {AGING_CATEGORIES.map((cat) => {
                const amt = agingReport.categoryTotals[cat];
                const pct = Math.round((amt / maxAgingCategoryTotal) * 100);
                return (
                  <div key={cat} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-4 sm:col-span-3 font-medium text-slate-700">
                      {cat}
                    </div>
                    <div className="col-span-5 sm:col-span-7 h-3 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${
                          cat === 'Not Due'
                            ? 'bg-sky-600'
                            : cat === '1–30 days overdue'
                            ? 'bg-amber-500'
                            : cat === '31–60 days overdue'
                            ? 'bg-orange-500'
                            : 'bg-rose-600'
                        }`}
                        style={{ width: `${amt > 0 ? Math.max(3, pct) : 0}%` }}
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(amt)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Detailed Aging Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Accounts Payable Aging Schedule
              </h3>
              <span className="text-xs text-slate-500">
                {state.companyName} · As of {formatDateIN(agingAsOfDate)}
              </span>
            </div>

            {agingReport.rows.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No outstanding approved payables match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-3 px-4">Supplier</th>
                      <th className="py-3 px-4">Invoice #</th>
                      <th className="py-3 px-4">Invoice Date</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4 text-right">Invoice Total</th>
                      <th className="py-3 px-4 text-right">Payments</th>
                      <th className="py-3 px-4 text-right">Outstanding</th>
                      <th className="py-3 px-4 text-right">Days Overdue</th>
                      <th className="py-3 px-4">Aging Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {agingReport.rows.map((r) => (
                      <tr key={r.invoice.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {r.invoice.supplierName}
                        </td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => navigateToInvoice(r.invoice.id)}
                            className="text-[#0F4C81] font-semibold hover:underline"
                          >
                            {r.invoice.invoiceNumber}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateIN(r.invoice.invoiceDate)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateIN(r.invoice.dueDate)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatINR(r.invoice.invoiceTotal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                          {formatINR(r.amountPaid)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatINR(r.outstandingBalance)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {r.daysOverdue > 0 ? (
                            <span className="text-rose-700 font-semibold">{r.daysOverdue}d</span>
                          ) : (
                            <span className="text-sky-700">0d (Not Due)</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              r.agingCategory === 'Not Due'
                                ? 'text-sky-700'
                                : r.agingCategory === '1–30 days overdue'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {r.agingCategory}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t-2 border-slate-300 text-xs font-bold text-slate-900">
                      <td colSpan={6} className="py-3 px-4">
                        Total Outstanding Payables
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatINR(agingReport.totalOutstandingPayables)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* REPORT B: PROFIT AND LOSS SUMMARY */}
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          {/* Date Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-end justify-between gap-4 no-print">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={pnlFromDate}
                  onChange={(e) => setPnlFromDate(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={pnlToDate}
                  onChange={(e) => setPnlToDate(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              {(pnlFromDate || pnlToDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setPnlFromDate('');
                    setPnlToDate('');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-[#0F4C81] hover:underline"
                >
                  Clear Range
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Report</span>
              </button>
              <button
                type="button"
                onClick={handleExportPnlCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* P&L KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Total Revenue (AR)</div>
              <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
                {formatINR(pnlReport.totalRevenue)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                From {pnlReport.revenueInvoiceCount} customer invoices
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">
                Recognized Expenses (AP)
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
                {formatINR(pnlReport.recognizedExpenses)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                From {pnlReport.expenseInvoiceCount} approved supplier invoices
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Net Profit or Loss</div>
              <div
                className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
                  pnlReport.netProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatINR(pnlReport.netProfitOrLoss)}
              </div>
              <div className="mt-1 text-xs text-slate-500">Revenue − Recognized Expenses</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Profit Margin</div>
              <div className="mt-1.5 text-2xl font-bold font-mono text-[#0F4C81] tabular-nums">
                {pnlReport.profitMarginPercent !== null
                  ? `${pnlReport.profitMarginPercent.toFixed(2)}%`
                  : 'N/A'}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                (Net Profit ÷ Total Revenue) × 100
              </div>
            </div>
          </div>

          {pnlReport.revenueInvoiceCount === 0 && pnlReport.expenseInvoiceCount === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-600">
              No revenue or recognized expense transactions fall within the selected date range.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Statement Format P&L */}
              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Profit & Loss Statement — {state.companyName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {pnlFromDate || pnlToDate
                        ? `Period: ${pnlFromDate || 'Start'} to ${pnlToDate || 'Current'}`
                        : `All recorded periods (${state.fiscalYear})`}
                    </p>
                  </div>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-5">Particulars</th>
                      <th className="py-2.5 px-5 text-right">Amount (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-emerald-50/40 font-semibold text-slate-900">
                      <td className="py-3 px-5">Operating Revenue (Customer Invoices)</td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums text-emerald-700">
                        {formatINR(pnlReport.totalRevenue)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/60 font-semibold text-slate-800">
                      <td className="py-2.5 px-5" colSpan={2}>
                        Less: Recognized Operating Expenses (Pre-GST Expense Amount)
                      </td>
                    </tr>
                    {pnlReport.expenseByCategory.map((item) => (
                      <tr key={item.category}>
                        <td className="py-2.5 px-5 pl-8 text-slate-700">{item.category}</td>
                        <td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-900">
                          {formatINR(item.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="font-semibold text-slate-900 bg-slate-50/70">
                      <td className="py-3 px-5">Total Recognized Expenses</td>
                      <td className="py-3 px-5 text-right font-mono tabular-nums">
                        {formatINR(pnlReport.recognizedExpenses)}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-300 text-sm font-bold text-slate-900">
                      <td className="py-3.5 px-5">
                        {pnlReport.netProfitOrLoss >= 0 ? 'Net Profit' : 'Net Loss'}
                      </td>
                      <td
                        className={`py-3.5 px-5 text-right font-mono tabular-nums ${
                          pnlReport.netProfitOrLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatINR(pnlReport.netProfitOrLoss)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </section>

              {/* Category Breakdown Chart */}
              <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
                <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                  Expense Category Share
                </h3>
                <div className="mt-4 space-y-3.5">
                  {pnlReport.expenseByCategory.map((item) => (
                    <div key={item.category} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">{item.category}</span>
                        <span className="font-mono text-slate-900 tabular-nums">
                          {formatINR(item.amount)} ({item.percentage.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-[#0F4C81]"
                          style={{ width: `${Math.max(3, item.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* Simplified Accounting Assumptions */}
          <div className="bg-sky-50/70 border border-sky-200 rounded-lg p-4 text-xs text-slate-700 space-y-1.5">
            <div className="font-semibold text-slate-900 flex items-center gap-2">
              <Info className="w-4 h-4 text-[#0F4C81]" />
              <span>Simplified Educational Accounting Assumptions</span>
            </div>
            <ul className="list-disc pl-6 space-y-1">
              <li>
                <strong>Accrual Expense Recognition:</strong> Expenses are recognized when a
                supplier invoice is <em>Approved</em> (including Partially Paid and Paid invoices).
                Supplier payments settle the Accounts Payable liability and are{' '}
                <strong>never double-counted</strong> as additional expenses.
              </li>
              <li>
                <strong>GST Treatment:</strong> Input GST on supplier invoices is recorded to an
                Input GST asset/credit account rather than expensed in P&L.
              </li>
              <li>
                <strong>Exclusions:</strong> Draft, Pending Approval, and Rejected supplier invoices
                are excluded from Recognized Expenses until approved.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
