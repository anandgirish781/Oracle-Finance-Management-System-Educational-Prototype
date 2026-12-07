import React, { useMemo, useState } from 'react';
import { Building2, Edit3, Plus, Search, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { ExpenseCategory, Supplier } from '../types/finance';
import {
  EXPENSE_CATEGORIES,
  formatINR,
  getInvoiceOutstandingBalance,
  getInvoicePaidAmount,
  isPostedApStatus,
  round2,
} from '../utils/financeEngine';

export function SupplierManagementPage() {
  const { state, createSupplier, updateSupplier, setGlobalSearchQuery, setCurrentPage } =
    useFinance();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [gstin, setGstin] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Office Supplies');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [paymentTermsDays, setPaymentTermsDays] = useState('15');
  const [formError, setFormError] = useState('');

  const supplierMetrics = useMemo(() => {
    const map = new Map<
      string,
      { invoiceCount: number; totalBilled: number; totalPaid: number; outstanding: number }
    >();

    for (const s of state.suppliers) {
      map.set(s.id, { invoiceCount: 0, totalBilled: 0, totalPaid: 0, outstanding: 0 });
    }

    for (const inv of state.invoices) {
      const m = map.get(inv.supplierId);
      if (!m) continue;
      m.invoiceCount += 1;
      if (isPostedApStatus(inv.status)) {
        m.totalBilled = round2(m.totalBilled + inv.invoiceTotal);
        m.totalPaid = round2(m.totalPaid + getInvoicePaidAmount(inv.id, state.payments));
        m.outstanding = round2(
          m.outstanding + getInvoiceOutstandingBalance(inv, state.payments)
        );
      }
    }
    return map;
  }, [state.suppliers, state.invoices, state.payments]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.gstin.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
    );
  }, [state.suppliers, search]);

  const openNewForm = () => {
    setEditingId(null);
    setName('');
    setGstin('');
    setCategory('Office Supplies');
    setEmail('');
    setPhone('');
    setCity('');
    setPaymentTermsDays('15');
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (s: Supplier) => {
    setEditingId(s.id);
    setName(s.name);
    setGstin(s.gstin);
    setCategory(s.category);
    setEmail(s.email);
    setPhone(s.phone);
    setCity(s.city);
    setPaymentTermsDays(String(s.paymentTermsDays));
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const terms = Number(paymentTermsDays);
    if (!Number.isFinite(terms) || terms < 0) {
      setFormError('Payment terms must be 0 or more days.');
      return;
    }

    const payload = {
      name,
      gstin,
      category,
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim() || 'Bengaluru',
      paymentTermsDays: terms,
    };

    const res = editingId ? updateSupplier(editingId, payload) : createSupplier(payload);
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Supplier Directory</h2>
          <p className="text-sm text-slate-600">
            Manage vendor master records, GSTIN details, payment terms, and live payables balances.
          </p>
        </div>
        <button
          type="button"
          onClick={formOpen ? () => setFormOpen(false) : openNewForm}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors self-start sm:self-auto"
        >
          {formOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{formOpen ? 'Cancel' : 'Add Supplier'}</span>
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            {editingId ? 'Edit Supplier Master Record' : 'New Supplier Master Record'}
          </h3>
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supplier Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Bharat Tech Distributors"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="29AABCU9603R1ZM"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Default Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F4C81]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="billing@supplier.example"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 80 4000 1200"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Terms (Days)
                </label>
                <input
                  type="number"
                  min="0"
                  value={paymentTermsDays}
                  onChange={(e) => setPaymentTermsDays(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md"
            >
              {editingId ? 'Save Changes' : 'Save Supplier'}
            </button>
          </div>
        </form>
      )}

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search suppliers by name, GSTIN, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>
          <div className="text-xs text-slate-500">
            Showing {filteredSuppliers.length} of {state.suppliers.length} suppliers
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Supplier Name</th>
                <th className="py-3 px-4">GSTIN</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">City · Terms</th>
                <th className="py-3 px-4 text-right">Invoices</th>
                <th className="py-3 px-4 text-right">Approved Billed</th>
                <th className="py-3 px-4 text-right">Outstanding</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredSuppliers.map((s) => {
                const m = supplierMetrics.get(s.id) || {
                  invoiceCount: 0,
                  totalBilled: 0,
                  totalPaid: 0,
                  outstanding: 0,
                };
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{s.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{s.email || '—'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {s.gstin || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{s.category}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {s.city} · Net {s.paymentTermsDays}d
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => {
                          setGlobalSearchQuery(s.name);
                          setCurrentPage('accounts-payable');
                        }}
                        className="text-[#0F4C81] font-semibold hover:underline"
                      >
                        {m.invoiceCount}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                      {formatINR(m.totalBilled)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatINR(m.outstanding)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditForm(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
