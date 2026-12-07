/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Layout } from './components/Layout';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { AccountsPayablePage } from './pages/AccountsPayablePage';
import { AccountsReceivablePage } from './pages/AccountsReceivablePage';
import { DashboardPage } from './pages/DashboardPage';
import { FinancialReportsPage } from './pages/FinancialReportsPage';
import { GeneralLedgerPage } from './pages/GeneralLedgerPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { PaymentManagementPage } from './pages/PaymentManagementPage';
import { SettingsAboutPage } from './pages/SettingsAboutPage';
import { SupplierManagementPage } from './pages/SupplierManagementPage';
import { TransactionHistoryPage } from './pages/TransactionHistoryPage';

function ActivePageRouter() {
  const { currentPage } = useFinance();

  switch (currentPage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'accounts-payable':
      return <AccountsPayablePage />;
    case 'suppliers':
      return <SupplierManagementPage />;
    case 'invoice-detail':
      return <InvoiceDetailPage />;
    case 'payments':
      return <PaymentManagementPage />;
    case 'accounts-receivable':
      return <AccountsReceivablePage />;
    case 'general-ledger':
      return <GeneralLedgerPage />;
    case 'reports':
      return <FinancialReportsPage />;
    case 'transactions':
      return <TransactionHistoryPage />;
    case 'settings':
      return <SettingsAboutPage />;
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  return (
    <FinanceProvider>
      <Layout>
        <ActivePageRouter />
      </Layout>
    </FinanceProvider>
  );
}
