import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Segmented, Skeleton, Table, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AppstoreOutlined,
  CalendarOutlined,
  ClusterOutlined,
  FieldTimeOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  WarningFilled,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { unifiedSolarService } from '../../service/unified-solar.service';
import type { FleetStation, FleetVendor, UnifiedSolarSummary } from '../../service/unified-solar.service';
import { hopeCloudService } from '../../service/hopecloud.service';
import { solisCloudService } from '../../service/soliscloud.service';
import fsolarService from '../../service/fsolar.service';
import ForecastCard from '../../components/forecast/ForecastCard';
import RevenueCard from '../../components/RevenueCard';
import { Panel, StatTile, StatusPill, VendorBadge } from '../../components/kit';
import { agoUz } from '../../components/kit/time';
import { CHART_ENERGY, CHART_FORECAST, CHART_POWER, HAIRLINE, STATUS_ERROR, STATUS_SUCCESS, TEXT, TEXT_MUTED } from '../../theme/tokens';

const fmt = (n: number, digits = 1) =>
  n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(',', '.');

type StatusFilter = 'all' | 'online' | 'offline' | 'alarms';

/** Where a row of the station list opens: the plant's own page, the same for every vendor. */
const stationPath = (s: FleetStation) => `/admin/stations/${s.vendor.toLowerCase()}/${encodeURIComponent(s.id)}`;

/**
 * The fleet at a glance, pared down to what is read every day: four figures, every plant from
 * every vendor in one list that filters by state and vendor, then money and the forecast.
 *
 * The plants report through three platforms (SolisCloud, HopeCloud, Huawei) that the backend
 * already merges; plants are compared by kWh per kWp so a 10 kW roof and an 80 kW one can be
 * read side by side.
 */
const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [solarData, setSolarData] = useState<UnifiedSolarSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vendorRefreshing, setVendorRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [vendorFilter, setVendorFilter] = useState<FleetVendor | 'all'>('all');
  const [query, setQuery] = useState('');

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      setSolarData(await unifiedSolarService.getUnifiedSolarData());
    } catch (err: any) {
      console.error('Failed to fetch dashboard data:', err);
      setError(err?.message || "Ma'lumotni olib bo'lmadi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Best-effort: each vendor sync is independent, so one failing must not block the others.
  const refreshFromVendor = async () => {
    setVendorRefreshing(true);
    try {
      const results = await Promise.allSettled([
        hopeCloudService.triggerRealtimeSync(),
        solisCloudService.triggerDbSync({ types: ['stations', 'inverters'] }),
        fsolarService.triggerDbSync({ types: ['energy'] }),
      ]);
      const accepted = results.filter((r) => r.status === 'fulfilled').length;
      await fetchDashboardData();
      if (accepted === results.length) message.success('Barcha vendorlar yangilashni qabul qildi');
      else if (accepted > 0)
        message.warning(`${results.length} tadan ${accepted} ta vendor yangilandi, qolganlari saqlangan ma'lumotda`);
      else message.error("Hech bir vendor javob bermadi, saqlangan ma'lumot ko'rsatilmoqda");
    } finally {
      setVendorRefreshing(false);
    }
  };

  const stations = useMemo(() => solarData?.stations ?? [], [solarData]);

  // The status chips count the vendor that is picked, so "Onlayn 15" always matches the rows.
  const ofVendor = useMemo(
    () => stations.filter((s) => vendorFilter === 'all' || s.vendor === vendorFilter),
    [stations, vendorFilter],
  );
  const counts = useMemo(
    () => ({
      all: ofVendor.length,
      online: ofVendor.filter((s) => s.online).length,
      offline: ofVendor.filter((s) => !s.online).length,
      alarms: ofVendor.filter((s) => (s.openAlarms ?? 0) > 0).length,
    }),
    [ofVendor],
  );
  const hasAlarmCounts = stations.some((s) => s.openAlarms !== null);

  const vendorsPresent = useMemo(
    () => (['SolisCloud', 'HopeCloud', 'Huawei'] as FleetVendor[]).filter((v) => stations.some((s) => s.vendor === v)),
    [stations],
  );

  // Today's yield per kWp; one well under the fleet's median is pointed out.
  const yieldOf = (s: FleetStation) => (s.kwp ? s.todayKwh / s.kwp : null);
  const medianYield = useMemo(() => {
    const ys = stations.map(yieldOf).filter((y): y is number => y !== null && y > 0).sort((a, b) => a - b);
    return ys.length ? ys[Math.floor(ys.length / 2)] : 0;
  }, [stations]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ofVendor
      .filter((s) =>
        statusFilter === 'all'
          ? true
          : statusFilter === 'online'
            ? s.online
            : statusFilter === 'offline'
              ? !s.online
              : (s.openAlarms ?? 0) > 0,
      )
      .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.address ?? '').toLowerCase().includes(q))
      .sort((a, b) => Number(a.online) - Number(b.online) || (b.openAlarms ?? 0) - (a.openAlarms ?? 0) || a.name.localeCompare(b.name));
  }, [ofVendor, statusFilter, query]);

  if (loading && !solarData) {
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <Skeleton.Button active block style={{ height: 96 }} />
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  if (error || !solarData) {
    return (
      <Alert
        type="error"
        showIcon
        message="Bosh sahifa yuklanmadi"
        description={error ?? undefined}
        action={<Button onClick={fetchDashboardData}>Qayta urinish</Button>}
      />
    );
  }

  const columns: ColumnsType<FleetStation> = [
    {
      title: 'Stansiya',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (_, s) => <span style={{ fontWeight: 500, color: TEXT }}>{s.name}</span>,
    },
    {
      title: 'Vendor',
      key: 'vendor',
      render: (_, s) => <VendorBadge vendor={s.vendor} />,
    },
    {
      title: 'Holat',
      key: 'state',
      render: (_, s) =>
        !s.online ? (
          <StatusPill tone="off" tooltip={`Oxirgi ma'lumot: ${agoUz(s.lastUpdate)}`}>
            Oflayn
          </StatusPill>
        ) : (s.openAlarms ?? 0) > 0 ? (
          <StatusPill tone="bad">{s.openAlarms} ta alarm</StatusPill>
        ) : (
          <StatusPill tone="ok">Onlayn</StatusPill>
        ),
    },
    {
      title: 'kWp',
      key: 'kwp',
      align: 'right',
      sorter: (a, b) => (a.kwp ?? 0) - (b.kwp ?? 0),
      render: (_, s) => (s.kwp ? fmt(s.kwp, s.kwp % 1 ? 1 : 0) : '—'),
    },
    {
      title: 'Hozir, kW',
      key: 'now',
      align: 'right',
      sorter: (a, b) => a.nowKw - b.nowKw,
      render: (_, s) => fmt(s.nowKw, 2),
    },
    {
      title: 'Bugun, kWh',
      key: 'today',
      align: 'right',
      sorter: (a, b) => a.todayKwh - b.todayKwh,
      render: (_, s) => fmt(s.todayKwh),
    },
    {
      title: (
        <Tooltip title="Bugungi ishlab chiqarish har 1 kWp panelga. Turli kattalikdagi stansiyalarni solishtirish uchun.">
          kWh / kWp
        </Tooltip>
      ),
      key: 'yield',
      align: 'right',
      sorter: (a, b) => (yieldOf(a) ?? -1) - (yieldOf(b) ?? -1),
      render: (_, s) => {
        const y = yieldOf(s);
        if (y === null || (!s.online && y === 0)) return <span style={{ color: TEXT_MUTED }}>—</span>;
        const low = medianYield > 0 && y < medianYield * 0.6;
        return low ? (
          <Tooltip title="Bugun boshqa stansiyalardan ancha past ishlayapti">
            <span style={{ color: '#B45309', fontWeight: 600 }}>
              <WarningFilled style={{ marginRight: 4 }} />
              {fmt(y, 2)}
            </span>
          </Tooltip>
        ) : (
          fmt(y, 2)
        );
      },
    },
  ];

  const statusTabs: { key: StatusFilter; label: string; count: number; dot?: string }[] = [
    { key: 'all', label: 'Hammasi', count: counts.all },
    { key: 'online', label: 'Onlayn', count: counts.online, dot: STATUS_SUCCESS },
    { key: 'offline', label: 'Oflayn', count: counts.offline, dot: '#9CA3AF' },
    ...(hasAlarmCounts ? [{ key: 'alarms' as StatusFilter, label: 'Alarmli', count: counts.alarms, dot: STATUS_ERROR }] : []),
  ];

  return (
    <div style={{ display: 'grid', gap: 40, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div style={{ display: 'grid', gap: 20, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        {/* Fleet figures */}
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 45%), 1fr))' }}>
          <StatTile icon={<ThunderboltOutlined />} color={CHART_POWER} label="Hozir" value={fmt(solarData.totalCurrentPower, 1)} unit="kW" />
          <StatTile icon={<FieldTimeOutlined />} color={CHART_ENERGY} label="Bugun" value={fmt(solarData.totalEnergyToday, 1)} unit="kWh" />
          <StatTile icon={<CalendarOutlined />} color="#8B5CF6" label="Shu oy" value={fmt(solarData.totalEnergyMonth / 1000, 2)} unit="MWh" />
          <StatTile icon={<ClusterOutlined />} color={CHART_FORECAST} label="Boshidan beri" value={fmt(solarData.totalEnergyLifetime / 1000, 1)} unit="MWh" />
        </div>

        {/* Freshness and refresh */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 13, color: TEXT_MUTED }}>
          <span>Yangilangan: {agoUz(solarData.lastUpdate)}</span>
          {solarData.stale && <StatusPill tone="warn">Ba'zi vendorlar orqada</StatusPill>}
          <Button type="link" size="small" icon={<ReloadOutlined />} loading={vendorRefreshing} onClick={refreshFromVendor} style={{ padding: 0 }}>
            Yangilash
          </Button>
        </div>
      </div>

      {/* Every plant, every vendor */}
      <Panel
        title="Stansiyalar"
        icon={<AppstoreOutlined />}
        bodyPadding={0}
        extra={
          <Input
            allowClear
            variant="borderless"
            prefix={<SearchOutlined style={{ color: TEXT_MUTED }} />}
            placeholder="Qidirish"
            aria-label="Stansiya nomi yoki manzili bo'yicha qidirish"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ width: 220, maxWidth: '100%' }}
          />
        }
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            padding: '12px 0',
          }}
        >
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.key)}
                  style={{
                    cursor: 'pointer',
                    border: 'none',
                    borderBottom: `2px solid ${active ? TEXT : 'transparent'}`,
                    background: 'transparent',
                    padding: '6px 0',
                    fontSize: 14,
                    fontWeight: active ? 600 : 400,
                    color: active ? TEXT : TEXT_MUTED,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {tab.dot && <span style={{ width: 7, height: 7, borderRadius: '50%', background: tab.dot }} />}
                  {tab.label}
                  <strong style={{ color: tab.key === 'alarms' && tab.count > 0 ? '#B91C1C' : undefined }}>{tab.count}</strong>
                </button>
              );
            })}
          </div>
          {vendorsPresent.length > 1 && (
            <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
              <Segmented
                value={vendorFilter}
                onChange={(v) => setVendorFilter(v as FleetVendor | 'all')}
                options={[{ label: 'Barcha vendorlar', value: 'all' }, ...vendorsPresent.map((v) => ({ value: v, label: v }))]}
              />
            </div>
          )}
        </div>
        <div style={{ borderTop: `1px solid ${HAIRLINE}` }}>
          <Table<FleetStation>
            rowKey="key"
            size="middle"
            columns={columns}
            dataSource={visible}
            pagination={visible.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 'max-content' }}
            onRow={(s) => ({ onClick: () => navigate(stationPath(s)), style: { cursor: 'pointer' } })}
            locale={{ emptyText: 'Bu filtrga mos stansiya yo\u2018q' }}
          />
        </div>
      </Panel>

      <RevenueCard revenue={solarData.revenue} />

      <ForecastCard />
    </div>
  );
};

export default Dashboard;
