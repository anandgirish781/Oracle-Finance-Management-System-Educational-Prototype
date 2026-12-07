import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AuditEventType } from '../types/finance';
import { exportToCsv, formatINR } from '../utils/financeEngine';

export function TransactionHistoryPage() {
  const { state } = useFinance();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AuditEventType>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditEvents.filter((evt) => {
      if (typeFilter !== 'ALL' && evt.eventType !== typeFilter) return false;
      if (!q) return true;
      return (
        evt.reference.toLowerCase().includes(q) ||
        evt.summary.toLowerCase().includes(q) ||
        evt.actor.toLowerCase().includes(q)
      );
    });
  }, [state.auditEvents, search, typeFilter]);

  const handleExport = () => {
    exportToCsv(
      'transaction_audit_history.csv',
      ['Timestamp', 'Event Type', 'Reference', 'Actor', 'Summary', 'Amount (INR)'],
      filtered.map((e) => [
        e.timestamp,
        e.eventType,
        e.reference,
        e.actor,
        e.summary,
        e.amount ?? '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Transaction & Audit History</h2>
          <p className="text-sm text-slate-600">
            Chronological log of supplier invoices, approvals, rejections, payments, AR receipts,
            and system events.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Audit CSV</span>
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, actor, or activity summary..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C81]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | AuditEventType)}
            className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
          >
            <option value="ALL">All Event Types</option>
            <option value="INVOICE_CREATED">Invoice Created</option>
            <option value="INVOICE_SUBMITTED">Invoice Submitted</option>
            <option value="INVOICE_APPROVED">Invoice Approved</option>
            <option value="INVOICE_REJECTED">Invoice Rejected</option>
            <option value="PAYMENT_RECORDED">Payment Recorded</option>
            <option value="AR_INVOICE_CREATED">AR Invoice Issued</option>
            <option value="AR_RECEIPT_RECORDED">AR Receipt Recorded</option>
            <option value="JOURNAL_POSTED">Manual Journal Posted</option>
            <option value="SUPPLIER_ADDED">Supplier Added</option>
            <option value="SYSTEM_RESET">System Reset</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Event Type</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Summary</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((evt) => (
                <tr key={evt.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                    {new Date(evt.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                    {evt.eventType}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {evt.reference}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{evt.summary}</td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{evt.actor}</td>
                  <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {evt.amount !== undefined ? formatINR(evt.amount) : '—'}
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
