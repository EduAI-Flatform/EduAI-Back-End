import { financeQuery, financeWindow, summarizeFinance } from './admin-finance-report';

describe('Admin finance report', () => {
  const now = new Date('2026-12-04T18:30:00Z');
  it('uses Vietnam local dates across midnight and year boundaries', () => {
    const days = financeWindow('day', now);
    expect(days.buckets).toHaveLength(30);
    expect(days.buckets[29]).toBe('2026-12-05');
    expect(days.from.toISOString()).toBe('2026-11-05T17:00:00.000Z');
    expect(financeWindow('month', now).buckets).toEqual(['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10','2026-11','2026-12']);
    expect(financeWindow('year', now).buckets).toEqual(['2022','2023','2024','2025','2026']);
  });
  it('preserves exact integers, missing buckets and negative net amounts', () => {
    const result = summarizeFinance('month', financeWindow('month', now), [
      { bucket: '2026-11', collections: 9007199254740993n, topups: 10n, refunds: 3n, withdrawals: 2n },
      { bucket: '2026-12', collections: 0n, topups: 0n, refunds: 20n, withdrawals: 30n },
    ]);
    expect(result.series[0].incomeMinor).toBe('0');
    expect(result.series[11].netMinor).toBe('-50');
    expect(result.totals.incomeMinor).toBe('9007199254741003');
    expect(result.totals.expenseMinor).toBe('55');
    expect(result.totals.netMinor).toBe('9007199254740948');
  });
  it('uses evidenced external receipts and completed payouts, never wallet capture', () => {
    const query = financeQuery('month', new Date('2026-01-01Z'), now);
    expect(query.sql).toContain("kind='provider_collection'");
    expect(query.sql).toContain('gds_internal_payos_reconciliations');
    expect(query.sql).toContain("status='CREDITED'");
    expect(query.sql).toContain("status='recorded'");
    expect(query.sql).toContain("status='PAID'");
    expect(query.sql).not.toContain('wallet_capture');
  });
  it('rejects unsupported periods', () => {
    expect(() => financeWindow('week' as never, now)).toThrow('INVALID_FINANCE_PERIOD');
  });
});
