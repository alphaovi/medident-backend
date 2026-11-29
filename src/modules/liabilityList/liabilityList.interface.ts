export type ILiabilitySummary = {
  totalCount: number;
  totalPrincipal: number;
  totalInterest: number;
  grandTotalPayable: number;
  totalPaidPrincipal: number;
  totalPaidInterest: number;
  grandTotalPaid: number;
  grandTotalDue: number;
  loanDue: number;
  payableDue: number;
  assetDue: number;
};

export type ILiabilityListResponse = {
  summary: ILiabilitySummary;
  records: any[];
};