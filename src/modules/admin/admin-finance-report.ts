import { BadRequestException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type { AdminFinancePeriod } from './dto/admin-finance-report-query.dto';

const OFFSET = 7 * 60 * 60 * 1000;
type Amounts = { collections: bigint; topups: bigint; refunds: bigint; withdrawals: bigint };
export type FinanceRow = Amounts & { bucket: string };
const zero = (): Amounts => ({ collections: 0n, topups: 0n, refunds: 0n, withdrawals: 0n });

export function financeWindow(period: AdminFinancePeriod, now = new Date()) {
  if (!['day', 'month', 'year'].includes(period)) throw new BadRequestException('INVALID_FINANCE_PERIOD');
  const local = new Date(now.getTime() + OFFSET);
  const y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  const count = period === 'day' ? 30 : period === 'month' ? 12 : 5;
  const localStart = (i: number) => period === 'day'
    ? new Date(Date.UTC(y, m, d - count + 1 + i))
    : period === 'month' ? new Date(Date.UTC(y, m - count + 1 + i, 1))
    : new Date(Date.UTC(y - count + 1 + i, 0, 1));
  return {
    from: new Date(localStart(0).getTime() - OFFSET),
    until: now,
    buckets: Array.from({ length: count }, (_, i) => localStart(i).toISOString().slice(0, period === 'day' ? 10 : period === 'month' ? 7 : 4)),
  };
}

// Read-only platform cash events; internal wallet spending is not an external receipt.
// A credited top-up must have provider reconciliation evidence, not a sandbox journal alone.
export function financeQuery(period: AdminFinancePeriod, from: Date, until: Date) {
  const format = period === 'day' ? 'YYYY-MM-DD' : period === 'month' ? 'YYYY-MM' : 'YYYY';
  return Prisma.sql`
    WITH events AS (
      SELECT settled_at AS occurred, amount_minor AS amount, 'collections' AS kind
      FROM commerce_settlements
      WHERE kind='provider_collection' AND currency='VND' AND settled_at >= ${from} AND settled_at < ${until}
      UNION ALL
      SELECT r.occurred_at, r.amount_minor, 'topups'
      FROM gds_internal_payos_reconciliations r JOIN gds_internal_topups t ON t.id=r.topup_id
      WHERE r.currency='VND' AND t.status='CREDITED' AND r.occurred_at >= ${from} AND r.occurred_at < ${until}
      UNION ALL
      SELECT r.recorded_at, r.amount_minor, 'refunds'
      FROM commerce_refunds r JOIN commerce_settlements s ON s.id=r.settlement_id
      WHERE r.status='recorded' AND s.kind='provider_collection' AND r.currency='VND'
        AND r.recorded_at >= ${from} AND r.recorded_at < ${until}
      UNION ALL
      SELECT transferred_at, amount_minor, 'withdrawals'
      FROM gds_withdrawals WHERE status='PAID' AND currency='VND'
        AND transferred_at >= ${from} AND transferred_at < ${until}
    )
    SELECT to_char(occurred + interval '7 hours', ${format}) AS bucket,
      COALESCE(SUM(amount) FILTER (WHERE kind='collections'),0)::bigint AS collections,
      COALESCE(SUM(amount) FILTER (WHERE kind='topups'),0)::bigint AS topups,
      COALESCE(SUM(amount) FILTER (WHERE kind='refunds'),0)::bigint AS refunds,
      COALESCE(SUM(amount) FILTER (WHERE kind='withdrawals'),0)::bigint AS withdrawals
    FROM events GROUP BY 1 ORDER BY 1`;
}

function serialize(a: Amounts) {
  const income = a.collections + a.topups;
  const expense = a.refunds + a.withdrawals;
  return { collectionsMinor: a.collections.toString(), topupsMinor: a.topups.toString(),
    refundsMinor: a.refunds.toString(), withdrawalsMinor: a.withdrawals.toString(),
    incomeMinor: income.toString(), expenseMinor: expense.toString(), netMinor: (income - expense).toString() };
}

export function summarizeFinance(period: AdminFinancePeriod, window: ReturnType<typeof financeWindow>, rows: FinanceRow[]) {
  const byBucket = new Map(rows.map(row => [row.bucket, row]));
  const totals = zero();
  const series = window.buckets.map(bucket => {
    const row = byBucket.get(bucket) ?? zero();
    totals.collections += row.collections;
    totals.topups += row.topups;
    totals.refunds += row.refunds;
    totals.withdrawals += row.withdrawals;
    return { bucket, ...serialize(row) };
  });
  return { period, currency: 'VND', timezone: 'Asia/Ho_Chi_Minh', from: window.from.toISOString(), until: window.until.toISOString(), totals: serialize(totals), series };
}
