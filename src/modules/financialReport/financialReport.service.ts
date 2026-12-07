import mongoose from "mongoose";
import { SalesOrderModel } from "../salesOrder/salesOrder.model.js";
import { SellReturnModel } from "../sellReturn/sellReturn.model.js";
import { InventoryModel } from "../inventory/inventory.model.js";
import { PurchaseOrderModel } from "../purchaseOrder/purchaseOrder.model.js";
import { ExpenseModel } from "../expense/expense.model.js";
import { Assets } from "../assets/assets.model.js";
import { AssetsSell } from "../assetsSell/assetsSell.model.js";
import { AssetLiability } from "../assetLiability/assetLiability.model.js";
import { ExpenseLiability } from "../expenseLiability/expenseLiability.model.js";
import { ShareholderEquity } from "../equity/equity.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import {
  IProfitLossQuery,
  IProfitLossReport,
} from "./financialReport.interface.js";

const round2 = (num: number): number => Number(Number(num || 0).toFixed(2));

const buildDateRangeFilter = (
  field: string,
  fromDate?: string,
  toDate?: string
): Record<string, any> => {
  if (!fromDate && !toDate) return {};
  const range: Record<string, Date> = {};
  if (fromDate) {
    const start = new Date(fromDate);
    start.setHours(0, 0, 0, 0);
    range.$gte = start;
  }
  if (toDate) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
};

/**
 * নির্দিষ্ট সময়ের মধ্যে কত পিরিয়ড (মাস বা বছর) অতিক্রান্ত হয়েছে তা হিসাব করার Read-Only হেল্পার
 */
const countPeriodsInRange = (
  purchaseDate: Date,
  period: "monthly" | "yearly",
  rangeStart?: Date,
  rangeEnd?: Date
): number => {
  const start = new Date(purchaseDate);
  const end = rangeEnd ? new Date(rangeEnd) : new Date();
  const effectiveStart =
    rangeStart && rangeStart > start ? new Date(rangeStart) : start;

  if (Number.isNaN(start.getTime()) || end <= effectiveStart) return 0;

  if (period === "monthly") {
    const yearsDiff = end.getFullYear() - effectiveStart.getFullYear();
    const monthsDiff = end.getMonth() - effectiveStart.getMonth();
    let months = yearsDiff * 12 + monthsDiff;
    if (end.getDate() < effectiveStart.getDate()) months -= 1;
    return Math.max(0, months);
  }

  let years = end.getFullYear() - effectiveStart.getFullYear();
  const anniversaryPassed =
    end.getMonth() > effectiveStart.getMonth() ||
    (end.getMonth() === effectiveStart.getMonth() &&
      end.getDate() >= effectiveStart.getDate());
  if (!anniversaryPassed) years -= 1;
  return Math.max(0, years);
};

/**
 * Core Read-Only Profit & Loss Calculator
 */
const calculateProfitLossMetrics = async (
  fromDate?: string,
  toDate?: string
) => {
  const rangeStart = fromDate ? new Date(`${fromDate}T00:00:00`) : undefined;
  const rangeEnd = toDate ? new Date(`${toDate}T23:59:59.999`) : undefined;

  // ১. Inventory থেকে প্রতিটি পণ্যের গড় ক্রয়মূল্য (Landed Cost: avgBuyingPrice) ম্যাপ করে নেওয়া
  const inventories = await InventoryModel.find({})
    .populate("product", "purchasePrice")
    .lean();

  const avgCostMap = new Map<string, number>();
  let inventoryLossAndSamples = 0;

  for (const inv of inventories) {
    const prodObj = inv.product as any;
    const prodId = String(prodObj?._id || inv.product || "");
    const fallbackPrice = Number(prodObj?.purchasePrice || 0);
    const effectiveUnitCost =
      Number(inv.avgBuyingPrice || 0) > 0
        ? Number(inv.avgBuyingPrice)
        : fallbackPrice;

    if (prodId) {
      avgCostMap.set(prodId, effectiveUnitCost);
    }

    // Damaged, Lost ও Free Sample পণ্যের ক্রয়মূল্য (অপারেটিং লস/খরচ হিসেবে)
    const nonSellableQty =
      Number(inv.damaged || 0) +
      Number(inv.lost || 0) +
      Number(inv.freeSample || 0);
    inventoryLossAndSamples += nonSellableQty * effectiveUnitCost;
  }
  inventoryLossAndSamples = round2(inventoryLossAndSamples);

  // ২. Gross Sales Revenue & Gross COGS (Cancelled অর্ডার বাদে)
  const orderFilter: Record<string, any> = {
    status: { $ne: "cancelled" },
    ...buildDateRangeFilter("orderDate", fromDate, toDate),
  };

  const orders = await SalesOrderModel.find(orderFilter)
    .populate("products.product", "purchasePrice name")
    .lean();

  let grossSalesRevenue = 0;
  let grossCostOfGoodsSold = 0;

  for (const order of orders) {
    grossSalesRevenue += Number(order.grandTotal || 0);

    for (const item of order.products || []) {
      const qty = Number(item.quantity || 0);
      const prodObj = item.product as any;
      const prodId = String(prodObj?._id || item.product || "");
      const unitCost =
        avgCostMap.get(prodId) ?? Number(prodObj?.purchasePrice || 0);

      grossCostOfGoodsSold += qty * unitCost;
    }
  }

  grossSalesRevenue = round2(grossSalesRevenue);
  grossCostOfGoodsSold = round2(grossCostOfGoodsSold);

  // ৩. Sales Returns & Returned COGS (Completed সেল রিটার্ন)
  const returnFilter: Record<string, any> = {
    status: "completed",
    ...buildDateRangeFilter("returnDate", fromDate, toDate),
  };

  const sellReturns = await SellReturnModel.find(returnFilter)
    .populate("products.product", "purchasePrice name")
    .lean();

  let salesReturnsAmount = 0;
  let returnedCostOfGoodsSold = 0;

  for (const ret of sellReturns) {
    salesReturnsAmount += Number(ret.grandTotal || 0);

    for (const item of ret.products || []) {
      const qty = Number(item.quantity || 0);
      const prodObj = item.product as any;
      const prodId = String(prodObj?._id || item.product || "");
      const unitCost =
        avgCostMap.get(prodId) ?? Number(prodObj?.purchasePrice || 0);

      returnedCostOfGoodsSold += qty * unitCost;
    }
  }

  salesReturnsAmount = round2(salesReturnsAmount);
  returnedCostOfGoodsSold = round2(returnedCostOfGoodsSold);

  // ৪. Net Sales & Gross Profit
  const netSalesRevenue = round2(
    Math.max(0, grossSalesRevenue - salesReturnsAmount)
  );
  const netCostOfGoodsSold = round2(
    Math.max(0, grossCostOfGoodsSold - returnedCostOfGoodsSold)
  );
  const grossProfit = round2(netSalesRevenue - netCostOfGoodsSold);

  // ৫. Approved Operating Expenses
  const expenseFilter: Record<string, any> = {
    status: "approve",
    ...buildDateRangeFilter("date", fromDate, toDate),
  };

  const approvedExpenses = await ExpenseModel.find(expenseFilter)
    .populate("expenseGroup", "expenseGroupName")
    .lean();

  let approvedOperatingExpenses = 0;
  const groupMap = new Map<string, number>();

  for (const exp of approvedExpenses) {
    const amt = Number(exp.amount || 0);
    approvedOperatingExpenses += amt;

    const gName =
      (exp.expenseGroup as any)?.expenseGroupName || "Uncategorized Expense";
    groupMap.set(gName, round2((groupMap.get(gName) || 0) + amt));
  }

  approvedOperatingExpenses = round2(approvedOperatingExpenses);
  const expenseBreakdownByGroup = Array.from(groupMap.entries())
    .map(([groupName, totalAmount]) => ({ groupName, totalAmount }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  // ৬. Asset Sell Gain / Loss
  const assetSellFilter = buildDateRangeFilter("sellDate", fromDate, toDate);
  const assetSells = await AssetsSell.find(assetSellFilter).lean();

  let assetSellGain = 0;
  let assetSellLoss = 0;

  for (const sell of assetSells) {
    const pl = Number(sell.grandProfitOrLoss || 0);
    if (pl > 0) assetSellGain += pl;
    else if (pl < 0) assetSellLoss += Math.abs(pl);
  }

  assetSellGain = round2(assetSellGain);
  assetSellLoss = round2(assetSellLoss);

  // ৭. Asset Depreciation Expense (Read-Only Calculation)
  const allAssets = await Assets.find({}).lean();
  let assetDepreciationExpense = 0;

  for (const record of allAssets) {
    for (const item of record.assets || []) {
      const totalCost = round2(
        Number(item.quantity || 1) * Number(item.unitPrice || 0)
      );
      const depVal = Number(item.depreciationValue || 0);
      const perPeriod =
        item.depreciationMode === "amount"
          ? depVal
          : round2((totalCost * depVal) / 100);

      const periods = countPeriodsInRange(
        new Date(item.purchaseDate),
        item.depreciationPeriod === "monthly" ? "monthly" : "yearly",
        rangeStart,
        rangeEnd
      );

      const depAmt = Math.min(totalCost, round2(perPeriod * periods));
      assetDepreciationExpense += depAmt;
    }
  }
  assetDepreciationExpense = round2(assetDepreciationExpense);

  // ৮. Net Profit / Loss Summary
  const totalIncome = round2(grossProfit + assetSellGain);
  const totalExpenses = round2(
    approvedOperatingExpenses +
      inventoryLossAndSamples +
      assetDepreciationExpense +
      assetSellLoss
  );
  const netProfitOrLoss = round2(totalIncome - totalExpenses);

  return {
    grossSalesRevenue,
    totalOrdersCount: orders.length,
    salesReturnsAmount,
    totalReturnsCount: sellReturns.length,
    netSalesRevenue,
    grossCostOfGoodsSold,
    returnedCostOfGoodsSold,
    netCostOfGoodsSold,
    grossProfit,
    assetSellGain,
    totalIncome,
    approvedOperatingExpenses,
    expenseBreakdownByGroup,
    inventoryLossAndSamples,
    assetDepreciationExpense,
    assetSellLoss,
    totalExpenses,
    netProfitOrLoss,
  };
};

/**
 * Full Read-Only Profit & Loss + Balance Sheet Report
 */
const getProfitAndLossReportFromDB = async (
  query: IProfitLossQuery = {}
): Promise<IProfitLossReport> => {
  const { fromDate, toDate } = query;

  // ১. নির্বাচিত সময়ের P&L হিসাব
  const periodMetrics = await calculateProfitLossMetrics(fromDate, toDate);

  // ২. Balance Sheet-এর জন্য All-Time Retained Earnings (সঞ্চিত লাভ/ক্ষতি)
  const allTimeMetrics =
    fromDate || toDate
      ? await calculateProfitLossMetrics(undefined, undefined)
      : periodMetrics;

  // ৩. Purchase Order Summary (তথ্যমূলক সারসংক্ষেপ - মাল কিনলে স্টক হয়, বিক্রি হলে COGS হয়)
  const purchaseFilter = buildDateRangeFilter("purchaseDate", fromDate, toDate);
  const purchaseOrders = await PurchaseOrderModel.find(purchaseFilter)
    .select("status grandTotal")
    .lean();

  let totalReceivedPurchases = 0;
  let totalOnTransitPurchases = 0;
  let totalOrderedPurchases = 0;

  for (const po of purchaseOrders) {
    const gt = Number(po.grandTotal || 0);
    if (po.status === "Received") totalReceivedPurchases += gt;
    else if (po.status === "On Transit") totalOnTransitPurchases += gt;
    else totalOrderedPurchases += gt;
  }

  // ৪. Balance Sheet: Assets (Cash/Bank + Closing Stock + Fixed Assets Book Value + Net Customer Dues)
  const [banks, inventories, assetsList, unpaidOrders, completedReturns] =
    await Promise.all([
      BanksDetailModel.find({}).select("currentBalance").lean(),
      InventoryModel.find({})
        .populate("product", "purchasePrice")
        .select("currentStock avgBuyingPrice product")
        .lean(),
      Assets.find({}).select("assets").lean(),
      SalesOrderModel.find({
        status: { $ne: "cancelled" },
        dueAmount: { $gt: 0 },
      })
        .select("dueAmount")
        .lean(),
      SellReturnModel.find({ status: "completed" })
        .select("grandTotal paidAmount")
        .lean(),
    ]);

  const cashAndBankBalance = round2(
    banks.reduce((sum, b) => sum + Number(b.currentBalance || 0), 0)
  );

  // হাতে থাকা অবিক্রীত পণ্যের বর্তমান স্টক মূল্য (Current Asset)
  const closingInventoryValue = round2(
    inventories.reduce((sum, inv: any) => {
      const stock = Math.max(0, Number(inv.currentStock || 0));
      const unitCost =
        Number(inv.avgBuyingPrice || 0) > 0
          ? Number(inv.avgBuyingPrice)
          : Number(inv.product?.purchasePrice || 0);
      return sum + stock * unitCost;
    }, 0)
  );

  let fixedAssetsBookValue = 0;
  for (const record of assetsList) {
    for (const item of record.assets || []) {
      const totalCost = round2(
        Number(item.quantity || 1) * Number(item.unitPrice || 0)
      );
      const depVal = Number(item.depreciationValue || 0);
      const perPeriod =
        item.depreciationMode === "amount"
          ? depVal
          : round2((totalCost * depVal) / 100);
      const elapsed = countPeriodsInRange(
        new Date(item.purchaseDate),
        item.depreciationPeriod === "monthly" ? "monthly" : "yearly"
      );
      const depreciated = Math.min(totalCost, round2(perPeriod * elapsed));
      fixedAssetsBookValue += Math.max(0, round2(totalCost - depreciated));
    }
  }
  fixedAssetsBookValue = round2(fixedAssetsBookValue);

  const grossReceivable = round2(
    unpaidOrders.reduce((sum, o) => sum + Number(o.dueAmount || 0), 0)
  );
  // কাস্টমার রিটার্নের যে অংশ ক্যাশ রিফান্ড করা হয়নি (কাস্টমার ক্রেডিট), তা বকেয়া থেকে সমন্বয়
  const unrefundedReturnCredit = round2(
    completedReturns.reduce(
      (sum, r) =>
        sum +
        Math.max(0, Number(r.grandTotal || 0) - Number(r.paidAmount || 0)),
      0
    )
  );
  const netAccountsReceivable = round2(
    Math.max(0, grossReceivable - unrefundedReturnCredit)
  );

  const totalAssets = round2(
    cashAndBankBalance +
      closingInventoryValue +
      fixedAssetsBookValue +
      netAccountsReceivable
  );

  // ৫. Balance Sheet: Liabilities (Asset Due + Expense Due + General Liabilities Due)
  const [assetLiabilities, expenseLiabilities] = await Promise.all([
    AssetLiability.find({ dueAmount: { $gt: 0 } })
      .select("dueAmount")
      .lean(),
    ExpenseLiability.find({ dueAmount: { $gt: 0 } })
      .select("dueAmount")
      .lean(),
  ]);

  const assetLiabilitiesDue = round2(
    assetLiabilities.reduce((sum, l) => sum + Number(l.dueAmount || 0), 0)
  );
  const expenseLiabilitiesDue = round2(
    expenseLiabilities.reduce((sum, l) => sum + Number(l.dueAmount || 0), 0)
  );

  let otherLiabilitiesDue = 0;
  if (mongoose.models.AddLiability) {
    const otherLiabs = await mongoose.models.AddLiability.find({
      dueAmount: { $gt: 0 },
    })
      .select("dueAmount")
      .lean();
    otherLiabilitiesDue = round2(
      otherLiabs.reduce((sum: number, l: any) => sum + Number(l.dueAmount || 0), 0)
    );
  }

  const totalLiabilities = round2(
    assetLiabilitiesDue + expenseLiabilitiesDue + otherLiabilitiesDue
  );

  // ৬. Balance Sheet: Equity (Shareholders Capital + Retained Earnings)
  const shareholders = await ShareholderEquity.find({})
    .select("equityAmount")
    .lean();
  const shareholdersCapital = round2(
    shareholders.reduce((sum, s) => sum + Number(s.equityAmount || 0), 0)
  );
  const retainedEarnings = allTimeMetrics.netProfitOrLoss;
  const totalEquity = round2(shareholdersCapital + retainedEarnings);

  const grossProfitMarginPct =
    periodMetrics.netSalesRevenue > 0
      ? round2(
          (periodMetrics.grossProfit / periodMetrics.netSalesRevenue) * 100
        )
      : 0;

  const netProfitMarginPct =
    periodMetrics.netSalesRevenue > 0
      ? round2(
          (periodMetrics.netProfitOrLoss / periodMetrics.netSalesRevenue) * 100
        )
      : 0;

  const status =
    periodMetrics.netProfitOrLoss > 0
      ? "PROFIT"
      : periodMetrics.netProfitOrLoss < 0
      ? "LOSS"
      : "BREAK_EVEN";

  return {
    period: {
      fromDate: fromDate || null,
      toDate: toDate || null,
    },
    revenue: {
      grossSalesRevenue: periodMetrics.grossSalesRevenue,
      totalOrdersCount: periodMetrics.totalOrdersCount,
      salesReturnsAmount: periodMetrics.salesReturnsAmount,
      totalReturnsCount: periodMetrics.totalReturnsCount,
      netSalesRevenue: periodMetrics.netSalesRevenue,
      grossCostOfGoodsSold: periodMetrics.grossCostOfGoodsSold,
      returnedCostOfGoodsSold: periodMetrics.returnedCostOfGoodsSold,
      netCostOfGoodsSold: periodMetrics.netCostOfGoodsSold,
      grossProfit: periodMetrics.grossProfit,
      grossProfitMarginPct,
      assetSellGain: periodMetrics.assetSellGain,
      totalIncome: periodMetrics.totalIncome,
    },
    expenses: {
      approvedOperatingExpenses: periodMetrics.approvedOperatingExpenses,
      expenseBreakdownByGroup: periodMetrics.expenseBreakdownByGroup,
      inventoryLossAndSamples: periodMetrics.inventoryLossAndSamples,
      assetDepreciationExpense: periodMetrics.assetDepreciationExpense,
      assetSellLoss: periodMetrics.assetSellLoss,
      totalExpenses: periodMetrics.totalExpenses,
    },
    netResult: {
      netProfitOrLoss: periodMetrics.netProfitOrLoss,
      status,
      netProfitMarginPct,
    },
    purchaseSummary: {
      totalReceivedPurchases: round2(totalReceivedPurchases),
      totalOnTransitPurchases: round2(totalOnTransitPurchases),
      totalOrderedPurchases: round2(totalOrderedPurchases),
    },
    balanceSheetOverview: {
      assets: {
        cashAndBankBalance,
        closingInventoryValue,
        fixedAssetsBookValue,
        netAccountsReceivable,
        totalAssets,
      },
      liabilities: {
        assetLiabilitiesDue,
        expenseLiabilitiesDue,
        otherLiabilitiesDue,
        totalLiabilities,
      },
      equity: {
        shareholdersCapital,
        retainedEarnings,
        totalEquity,
      },
    },
  };
};

export const FinancialReportService = {
  getProfitAndLossReportFromDB,
};