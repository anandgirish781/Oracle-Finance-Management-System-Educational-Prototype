import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFinance } from '../context/FinanceContext';
import { ExpenseCategory, InvoiceStatus, InvoiceValidationErrors } from '../types/finance';
import {
  calculateGstAndTotal,
  computeDaysOverdue,
  EXPENSE_CATEGORIES,
  exportToCsv,
  formatDateIN,
  formatINR,
  getInvoiceOutstandingBalance,
  getInvoicePaidAmount,
  GST_RATES,
  todayISO,
} from '../utils/financeEngine';

type SortField = 'invoiceNumber' | 'invoiceDate' | 'dueDate' | 'invoiceTotal' | 'outstanding';

export function AccountsPayablePage() {
  const {
    state,
    navigateToInvoice,
    createSupplierInvoice,
    openCreateInvoiceOnAp,
    setOpenCreateInvoiceOnAp,
    globalSearchQuery,
  } = useFinance();

  const [showCreateForm, setShowCreateForm] = useState(openCreateInvoiceOnAp);
  const [searchTerm, setSearchTerm] = useState(globalSearchQuery);
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvoiceStatus>('ALL');
  const [dueFilter, setDueFilter] = useState<'ALL' | 'OVERDUE' | 'UPCOMING'>('ALL');
  const [sortField, setSortField] = useState<SortField>('invoiceDate');
  const [sortAsc, setSortAsc] = useState(false);

  // Create invoice form fields
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id || '');
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 15);
    return dt.toISOString().slice(0, 10);
  });
  const [description, setDescription] = useState('');
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>('Office Supplies');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [gstRate, setGstRate] = useState<number>(18);
  const [errors, setErrors] = useState<InvoiceValidationErrors>({});
  const [savedBanner, setSavedBanner] = useState<{
    id: string;
    invoiceNumber: string;
    total: number;
    status: string;
  } | null>(null);

  useEffect(() => {
    if (openCreateInvoiceOnAp) {
      setShowCreateForm(true);
      setOpenCreateInvoiceOnAp(false);
    }
  }, [openCreateInvoiceOnAp, setOpenCreateInvoiceOnAp]);

  useEffect(() => {
    if (globalSearchQuery) {
      setSearchTerm(globalSearchQuery);
    }
  }, [globalSearchQuery]);

  const liveCalc = useMemo(() => {
    const num = Number(expenseAmount);
    return calculateGstAndTotal(Number.isFinite(num) ? num : 0, gstRate);
  }, [expenseAmount, gstRate]);

  const enrichedInvoices = useMemo(() => {
    const today = todayISO();
    return state.invoices.map((inv) => {
      const paid = getInvoicePaidAmount(inv.id, state.payments);
      const outstanding = getInvoiceOutstandingBalance(inv, state.payments);
      const daysOverdue =
        inv.status !== 'Paid' && inv.status !== 'Rejected' && outstanding > 0
          ? computeDaysOverdue(inv.dueDate, today)
          : 0;
      return { inv, paid, outstanding, daysOverdue };
    });
  }, [state.invoices, state.payments]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = enrichedInvoices.filter(({ inv, outstanding, daysOverdue }) => {
      if (q) {
        const matchNum = inv.invoiceNumber.toLowerCase().includes(q);
        const matchSup = inv.supplierName.toLowerCase().includes(q);
        if (!matchNum && !matchSup) return false;
      }
      if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
      if (dueFilter === 'OVERDUE' && !(daysOverdue > 0 && outstanding > 0)) return false;
      if (dueFilter === 'UPCOMING' && !(daysOverdue === 0 && outstanding > 0)) return false;
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'invoiceNumber') {
        cmp = a.inv.invoiceNumber.localeCompare(b.inv.invoiceNumber);
      } else if (sortField === 'invoiceDate') {
        cmp = a.inv.invoiceDate.localeCompare(b.inv.invoiceDate);
      } else if (sortField === 'dueDate') {
        cmp = a.inv.dueDate.localeCompare(b.inv.dueDate);
      } else if (sortField === 'invoiceTotal') {
        cmp = a.inv.invoiceTotal - b.inv.invoiceTotal;
      } else if (sortField === 'outstanding') {
        cmp = a.outstanding - b.outstanding;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [enrichedInvoices, searchTerm, statusFilter, dueFilter, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleSaveInvoice = (submitForApproval: boolean) => {
    setSavedBanner(null);
    const res = createSupplierInvoice(
      {
        invoiceNumber,
        supplierId,
        invoiceDate,
        dueDate,
        description,
        expenseCategory,
        expenseAmount: Number(expenseAmount),
        gstRate,
      },
      submitForApproval
    );

    if (!res.ok) {
      setErrors(res.errors || {});
      return;
    }

    setErrors({});
    if (res.invoice) {
      setSavedBanner({
        id: res.invoice.id,
        invoiceNumber: res.invoice.invoiceNumber,
        total: res.invoice.invoiceTotal,
        status: res.invoice.status,
      });
    }
    setInvoiceNumber('');
    setDescription('');
    setExpenseAmount('');
  };

  const handleExportCsv = () => {
    exportToCsv(
      'accounts_payable_invoices.csv',
      [
        'Invoice Number',
        'Supplier',
        'Invoice Date',
        'Due Date',
        'Expense Category',
        'Expense Amount (INR)',
        'GST Rate (%)',
        'GST Amount (INR)',
        'Invoice Total (INR)',
        'Amount Paid (INR)',
        'Outstanding Balance (INR)',
        'Status',
      ],
      filteredRows.map(({ inv, paid, outstanding }) => [
        inv.invoiceNumber,
        inv.supplierName,
        inv.invoiceDate,
        inv.dueDate,
        inv.expenseCategory,
        inv.expenseAmount,
        inv.gstRate,
        inv.gstAmount,
        inv.invoiceTotal,
        paid,
        outstanding,
        inv.status,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Supplier Invoices</h2>
          <p className="text-sm text-slate-600">
            Create supplier bills with automated GST calculation, search/filter invoices, and open
            details for approval.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors"
          >
            {showCreateForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showCreateForm ? 'Hide Invoice Form' : 'Create Supplier Invoice'}</span>
          </button>
        </div>
      </div>

      {/* Create Supplier Invoice Form */}
      {showCreateForm && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                New Supplier Invoice Entry
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                GST amount and Invoice Total calculate automatically. Duplicate invoice numbers are
                rejected.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setInvoiceNumber('INV-1010');
                setSupplierId(state.suppliers[0]?.id || '');
                setDescription('Office supplies and printer consumables');
                setExpenseCategory('Office Supplies');
                setExpenseAmount('10000');
                setGstRate(18);
                setErrors({});
              }}
              className="text-xs font-medium text-[#0F4C81] hover:underline"
            >
              Pre-fill ₹10,000 + 18% GST Example
            </button>
          </div>

          {savedBanner && (
            <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Saved invoice <strong className="font-mono">{savedBanner.invoiceNumber}</strong>{' '}
                  with total <strong className="font-mono">{formatINR(savedBanner.total)}</strong>{' '}
                  ({savedBanner.status}).
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigateToInvoice(savedBanner.id)}
                className="font-semibold text-emerald-800 underline"
              >
                Open Invoice Details & Approval
              </button>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Invoice Number */}
            <div>
              <label
                htmlFor="ap-inv-number"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Invoice Number <span className="text-rose-600">*</span>
              </label>
              <input
                id="ap-inv-number"
                type="text"
                value={invoiceNumber}
                onChange={(e) => {
                  setInvoiceNumber(e.target.value);
                  if (errors.invoiceNumber) setErrors({ ...errors, invoiceNumber: undefined });
                }}
                placeholder="e.g. INV-1010"
                className={`w-full px-3 py-2 text-sm font-mono border rounded-md focus:outline-none ${
                  errors.invoiceNumber
                    ? 'border-rose-400 bg-rose-50/40 focus:border-rose-600'
                    : 'border-slate-300 focus:border-[#0F4C81]'
                }`}
              />
              {errors.invoiceNumber && (
                <p className="mt-1 text-xs text-rose-700 flex items-start gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{errors.invoiceNumber}</span>
                </p>
              )}
            </div>

            {/* Supplier */}
            <div>
              <label
                htmlFor="ap-supplier"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Supplier Name <span className="text-rose-600">*</span>
              </label>
              <select
                id="ap-supplier"
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  if (errors.supplierId) setErrors({ ...errors, supplierId: undefined });
                }}
                className={`w-full px-3 py-2 text-sm border rounded-md bg-white focus:outline-none ${
                  errors.supplierId
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 focus:border-[#0F4C81]'
                }`}
              >
                <option value="">Select supplier...</option>
                {state.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {errors.supplierId && (
                <p className="mt-1 text-xs text-rose-700">{errors.supplierId}</p>
              )}
            </div>

            {/* Expense Category */}
            <div>
              <label
                htmlFor="ap-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Expense Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="ap-category"
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Invoice Date */}
            <div>
              <label
                htmlFor="ap-inv-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Invoice Date <span className="text-rose-600">*</span>
              </label>
              <input
                id="ap-inv-date"
                type="date"
                value={invoiceDate}
                onChange={(e) => {
                  setInvoiceDate(e.target.value);
                  if (errors.invoiceDate) setErrors({ ...errors, invoiceDate: undefined });
                }}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none ${
                  errors.invoiceDate
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 focus:border-[#0F4C81]'
                }`}
              />
              {errors.invoiceDate && (
                <p className="mt-1 text-xs text-rose-700">{errors.invoiceDate}</p>
              )}
            </div>

            {/* Due Date */}
            <div>
              <label
                htmlFor="ap-due-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Due Date <span className="text-rose-600">*</span>
              </label>
              <input
                id="ap-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (errors.dueDate) setErrors({ ...errors, dueDate: undefined });
                }}
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none ${
                  errors.dueDate
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 focus:border-[#0F4C81]'
                }`}
              />
              {errors.dueDate && (
                <p className="mt-1 text-xs text-rose-700">{errors.dueDate}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="ap-description"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Description <span className="text-rose-600">*</span>
              </label>
              <input
                id="ap-description"
                type="text"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (errors.description) setErrors({ ...errors, description: undefined });
                }}
                placeholder="Goods or service details"
                className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none ${
                  errors.description
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 focus:border-[#0F4C81]'
                }`}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-rose-700">{errors.description}</p>
              )}
            </div>

            {/* Expense Amount */}
            <div>
              <label
                htmlFor="ap-expense-amt"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Expense Amount (₹) <span className="text-rose-600">*</span>
              </label>
              <input
                id="ap-expense-amt"
                type="number"
                min="0"
                step="0.01"
                value={expenseAmount}
                onChange={(e) => {
                  setExpenseAmount(e.target.value);
                  if (errors.expenseAmount) setErrors({ ...errors, expenseAmount: undefined });
                }}
                placeholder="e.g. 10000"
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-md focus:outline-none ${
                  errors.expenseAmount
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-300 focus:border-[#0F4C81]'
                }`}
              />
              {errors.expenseAmount && (
                <p className="mt-1 text-xs text-rose-700">{errors.expenseAmount}</p>
              )}
            </div>

            {/* GST Rate */}
            <div>
              <label
                htmlFor="ap-gst-rate"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                GST Rate (%) <span className="text-rose-600">*</span>
              </label>
              <select
                id="ap-gst-rate"
                value={gstRate}
                onChange={(e) => setGstRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}% GST
                  </option>
                ))}
              </select>
            </div>

            {/* Auto-Calculated GST & Total */}
            <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-2.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-medium text-slate-500">GST Amount</div>
                <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                  {formatINR(liveCalc.gstAmount)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-medium text-slate-500">Invoice Total</div>
                <div className="text-base font-mono font-bold text-[#0F4C81] tabular-nums">
                  {formatINR(liveCalc.invoiceTotal)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => handleSaveInvoice(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => handleSaveInvoice(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors"
            >
              Save & Submit for Approval
            </button>
          </div>
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by invoice number or supplier name..."
              aria-label="Search invoices by number or supplier"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | InvoiceStatus)}
              aria-label="Filter by invoice status"
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700 focus:outline-none focus:border-[#0F4C81]"
            >
              <option value="ALL">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={dueFilter}
              onChange={(e) => setDueFilter(e.target.value as 'ALL' | 'OVERDUE' | 'UPCOMING')}
              aria-label="Filter by due date status"
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700 focus:outline-none focus:border-[#0F4C81]"
            >
              <option value="ALL">All Due Dates</option>
              <option value="OVERDUE">Overdue Unpaid Only</option>
              <option value="UPCOMING">Not Yet Due (Unpaid)</option>
            </select>

            {(searchTerm || statusFilter !== 'ALL' || dueFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('ALL');
                  setDueFilter('ALL');
                }}
                className="px-3 py-2 text-xs font-semibold text-[#0F4C81] hover:underline"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {/* Invoice Table */}
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No supplier invoices match the current search or filters.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your filters or create a new supplier invoice to get started.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('ALL');
                  setDueFilter('ALL');
                }}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md hover:bg-[#0c3c66]"
              >
                Create Invoice
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('invoiceNumber')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Invoice #</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('invoiceDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Invoice Date</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('dueDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>Due Date</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('invoiceTotal')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                    >
                      <span>Total</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('outstanding')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                    >
                      <span>Outstanding</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRows.map(({ inv, paid, outstanding, daysOverdue }) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigateToInvoice(inv.id)}
                        className="text-[#0F4C81] hover:underline"
                      >
                        {inv.invoiceNumber}
                      </button>
                      {inv.isDemoData && (
                        <span className="ml-2 text-[10px] font-sans font-normal text-slate-400">
                          Demo
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-800 font-medium">{inv.supplierName}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateIN(inv.invoiceDate)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                      <span className="text-slate-700">{formatDateIN(inv.dueDate)}</span>
                      {daysOverdue > 0 && (
                        <span className="ml-1.5 text-[11px] font-medium text-rose-700">
                          ({daysOverdue}d overdue)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {formatINR(inv.invoiceTotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatINR(paid)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {inv.status === 'Rejected' ? '—' : formatINR(outstanding)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigateToInvoice(inv.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F4C81] hover:bg-sky-50 rounded transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </button>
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
