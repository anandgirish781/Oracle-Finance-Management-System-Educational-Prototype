import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  ReceiptIndianRupee,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useFinance } from '../context/FinanceContext';
import { CustomerInvoiceStatus, PaymentMethod } from '../types/finance';
import {
  formatDateIN,
  formatINR,
  getCustomerInvoiceOutstanding,
  getCustomerInvoiceReceivedAmount,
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

export function AccountsReceivablePage() {
  const { state, createCustomer, createCustomerInvoice, recordCustomerReceipt } = useFinance();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CustomerInvoiceStatus>('ALL');
  const [showNewInvoice, setShowNewInvoice] = useState(false);
  const [showNewCustomer, setShowNewCustomer] = useState(false);

  // New Customer Invoice state
  const [arInvNumber, setArInvNumber] = useState('');
  const [customerId, setCustomerId] = useState(state.customers[0]?.id || '');
  const [invDate, setInvDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 15);
    return dt.toISOString().slice(0, 10);
  });
  const [description, setDescription] = useState('');
  const [revenueCategory, setRevenueCategory] = useState('Consulting Services');
  const [amount, setAmount] = useState('');
  const [arError, setArError] = useState('');

  // New Customer state
  const [custName, setCustName] = useState('');
  const [custGstin, setCustGstin] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custCity, setCustCity] = useState('');
  const [custError, setCustError] = useState('');

  // Receipt modal / inline panel
  const [receiptTargetId, setReceiptTargetId] = useState<string | null>(null);
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayISO());
  const [receiptMethod, setReceiptMethod] = useState<PaymentMethod>('NEFT');
  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptError, setReceiptError] = useState('');

  const summary = useMemo(() => {
    const totalBilled = round2(state.customerInvoices.reduce((s, ci) => s + ci.amount, 0));
    const totalReceived = round2(
      state.customerInvoices.reduce(
        (s, ci) => s + getCustomerInvoiceReceivedAmount(ci.id, state.customerReceipts),
        0
      )
    );
    const totalOutstanding = round2(
      state.customerInvoices.reduce(
        (s, ci) => s + getCustomerInvoiceOutstanding(ci, state.customerReceipts),
        0
      )
    );
    return { totalBilled, totalReceived, totalOutstanding };
  }, [state.customerInvoices, state.customerReceipts]);

  const enrichedInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.customerInvoices
      .map((ci) => {
        const received = getCustomerInvoiceReceivedAmount(ci.id, state.customerReceipts);
        const outstanding = getCustomerInvoiceOutstanding(ci, state.customerReceipts);
        return { ci, received, outstanding };
      })
      .filter(({ ci }) => {
        if (q) {
          const match =
            ci.invoiceNumber.toLowerCase().includes(q) ||
            ci.customerName.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (statusFilter !== 'ALL' && ci.status !== statusFilter) return false;
        return true;
      });
  }, [state.customerInvoices, state.customerReceipts, search, statusFilter]);

  const handleCreateArInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    setArError('');
    const res = createCustomerInvoice({
      invoiceNumber: arInvNumber,
      customerId,
      invoiceDate: invDate,
      dueDate,
      description,
      revenueCategory,
      amount: Number(amount),
    });
    if (!res.ok) {
      setArError(res.message);
      return;
    }
    setArInvNumber('');
    setDescription('');
    setAmount('');
    setShowNewInvoice(false);
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    setCustError('');
    const res = createCustomer({
      name: custName,
      gstin: custGstin,
      email: custEmail,
      city: custCity || 'Bengaluru',
    });
    if (!res.ok) {
      setCustError(res.message);
      return;
    }
    if (res.customer) {
      setCustomerId(res.customer.id);
    }
    setCustName('');
    setCustGstin('');
    setCustEmail('');
    setCustCity('');
    setShowNewCustomer(false);
  };

  const openReceiptForm = (invoiceId: string, outstanding: number) => {
    setReceiptTargetId(invoiceId);
    setReceiptRef(`REC-2026-${String(state.customerReceipts.length + 1).padStart(3, '0')}`);
    setReceiptAmount(String(outstanding));
    setReceiptError('');
  };

  const handleRecordReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptTargetId) return;
    setReceiptError('');
    const res = recordCustomerReceipt({
      receiptReference: receiptRef,
      customerInvoiceId: receiptTargetId,
      receiptDate,
      paymentMethod: receiptMethod,
      amount: Number(receiptAmount),
    });
    if (!res.ok) {
      setReceiptError(res.message);
      return;
    }
    setReceiptTargetId(null);
  };

  const receiptTargetInvoice = state.customerInvoices.find((c) => c.id === receiptTargetId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Accounts Receivable (Customer Billing)
          </h2>
          <p className="text-sm text-slate-600">
            Customer invoices and receipts are tracked separately from Supplier Payables and drive
            Dashboard Receivables & P&L Revenue.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewCustomer((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{showNewCustomer ? 'Close Customer Form' : 'Add Customer'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewInvoice((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md"
          >
            {showNewInvoice ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showNewInvoice ? 'Close Invoice Form' : 'Create Customer Invoice'}</span>
          </button>
        </div>
      </div>

      {/* AR Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Customer Revenue Billed</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatINR(summary.totalBilled)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Across {state.customerInvoices.length} customer invoices
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Receipts Collected</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
            {formatINR(summary.totalReceived)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.customerReceipts.length} customer receipts posted
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Receivables Outstanding
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-[#0F4C81] tabular-nums">
            {formatINR(summary.totalOutstanding)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Active customers: {state.customers.length}
          </div>
        </div>
      </div>

      {/* Add Customer Form */}
      {showNewCustomer && (
        <form
          onSubmit={handleCreateCustomer}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">New Customer Master Record</h3>
          {custError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
              {custError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <input
              type="text"
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="Customer Name *"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
            <input
              type="text"
              value={custGstin}
              onChange={(e) => setCustGstin(e.target.value)}
              placeholder="GSTIN"
              className="px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
            <input
              type="email"
              value={custEmail}
              onChange={(e) => setCustEmail(e.target.value)}
              placeholder="Billing Email"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
            <input
              type="text"
              value={custCity}
              onChange={(e) => setCustCity(e.target.value)}
              placeholder="City"
              className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCustomer(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md"
            >
              Save Customer
            </button>
          </div>
        </form>
      )}

      {/* Create Customer Invoice Form */}
      {showNewInvoice && (
        <form
          onSubmit={handleCreateArInvoice}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">Issue Customer Invoice (AR)</h3>
          {arError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
              {arError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                AR Invoice Number *
              </label>
              <input
                type="text"
                required
                value={arInvNumber}
                onChange={(e) => setArInvNumber(e.target.value)}
                placeholder="e.g. AR-2004"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer *</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
              >
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Revenue Category *
              </label>
              <input
                type="text"
                value={revenueCategory}
                onChange={(e) => setRevenueCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Date *
              </label>
              <input
                type="date"
                value={invDate}
                onChange={(e) => setInvDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date *</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="50000"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Service Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Financial Analytics Setup & Training"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewInvoice(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] rounded-md"
            >
              Issue Customer Invoice
            </button>
          </div>
        </form>
      )}

      {/* Record Customer Receipt Inline Panel */}
      {receiptTargetInvoice && (
        <form
          onSubmit={handleRecordReceipt}
          className="bg-sky-50/60 border border-sky-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Record Customer Receipt for {receiptTargetInvoice.invoiceNumber} (
              {receiptTargetInvoice.customerName})
            </h3>
            <button
              type="button"
              onClick={() => setReceiptTargetId(null)}
              className="text-xs text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          {receiptError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
              {receiptError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <input
              type="text"
              required
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder="Receipt Reference"
              className="px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md"
            />
            <input
              type="date"
              required
              value={receiptDate}
              onChange={(e) => setReceiptDate(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            />
            <select
              value={receiptMethod}
              onChange={(e) => setReceiptMethod(e.target.value as PaymentMethod)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              value={receiptAmount}
              onChange={(e) => setReceiptAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Post Customer Receipt</span>
            </button>
          </div>
        </form>
      )}

      {/* Customer Invoices Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer invoices by # or customer..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CustomerInvoiceStatus)}
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="Issued">Issued</option>
            <option value="Partially Paid">Partially Paid</option>
            <option value="Paid">Paid</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Invoice Date</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Received</th>
                <th className="py-3 px-4 text-right">Outstanding</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {enrichedInvoices.map(({ ci, received, outstanding }) => (
                <tr key={ci.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {ci.invoiceNumber}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{ci.customerName}</div>
                    <div className="text-[11px] text-slate-500">{ci.description}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                    {formatDateIN(ci.invoiceDate)}
                  </td>
                  <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                    {formatDateIN(ci.dueDate)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {formatINR(ci.amount)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                    {formatINR(received)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatINR(outstanding)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <StatusBadge status={ci.status} />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {outstanding > 0 ? (
                      <button
                        type="button"
                        onClick={() => openReceiptForm(ci.id, outstanding)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0F4C81] hover:bg-sky-50 rounded"
                      >
                        <ReceiptIndianRupee className="w-3.5 h-3.5" />
                        <span>Record Receipt</span>
                      </button>
                    ) : (
                      <span className="text-slate-400">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
