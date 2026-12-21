import React from 'react';
import { Tooltip } from 'antd';
import { DollarOutlined } from '@ant-design/icons';
import { formatUzs, formatUzsShort } from '../helpers/currency';
import type { UnifiedSolarRevenue } from '../service/unified-solar.service';
import { Panel, StatTile } from './kit';
import { TEXT_MUTED } from '../theme/tokens';

interface RevenueCardProps {
  revenue?: UnifiedSolarRevenue;
  /** Kept for older callers; the section has one layout now. */
  compact?: boolean;
  grid2x2?: boolean;
}

/**
 * Revenue in so'm for the plants the viewer can see: produced kWh times the flat tariff the
 * backend applies (1 000 so'm per kWh). Renders nothing for an older backend that sends none.
 */
const RevenueCard: React.FC<RevenueCardProps> = ({ revenue }) => {
  if (!revenue) return null;
  return (
    <Panel
      title="Daromad"
      icon={<DollarOutlined />}
      extra={
        <Tooltip title="Ishlab chiqarilgan energiya shu narxga ko'paytirilgan. Bu hisoblangan qiymat, haqiqatda tushgan pul emas.">
          <span style={{ fontSize: 13, color: TEXT_MUTED }}>1 kVt·soat = {formatUzs(revenue.pricePerKwhUzs)}</span>
        </Tooltip>
      }
    >
      <div
        style={{
          display: 'grid',
          gap: 12,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 45%), 1fr))',
          paddingTop: 14,
        }}
      >
        <StatTile color="#10B981" label="Bugun" value={formatUzs(revenue.today)} />
        <StatTile color="#10B981" label="Shu oy" value={formatUzsShort(revenue.month)} />
        <StatTile color="#10B981" label="Shu yil" value={formatUzsShort(revenue.year)} />
        <StatTile color="#10B981" label="Boshidan beri" value={formatUzsShort(revenue.lifetime)} />
      </div>
    </Panel>
  );
};

export default RevenueCard;
