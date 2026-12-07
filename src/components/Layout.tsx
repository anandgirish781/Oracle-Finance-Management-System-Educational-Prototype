import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  Plus,
  ReceiptIndianRupee,
  Search,
  Settings,
  X,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { PageId } from '../types/finance';
import { computeDashboardMetrics, formatINR } from '../utils/financeEngine';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'accounts-payable', label: 'Accounts Payable', icon: FileText },
  { id: 'suppliers', label: 'Supplier Management', icon: Building2 },
  { id: 'invoice-detail', label: 'Invoice Details & Approval', icon: FileCheck2 },
  { id: 'payments', label: 'Payment Management', icon: CreditCard },
  { id: 'accounts-receivable', label: 'Accounts Receivable', icon: ReceiptIndianRupee },
  { id: 'general-ledger', label: 'General Ledger', icon: BookOpen },
  { id: 'reports', label: 'Financial Reports', icon: BarChart3 },
  { id: 'transactions', label: 'Transaction History', icon: History },
  { id: 'settings', label: 'Settings & About', icon: Settings },
];

const PAGE_TITLES: Record<PageId, { title: string; breadcrumb: string }> = {
  dashboard: { title: 'Financial Operations Dashboard', breadcrumb: 'Overview' },
  'accounts-payable': { title: 'Accounts Payable', breadcrumb: 'Payables · Supplier Invoices' },
  suppliers: { title: 'Supplier Management', breadcrumb: 'Payables · Vendor Directory' },
  'invoice-detail': {
    title: 'Invoice Details & Approval',
    breadcrumb: 'Payables · Approval Workflow',
  },
  payments: { title: 'Payment Management', breadcrumb: 'Payables · Disbursements' },
  'accounts-receivable': {
    title: 'Accounts Receivable',
    breadcrumb: 'Receivables · Customer Billing',
  },
  'general-ledger': {
    title: 'General Ledger',
    breadcrumb: 'Accounting · Double-Entry Journals',
  },
  reports: { title: 'Financial Reports', breadcrumb: 'Reporting · AP Aging & P&L' },
  transactions: { title: 'Transaction History', breadcrumb: 'Audit · Activity Log' },
  settings: {
    title: 'Settings, QA Tests & Academic Docs',
    breadcrumb: 'Administration · Prototype Guide',
  },
};

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    state,
    currentPage,
    setCurrentPage,
    navigateToInvoice,
    navigateToSettings,
    setOpenCreateInvoiceOnAp,
    globalSearchQuery,
    setGlobalSearchQuery,
    toasts,
    dismissToast,
  } = useFinance();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);

  const notifications = useMemo(() => {
    const items: {
      id: string;
      title: string;
      detail: string;
      invoiceId: string;
      kind: 'pending' | 'overdue';
    }[] = [];

    for (const inv of state.invoices) {
      if (inv.status === 'Pending Approval') {
        items.push({
          id: `notif-pend-${inv.id}`,
          title: `Approval Required: ${inv.invoiceNumber}`,
          detail: `${inv.supplierName} · ${formatINR(inv.invoiceTotal)}`,
          invoiceId: inv.id,
          kind: 'pending',
        });
      }
    }

    for (const row of metrics.aging.rows) {
      if (row.daysOverdue > 0) {
        items.push({
          id: `notif-over-${row.invoice.id}`,
          title: `Overdue (${row.daysOverdue}d): ${row.invoice.invoiceNumber}`,
          detail: `${row.invoice.supplierName} · Balance ${formatINR(row.outstandingBalance)}`,
          invoiceId: row.invoice.id,
          kind: 'overdue',
        });
      }
    }
    return items;
  }, [state.invoices, metrics.aging.rows]);

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage('accounts-payable');
  };

  const handleNewInvoiceClick = () => {
    setOpenCreateInvoiceOnAp(true);
    setCurrentPage('accounts-payable');
  };

  const pageMeta = PAGE_TITLES[currentPage];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-5 border-b border-slate-200">
        <div className="text-[15px] font-bold tracking-tight text-slate-900 leading-snug">
          ABC Technologies Pvt. Ltd.
        </div>
        <div className="mt-1 text-xs text-slate-500 leading-snug">
          Finance ERP · Educational Prototype
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCurrentPage(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-md transition-colors text-left ${
                active
                  ? 'bg-sky-50 text-[#0F4C81] font-semibold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F4C81]' : 'text-slate-500'}`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-2.5">
        <div className="text-xs font-semibold text-slate-800">
          Educational Prototype — Demo Data
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Independent academic prototype inspired by enterprise ERP financials. Not affiliated with
          Oracle Corporation. Currency: INR (₹).
        </p>
        <div className="flex items-center gap-3 pt-1 text-xs">
          <button
            type="button"
            onClick={() => {
              navigateToSettings('qa-tests');
              setMobileMenuOpen(false);
            }}
            className="text-[#0F4C81] hover:underline font-medium"
          >
            QA Tests
          </button>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              navigateToSettings('screenshots');
              setMobileMenuOpen(false);
            }}
            className="text-[#0F4C81] hover:underline font-medium"
          >
            Assignment Docs
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-xl">
            <div className="absolute top-3 right-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-800 rounded-md"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 truncate">
                {pageMeta.breadcrumb} · Educational Prototype — Demo Data
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {pageMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <form onSubmit={handleGlobalSearchSubmit} className="hidden md:block relative w-56">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                placeholder="Search invoice # or supplier..."
                aria-label="Search invoices or suppliers"
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F4C81] focus:bg-white transition-colors"
              />
            </form>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                aria-label={`Notifications (${notifications.length} active alerts)`}
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-rose-600 text-white text-[10px] font-semibold rounded-sm flex items-center justify-center tabular-nums">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-40">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      Action Alerts ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500">
                        No pending approvals or overdue invoices right now.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            navigateToInvoice(n.invoiceId);
                            setNotifOpen(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors"
                        >
                          <div
                            className={`text-xs font-semibold ${
                              n.kind === 'overdue' ? 'text-rose-700' : 'text-amber-700'
                            }`}
                          >
                            {n.title}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">{n.detail}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors text-left"
              >
                <div className="w-7 h-7 rounded-md bg-[#0F4C81] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  AM
                </div>
                <div className="hidden xl:block leading-tight">
                  <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                    Aarav Mehta
                  </div>
                  <div className="text-[11px] text-slate-500 whitespace-nowrap">
                    Finance Manager
                  </div>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-lg shadow-lg p-3 z-40">
                  <div className="text-xs font-semibold text-slate-900">Aarav Mehta</div>
                  <div className="text-xs text-slate-500">
                    Finance Manager · {state.companyName}
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    Educational Prototype · Browser Local Storage Mode ({state.fiscalYear})
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigateToSettings('general');
                        setProfileOpen(false);
                      }}
                      className="text-xs font-medium text-[#0F4C81] hover:underline"
                    >
                      Settings & Reset Data
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Primary Action */}
            <button
              type="button"
              onClick={handleNewInvoiceClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F4C81] hover:bg-[#0c3c66] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Invoice</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 no-print">
          <div>
            Oracle Finance Management System — Educational Prototype · {state.companyName} ·{' '}
            {state.fiscalYear}
          </div>
          <div>
            Educational Prototype — Demo Data · Browser storage only (not a multi-user production
            database)
          </div>
        </footer>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-md p-3.5 flex items-start gap-3"
            >
              {toast.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              {toast.type === 'error' && (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              {toast.type === 'info' && (
                <Info className="w-4 h-4 text-[#0F4C81] shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-slate-900">{toast.title}</div>
                {toast.detail && (
                  <div className="text-xs text-slate-600 mt-0.5">{toast.detail}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
