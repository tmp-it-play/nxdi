"use client";

import { useMemo, useState } from "react";
import { Field, MutedText, TdsSelect } from "@/app/components/tds";
import type { DividendAllocationIntentDto } from "@/lib/api";
import { calculateDividendAllocation, dividendBalancesByInvestor } from "@/lib/dividend-allocation";
import { formatKrw, formatNumber } from "@/lib/format";
import type { PayoutMode } from "@/lib/types";

type MonthlyDividendRecord = {
  dividendMonth: string;
  recordId: string;
  actualDividendKrw: number;
};

type DividendAllocationCalculatorProps = {
  companyDividendTransferRate: number;
  annualManagementFeeRate: number;
  principalsByMonth: Record<string, DividendAllocationIntentDto[]>;
  monthlyDividendRecords: MonthlyDividendRecord[];
  defaultDividendMonth: string;
  monthlyInvestorDividendCapRate: number;
  totalMarketValueKrw: number;
};

const PAYOUT_MODE_LABELS: Record<PayoutMode, string> = {
  TOTAL_RETURN: "토탈 리턴",
  MONTHLY_CASH: "월 현금 지급"
};

function formatPercent(value: number) {
  if (!Number.isFinite(value)) return "-";
  return `${formatNumber(value * 100, 4)}%`;
}

export function DividendAllocationCalculator({
  companyDividendTransferRate,
  annualManagementFeeRate,
  principalsByMonth,
  monthlyDividendRecords,
  defaultDividendMonth,
  monthlyInvestorDividendCapRate,
  totalMarketValueKrw
}: DividendAllocationCalculatorProps) {
  const [dividendMonth, setDividendMonth] = useState(defaultDividendMonth);
  const [selectedUserId, setSelectedUserId] = useState(
    () => principalsByMonth[defaultDividendMonth]?.[0]?.userId ?? ""
  );
  const monthlyDividendRecord = monthlyDividendRecords.find(
    (record) => record.dividendMonth === dividendMonth
  );
  const actualDividendKrw = monthlyDividendRecord?.actualDividendKrw ?? 0;

  const investors = useMemo(
    () => dividendBalancesByInvestor(principalsByMonth[dividendMonth] ?? []),
    [dividendMonth, principalsByMonth]
  );
  const investorPrincipalKrw = investors.reduce((sum, investor) => sum + investor.eligiblePrincipalKrw, 0);
  const selectedInvestor = investors.find((investor) => investor.userId === selectedUserId) ?? investors[0];
  const allocation = calculateDividendAllocation({
    actualDividendKrw,
    selectedInvestmentKrw: selectedInvestor?.eligiblePrincipalKrw ?? 0,
    investorPrincipalKrw,
    totalMarketValueKrw,
    companyDividendTransferRate,
    annualManagementFeeRate,
    monthlyInvestorDividendCapRate
  });
  const isTotalReturn = selectedInvestor?.payoutMode === "TOTAL_RETURN";
  const canCalculate =
    investorPrincipalKrw > 0 &&
    Boolean(selectedInvestor) &&
    Boolean(monthlyDividendRecord);
  const unavailableMessage = !monthlyDividendRecord
    ? "선택한 지급월의 외부 증권사 월 합계가 등록되지 않았습니다."
    : "선택한 지급월에 배당 대상 잔액이 있는 투자자가 없습니다.";

  return (
    <div className="dividend-allocation-calculator">
      <div className="dividend-allocation-controls">
        <Field htmlFor="dividend-allocation-month" label="배당 지급월">
          <input
            id="dividend-allocation-month"
            onChange={(event) => setDividendMonth(event.currentTarget.value)}
            type="month"
            value={dividendMonth}
          />
          <p className="field-help">완료된 투자 의향과 토탈 리턴 편입액은 다음 달부터 포함하고, 완료된 출금 의향은 투자자별 FIFO로 차감합니다.</p>
        </Field>
        <Field htmlFor="dividend-allocation-investor" label="배당 대상 투자자">
          <TdsSelect
            id="dividend-allocation-investor"
            value={selectedInvestor?.userId ?? ""}
            onChange={(event) => setSelectedUserId(event.target.value)}
            disabled={investors.length === 0}
          >
            {investors.length === 0 ? <option value="">배당 대상 투자자 없음</option> : null}
            {investors.map((investor) => (
              <option key={investor.userId} value={investor.userId}>
                {investor.userName} · {formatKrw(investor.eligiblePrincipalKrw)} · {PAYOUT_MODE_LABELS[investor.payoutMode]}
              </option>
            ))}
          </TdsSelect>
        </Field>
        <Field htmlFor="actual-dividend-krw" label="월 전체 실 배당금">
          <input
            id="actual-dividend-krw"
            readOnly
            value={monthlyDividendRecord ? formatKrw(actualDividendKrw) : "등록된 월 합계 없음"}
          />
        </Field>
      </div>

      <div className="dividend-allocation-summary" aria-label="배당 배분 요약">
        <div>
          <span>배당 대상 잔액 합계</span>
          <strong>{formatKrw(allocation.investorPrincipalKrw)}</strong>
        </div>
        <div>
          <span>회사 기준금액</span>
          <strong>{formatKrw(allocation.companyPrincipalKrw)}</strong>
        </div>
        <div>
          <span>투자자 기본 몫</span>
          <strong>{formatKrw(allocation.investorBaseDividendKrw)}</strong>
        </div>
        <div>
          <span>회사 이전액</span>
          <strong>{formatKrw(allocation.companyTransferredDividendKrw)}</strong>
        </div>
        <div>
          <span>전체 운용보수</span>
          <strong>{formatKrw(allocation.managementFeeKrw)}</strong>
        </div>
        <div>
          <span>투자자 배분 대상</span>
          <strong>{formatKrw(allocation.investorDistributionPoolKrw)}</strong>
        </div>
        <div>
          <span>배당 재투자금</span>
          <strong>{formatKrw(allocation.investorReinvestmentPoolKrw)}</strong>
        </div>
        <div>
          <span>회사 보유 배당</span>
          <strong>{formatKrw(allocation.companyRetainedDividendKrw)}</strong>
        </div>
        <div>
          <span>선택 투자자 비율</span>
          <strong>{formatPercent(allocation.selectedInvestorWeight)}</strong>
        </div>
        <div>
          <span>선택 투자자 운용보수</span>
          <strong>{formatKrw(allocation.selectedManagementFeeKrw)}</strong>
        </div>
        {isTotalReturn ? (
          <div>
            <span>원금 편입액 (토탈 리턴)</span>
            <strong>{formatKrw(allocation.allocationKrw + allocation.selectedInvestorReinvestmentKrw)}</strong>
          </div>
        ) : (
          <>
            <div>
              <span>지급액</span>
              <strong>{formatKrw(allocation.allocationKrw)}</strong>
            </div>
            <div>
              <span>선택 투자자 재투자액</span>
              <strong>{formatKrw(allocation.selectedInvestorReinvestmentKrw)}</strong>
            </div>
          </>
        )}
      </div>

      {!canCalculate ? (
        <p className="dividend-allocation-empty">{unavailableMessage}</p>
      ) : (
        <div className="dividend-allocation-selected">
          <div>
            <span>선택 투자자</span>
            <strong>{selectedInvestor.userName}</strong>
            <MutedText>{selectedInvestor.userEmail}</MutedText>
          </div>
          <div>
            <span>배당 대상 잔액</span>
            <strong>{formatKrw(selectedInvestor.eligiblePrincipalKrw)}</strong>
            {selectedInvestor.totalReturnBalanceKrw > 0 ? (
              <MutedText>토탈 리턴 편입 잔액 {formatKrw(selectedInvestor.totalReturnBalanceKrw)} 포함</MutedText>
            ) : null}
          </div>
          <div>
            <span>수령 방식</span>
            <strong>{PAYOUT_MODE_LABELS[selectedInvestor.payoutMode]}</strong>
            {isTotalReturn ? <MutedText>현금 지급 없이 다음 달부터 계산 잔액에 편입됩니다.</MutedText> : null}
          </div>
          <div>
            <span>계산식</span>
            <strong>
              {formatKrw(allocation.investorDistributionPoolKrw)} ×{" "}
              {formatPercent(allocation.selectedInvestorWeight)}
            </strong>
            <MutedText>
              상한 {formatPercent(allocation.monthlyInvestorDividendCapRate)} · 이전율{" "}
              {formatPercent(allocation.companyDividendTransferRate)} · 보수율{" "}
              {formatPercent(allocation.annualManagementFeeRate)} (연)
            </MutedText>
          </div>
          <MutedText>
            참고 계산값입니다. 실제 지급은 증권사와 은행의 확정 기록을 따릅니다.
          </MutedText>
        </div>
      )}
    </div>
  );
}
