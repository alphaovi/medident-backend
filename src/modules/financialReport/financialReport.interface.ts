export type IProfitLossQuery = {
  fromDate?: string;
  toDate?: string;
};

export type IProfitLossReport = {
  period: {
    fromDate: string | null;
    toDate: string | null;
  };
  revenue: {
    grossSalesRevenue: number;
    totalOrdersCount: number;
    salesReturnsAmount: number;
    totalReturnsCount: number;
    netSalesRevenue: number;
    grossCostOfGoodsSold: number;
    returnedCostOfGoodsSold: number;
    netCostOfGoodsSold: number;
    grossProfit: number;
    grossProfitMarginPct: number;
    assetSellGain: number;
    totalIncome: number;
  };
  expenses: {
    approvedOperatingExpenses: number;
    expenseBreakdownByGroup: Array<{
      groupName: string;
      totalAmount: number;
    }>;
    inventoryLossAndSamples: number;
    assetDepreciationExpense: number;
    assetSellLoss: number;
    totalExpenses: number;
  };
  netResult: {
    netProfitOrLoss: number;
    status: "PROFIT" | "LOSS" | "BREAK_EVEN";
    netProfitMarginPct: number;
  };
  purchaseSummary: {
    totalReceivedPurchases: number;
    totalOnTransitPurchases: number;
    totalOrderedPurchases: number;
  };
  balanceSheetOverview: {
    assets: {
      cashAndBankBalance: number;
      closingInventoryValue: number;
      fixedAssetsBookValue: number;
      netAccountsReceivable: number;
      totalAssets: number;
    };
    liabilities: {
      assetLiabilitiesDue: number;
      expenseLiabilitiesDue: number;
      otherLiabilitiesDue: number;
      totalLiabilities: number;
    };
    equity: {
      shareholdersCapital: number;
      retainedEarnings: number;
      totalEquity: number;
    };
  };
};