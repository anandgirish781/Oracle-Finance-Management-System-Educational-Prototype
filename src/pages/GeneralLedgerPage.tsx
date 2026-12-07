import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Info,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  computeJournalEntryTotals,
  exportToCsv,
  formatDateIN,
  formatINR,
  round2,
  todayISO,
} from '../utils/financeEngine';

export function GeneralLedgerPage() {
  const { state, createManualJournalEntry } = useFinance();

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [showManualForm, setShowManualForm] = useState(false);

  // Manual journal entry state
  const [txDate, setTxDate] = useState(todayISO());
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([
    { account: 'Expense — Office Supplies', debit: '1000', credit: '0' },
    { account: 'Cash / Bank', debit: '0', credit: '1000' },
  ]);
  const [formError, setFormError] = useState('');

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.journalEntries.filter((je) => {
      if (sourceFilter !== 'ALL' && je.sourceType !== sourceFilter) return false;
      if (!q) return true;
      const matchesHeader =
        je.journalId.toLowerCase().includes(q) ||
        je.reference.toLowerCase().includes(q) ||
        je.description.toLowerCase().includes(q);
      const matchesLine = je.lines.some((l) => l.account.toLowerCase().includes(q));
      return matchesHeader || matchesLine;
    });
  }, [state.journalEntries, search, sourceFilter]);

  const ledgerTotals = useMemo(() => {
    let totalDebits = 0;
    let totalCredits = 0;
    for (const je of filteredEntries) {
      const t = computeJournalEntryTotals(je.lines);
      totalDebits = round2(totalDebits + t.totalDebits);
      totalCredits = round2(totalCredits + t.totalCredits);
    }
    const isBalanced = Math.abs(totalDebits - totalCredits) < 0.005;
    return { totalDebits, totalCredits, isBalanced };
  }, [filteredEntries]);

  const draftTotals = useMemo(() => {
    const mapped = lines.map((l, idx) => ({
      id: `draft-${idx}`,
      account: l.account,
      debit: Number(l.debit) || 0,
      credit: Number(l.credit) || 0,
    }));
    return computeJournalEntryTotals(mapped);
  }, [lines]);

  const handlePostManualJournal = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createManualJournalEntry({
      transactionDate: txDate,
      reference,
      description,
      lines: lines.map((l) => ({
        account: l.account,
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
      })),
    });
    if (!res.ok) {
      setFormError(res.message);
      return;
    }
    setReference('');
    setDescription('');
    setShowManualForm(false);
  };

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [];
    for (const je of filteredEntries) {
      for (const line of je.lines) {
        rows.push([
          je.journalId,
          je.transactionDate,
          je.reference,
          line.account,
          je.description,
          line.debit,
          line.credit,
        ]);
      }
    }
    exportToCsv(
      'general_ledger_journals.csv',
      ['Journal ID', 'Transaction Date', 'Reference', 'Account', 'Description', 'Debit', 'Credit'],
      rows
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            General Ledger (Double-Entry Journals)
          </h2>
          <p className="text-sm text-slate-600">
            Every approved invoice, payment, customer invoice, and receipt posts balanced debit and
            credit lines automatically.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md"
          >
            {showManualForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showManualForm ? 'Close Journal Form' : 'New Manual Journal'}</span>
          </button>
        </div>
      </div>

      {/* Educational Accounting Notice */}
      <div className="bg-sky-50/70 border border-sky-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700">
        <Info className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
        <div>
          <strong>Educational Accounting Note:</strong> Tax rules (Input GST treatment) and accrual
          recognition are simplified for academic demonstration and may differ by organization or
          statutory regime. Example: Approved supplier invoice ₹10,000 + ₹1,800 GST posts{' '}
          <em>Dr Expense ₹10,000</em>, <em>Dr Input GST ₹1,800</em>,{' '}
          <em>Cr Accounts Payable ₹11,800</em>; a ₹5,000 payment posts{' '}
          <em>Dr Accounts Payable ₹5,000</em>, <em>Cr Cash/Bank ₹5,000</em>.
        </div>
      </div>

      {/* Ledger Balance KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Debits (Filtered)</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatINR(ledgerTotals.totalDebits)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Credits (Filtered)</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {formatINR(ledgerTotals.totalCredits)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Trial Balance Status</div>
          <div className="mt-2 flex items-center gap-2">
            {ledgerTotals.isBalanced ? (
              <span className="inline-flex items-center gap-1.5 text-base font-bold text-emerald-700">
                <CheckCircle2 className="w-5 h-5" />
                <span>Balanced (Debits = Credits)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-base font-bold text-rose-700">
                <AlertCircle className="w-5 h-5" />
                <span>Unbalanced</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Manual Journal Form */}
      {showManualForm && (
        <form
          onSubmit={handlePostManualJournal}
          className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Post Manual Journal Entry</h3>
              <p className="text-xs text-slate-500">
                Posting is blocked unless Total Debits equal Total Credits.
              </p>
            </div>
            <div
              className={`text-xs font-semibold flex items-center gap-1.5 ${
                draftTotals.isBalanced ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {draftTotals.isBalanced ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              <span>
                {draftTotals.isBalanced
                  ? `Balanced (${formatINR(draftTotals.totalDebits)})`
                  : `Unbalanced: Dr ${formatINR(draftTotals.totalDebits)} vs Cr ${formatINR(
                      draftTotals.totalCredits
                    )}`}
              </span>
            </div>
          </div>

          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Transaction Date *
              </label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reference *</label>
              <input
                type="text"
                required
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. ADJ-2026-01"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description *
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Journal narration"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">Journal Lines</div>
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={line.account}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, account: e.target.value } : l))
                    )
                  }
                  placeholder="Account Name"
                  className="col-span-6 px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.debit}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, debit: e.target.value } : l))
                    )
                  }
                  placeholder="Debit"
                  className="col-span-2 px-3 py-2 text-xs font-mono text-right border border-slate-300 rounded-md"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.credit}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, credit: e.target.value } : l))
                    )
                  }
                  placeholder="Credit"
                  className="col-span-2 px-3 py-2 text-xs font-mono text-right border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  disabled={lines.length <= 2}
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-2 px-2 py-2 text-xs text-slate-600 hover:text-rose-700 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setLines((prev) => [...prev, { account: '', debit: '0', credit: '0' }])
              }
              className="text-xs font-semibold text-[#0F4C81] hover:underline"
            >
              + Add Journal Line
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md"
            >
              Validate & Post Journal
            </button>
          </div>
        </form>
      )}

      {/* Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Journal ID, reference, account, or description..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
          >
            <option value="ALL">All Journal Sources</option>
            <option value="AP_INVOICE">AP Invoices Approved</option>
            <option value="AP_PAYMENT">AP Payments</option>
            <option value="AR_INVOICE">AR Invoices Issued</option>
            <option value="AR_RECEIPT">AR Customer Receipts</option>
            <option value="MANUAL">Manual Journals</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Journal ID</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Debit (₹)</th>
                <th className="py-3 px-4 text-right">Credit (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredEntries.map((je) =>
                je.lines.map((line, idx) => (
                  <tr
                    key={line.id}
                    className={`hover:bg-slate-50/70 ${
                      idx === 0 ? 'border-t border-slate-200' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {idx === 0 ? je.journalId : ''}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {idx === 0 ? formatDateIN(je.transactionDate) : ''}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#0F4C81] whitespace-nowrap">
                      {idx === 0 ? je.reference : ''}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{line.account}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {idx === 0 ? je.description : ''}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {line.debit > 0 ? formatINR(line.debit) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {line.credit > 0 ? formatINR(line.credit) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-300 text-xs font-bold text-slate-900">
                <td colSpan={5} className="py-3 px-4">
                  General Ledger Totals ({filteredEntries.length} journals) —{' '}
                  <span className={ledgerTotals.isBalanced ? 'text-emerald-700' : 'text-rose-700'}>
                    {ledgerTotals.isBalanced ? 'BALANCED' : 'UNBALANCED'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {formatINR(ledgerTotals.totalDebits)}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {formatINR(ledgerTotals.totalCredits)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
