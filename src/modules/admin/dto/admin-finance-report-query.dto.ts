import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export const ADMIN_FINANCE_PERIODS = ['day', 'month', 'year'] as const;
export type AdminFinancePeriod = (typeof ADMIN_FINANCE_PERIODS)[number];

export class AdminFinanceReportQueryDto {
  @ApiPropertyOptional({ enum: ADMIN_FINANCE_PERIODS, default: 'month', description: 'Day = last 30 days; month = last 12 months; year = last 5 years.' })
  @IsOptional()
  @IsIn(ADMIN_FINANCE_PERIODS)
  period: AdminFinancePeriod = 'month';
}
