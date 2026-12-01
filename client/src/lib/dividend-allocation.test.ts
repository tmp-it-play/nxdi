import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DividendAllocationIntentDto } from "./api";
import { calculateDividendAllocation, dividendBalancesByInvestor, type DividendAllocationInput } from "./dividend-allocation";

const SERVER_POLICY = {
  companyDividendTransferRate: 0.2,
  annualManagementFeeRate: 0.003,
  monthlyInvestorDividendCapRate: 0.18 / 12
};

function previewInput(overrides: Partial<DividendAllocationInput> = {}): DividendAllocationInput {
  return {
    actualDividendKrw: 100_000,
    selectedInvestmentKrw: 50_000_000,
    investorPrincipalKrw: 100_000_000,
    totalMarketValueKrw: 200_000_000,
    ...SERVER_POLICY,
    ...overrides
  };
}

describe("Given investors with the same name and multiple eligible principal entries", () => {
  const investment: DividendAllocationIntentDto = {
    id: "investment-1", userId: "a", userName: "동명이인", userEmail: "a@example.com",
    source: "INVESTMENT_INTENT", payoutMode: "TOTAL_RETURN", amountKrw: 20_000,
    createdAt: "2026-08-01T00:00:00Z", updatedAt: "2026-08-02T00:00:00Z", eligibleFromMonth: "2026-09"
  };
  const accrual: DividendAllocationIntentDto = {
    ...investment, id: "accrual-1", source: "TOTAL_RETURN_ACCRUAL", amountKrw: 285, eligibleFromMonth: "2026-10"
  };

  describe("When the calculator groups the selected month's remaining balances", () => {
    const balances = dividendBalancesByInvestor([
      investment, accrual,
      { ...investment, id: "investment-2", amountKrw: 10_000 },
      { ...accrual, id: "accrual-2", eligibleFromMonth: "2026-11", amountKrw: 299 },
      { ...accrual, id: "accrual-3", userId: "b", userEmail: "b@example.com", payoutMode: "MONTHLY_CASH", amountKrw: 500 }
    ]);

    it("Then each account has one balance including all its eligible investments and accruals", () => {
      assert.deepEqual(balances.map(({ userId, eligiblePrincipalKrw, totalReturnBalanceKrw }) =>
        [userId, eligiblePrincipalKrw, totalReturnBalanceKrw]
      ), [["a", 30_584, 584], ["b", 500, 500]]);
    });

    it("Then an account with only prior accruals retains the payout mode for the selected month", () => {
      assert.equal(balances.find((investor) => investor.userId === "b")?.payoutMode, "MONTHLY_CASH");
    });
  });
});

describe("Given the policy DTO supplied by the server", () => {
  describe("when the browser renders an instant dividend-allocation preview", () => {
    it("then mirrors the server policy calculation without owning policy defaults", () => {
      const allocation = calculateDividendAllocation(previewInput());

      assert.equal(allocation.companyDividendTransferRate, 0.2);
      assert.equal(allocation.monthlyInvestorDividendCapRate, 0.18 / 12);
      assert.equal(allocation.companyTransferredDividendKrw, 10_000);
      assert.equal(allocation.managementFeeKrw, 25_000);
      assert.equal(allocation.investorDistributionPoolKrw, 35_000);
      assert.equal(allocation.selectedInvestorWeight, 0.5);
      assert.equal(allocation.allocationKrw, 17_500);
    });

    it("then clamps malformed rates defensively instead of introducing fallback policy", () => {
      const allocation = calculateDividendAllocation(previewInput({
        companyDividendTransferRate: Number.POSITIVE_INFINITY,
        annualManagementFeeRate: Number.POSITIVE_INFINITY,
        monthlyInvestorDividendCapRate: -0.1
      }));

      assert.equal(allocation.companyDividendTransferRate, 0);
      assert.equal(allocation.monthlyInvestorDividendCapRate, 0);
      assert.equal(allocation.investorDistributionPoolKrw, 0);
    });
  });
});
