import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Col, Input, Progress, Row, Segmented, Skeleton, Table, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AlertOutlined,
  ApiOutlined,
  AppstoreOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  DatabaseOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  ClusterOutlined,
  FieldTimeOutlined,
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
import { VENDOR_COLOR, VENDOR_HOME, type VendorName } from '../../theme/vendors';
import { TEXT_MUTED } from '../../theme/tokens';

const fmt = (n: number, digits = 1) =>
  n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(',', '.');

type StatusFilter = 'all' | 'online' | 'offline' | 'alarms';

/** Where a row of the station list opens: the vendor's own page for that plant. */
const stationPath = (s: FleetStation) =>
  s.vendor === 'SolisCloud' ? `/admin/soliscloud/stations/${s.id}` : VENDOR_HOME[s.vendor];

/**
 * The fleet at a glance, after Deye Cloud's console: a strip of five figures, then every plant
 * from every vendor in one list that can be filtered by state and vendor, then the vendors'
 * own health, money and the forecast.
 *
 * The plants report through three platforms (SolisCloud, HopeCloud, Huawei) that the backend
 * already merges; the list keeps the vendor visible as a badge, and compares plants by
 * kWh per kWp so a 10 kW roof and an 80 kW one can be read side by side.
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

  // Today's yield per kWp, and the best of the day, so each bar reads against the fleet.
  const yieldOf = (s: FleetStation) => (s.kwp ? s.todayKwh / s.kwp : null);
  const bestYield = useMemo(
    () => Math.max(0.01, ...stations.map((s) => yieldOf(s) ?? 0)),
    [stations],
  );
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

  const installedKwp = stations.reduce((acc, s) => acc + (s.kwp ?? 0), 0);

  const columns: ColumnsType<FleetStation> = [
    {
      title: 'Stansiya',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (_, s) => (
        <div style={{ minWidth: 180 }}>
          <div style={{ fontWeight: 500, color: '#111827' }}>{s.name}</div>
          <div style={{ fontSize: 12, color: TEXT_MUTED, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {s.address || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Vendor',
      key: 'vendor',
      render: (_, s) => <VendorBadge vendor={s.vendor} compact />,
    },
    {
      title: 'Aloqa',
      key: 'online',
      render: (_, s) =>
        s.online ? (
          <StatusPill tone="ok">Onlayn</StatusPill>
        ) : (
          <StatusPill tone="off" tooltip={`Oxirgi ma'lumot: ${agoUz(s.lastUpdate)}`}>
            Oflayn
          </StatusPill>
        ),
    },
    {
      title: 'Alarm',
      key: 'alarms',
      sorter: (a, b) => (a.openAlarms ?? 0) - (b.openAlarms ?? 0),
      render: (_, s) =>
        s.openAlarms === null ? (
          <span style={{ color: TEXT_MUTED }}>—</span>
        ) : s.openAlarms > 0 ? (
          <StatusPill tone="bad">{s.openAlarms} ta</StatusPill>
        ) : (
          <span style={{ color: '#16A34A', fontSize: 12 }}>
            <CheckCircleFilled /> Yo'q
          </span>
        ),
    },
    {
      title: 'Quvvat (kWp)',
      key: 'kwp',
      align: 'right',
      sorter: (a, b) => (a.kwp ?? 0) - (b.kwp ?? 0),
      render: (_, s) => (s.kwp ? fmt(s.kwp, s.kwp % 1 ? 1 : 0) : '—'),
    },
    {
      title: 'Hozir (kW)',
      key: 'now',
      align: 'right',
      sorter: (a, b) => a.nowKw - b.nowKw,
      render: (_, s) => fmt(s.nowKw, 2),
    },
    {
      title: 'Bugun (kWh)',
      key: 'today',
      align: 'right',
      sorter: (a, b) => a.todayKwh - b.todayKwh,
      render: (_, s) => <strong>{fmt(s.todayKwh)}</strong>,
    },
    {
      title: (
        <Tooltip title="Bugungi ishlab chiqarish har 1 kWp panelga. Turli kattalikdagi stansiyalarni solishtirish uchun. Kunning eng yaxshisiga nisbatan chiziq.">
          kWh / kWp
        </Tooltip>
      ),
      key: 'yield',
      sorter: (a, b) => (yieldOf(a) ?? -1) - (yieldOf(b) ?? -1),
      render: (_, s) => {
        const y = yieldOf(s);
        if (y === null || (!s.online && y === 0)) return <span style={{ color: TEXT_MUTED }}>—</span>;
        const low = medianYield > 0 && y < medianYield * 0.6;
        return (
          <Tooltip title={low ? "Bugun boshqa stansiyalardan ancha past ishlayapti" : undefined}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 140 }}>
              <Progress
                percent={Math.min(100, (y / bestYield) * 100)}
                showInfo={false}
                size="small"
                strokeColor={low ? '#F59E0B' : '#10B981'}
                style={{ flex: 1, margin: 0 }}
              />
              <span style={{ fontSize: 12, width: 34, textAlign: 'right', color: low ? '#B45309' : '#374151' }}>
                {fmt(y, 2)}
              </span>
            </div>
          </Tooltip>
        );
      },
    },
  ];

  const statusChips: { key: StatusFilter; label: string; count: number; color: string }[] = [
    { key: 'all', label: 'Jami', count: counts.all, color: '#111827' },
    { key: 'online', label: 'Onlayn', count: counts.online, color: '#16A34A' },
    { key: 'offline', label: 'Oflayn', count: counts.offline, color: '#6B7280' },
    ...(hasAlarmCounts ? [{ key: 'alarms' as StatusFilter, label: 'Alarmli', count: counts.alarms, color: '#DC2626' }] : []),
  ];

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {/* Freshness and refresh */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12, color: TEXT_MUTED }}>
          <DatabaseOutlined />
          Ma'lumot: {agoUz(solarData.lastUpdate)}
          {solarData.stale && <StatusPill tone="warn">Ba'zi vendorlar orqada</StatusPill>}
        </div>
        <Button icon={<ReloadOutlined />} loading={vendorRefreshing} onClick={refreshFromVendor}>
          Vendorlardan yangilash
        </Button>
      </div>

      {/* Fleet figures */}
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 45%), 1fr))' }}>
        {[
          {
            icon: <ThunderboltOutlined />,
            label: 'Hozirgi quvvat',
            value: fmt(solarData.totalCurrentPower, 1),
            unit: 'kW',
            color: '#3B82F6',
          },
          {
            icon: <AppstoreOutlined />,
            label: "O'rnatilgan quvvat",
            value: fmt(installedKwp, 0),
            unit: 'kWp',
            color: '#8B5CF6',
            hint: `${stations.length} ta stansiya`,
          },
          {
            icon: <FieldTimeOutlined />,
            label: 'Bugun ishlab chiqarildi',
            value: fmt(solarData.totalEnergyToday, 1),
            unit: 'kWh',
            color: '#06B6D4',
            hint: solarData.revenue ? `${Math.round(solarData.revenue.today / 1000).toLocaleString('ru-RU')} ming so'm` : undefined,
          },
          {
            icon: <CalendarOutlined />,
            label: 'Shu oy',
            value: fmt(solarData.totalEnergyMonth / 1000, 2),
            unit: 'MWh',
            color: '#10B981',
          },
          {
            icon: <ClusterOutlined />,
            label: 'Jami ishlab chiqarilgan',
            value: fmt(solarData.totalEnergyLifetime / 1000, 1),
            unit: 'MWh',
            color: '#F59E0B',
          },
        ].map((tile) => (
          <StatTile key={tile.label} {...tile} />
        ))}
      </div>

      {/* Every plant, every vendor */}
      <Panel
        title="Stansiyalar"
        icon={<AppstoreOutlined />}
        bodyPadding={0}
        extra={
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: TEXT_MUTED }} />}
            placeholder="Nomi yoki manzil"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ width: 240, maxWidth: '100%' }}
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
            padding: '12px 20px',
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {statusChips.map((chip) => {
              const active = statusFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setStatusFilter(chip.key)}
                  style={{
                    cursor: 'pointer',
                    border: `1px solid ${active ? chip.color : '#E5E7EB'}`,
                    background: active ? '#F9FAFB' : '#fff',
                    borderRadius: 999,
                    padding: '3px 12px',
                    fontSize: 13,
                    color: '#374151',
                    display: 'inline-flex',
                    gap: 6,
                    alignItems: 'center',
                  }}
                >
                  {chip.key !== 'all' && (
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: chip.color }} />
                  )}
                  {chip.label}
                  <strong style={{ color: chip.color }}>{chip.count}</strong>
                </button>
              );
            })}
          </div>
          {vendorsPresent.length > 1 && (
            <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
            <Segmented
              value={vendorFilter}
              onChange={(v) => setVendorFilter(v as FleetVendor | 'all')}
              options={[
                { label: 'Barcha vendorlar', value: 'all' },
                ...vendorsPresent.map((v) => ({
                  value: v,
                  label: (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: VENDOR_COLOR[v] }} />
                      {v} {stations.filter((s) => s.vendor === v).length}
                    </span>
                  ),
                })),
              ]}
            />
            </div>
          )}
        </div>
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
      </Panel>

      <Row gutter={[16, 16]}>
        {/* Each platform's own health */}
        <Col xs={24} xl={14}>
          <Panel title="Vendor platformalar" icon={<ApiOutlined />} bodyPadding={0} style={{ height: '100%' }}>
            {solarData.providers.map((p, i) => {
              const vendor = p.provider as VendorName;
              const isBench = vendor === 'FSolar';
              return (
                <div
                  key={vendor}
                  onClick={() => navigate(VENDOR_HOME[vendor])}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(120px, 1.2fr) 1fr 1fr 1fr',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 20px',
                    borderTop: i ? '1px solid #F1F3F5' : undefined,
                    cursor: 'pointer',
                  }}
                >
                  <div>
                    <VendorBadge vendor={vendor} />
                    <div style={{ fontSize: 11, color: TEXT_MUTED, marginTop: 4 }}>
                      {isBench ? 'Ofis stendi, jamiga kirmaydi' : agoUz(p.lastUpdate)}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: TEXT_MUTED }}>
                    {isBench ? 'Qurilma' : 'Stansiya'}
                    <div style={{ fontSize: 15, color: '#111827', fontWeight: 600 }}>
                      {p.stations.online}/{p.stations.total}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: TEXT_MUTED }}>
                    Bugun
                    <div style={{ fontSize: 15, color: '#111827', fontWeight: 600 }}>{fmt(p.energy.today)} kWh</div>
                  </div>
                  <div>
                    {p.stale ? (
                      <StatusPill tone="warn">Orqada</StatusPill>
                    ) : p.alarms.active > 0 ? (
                      <StatusPill tone="bad">
                        <AlertOutlined /> {p.alarms.active} alarm
                      </StatusPill>
                    ) : (
                      <StatusPill tone="ok">Joyida</StatusPill>
                    )}
                  </div>
                </div>
              );
            })}
          </Panel>
        </Col>
        <Col xs={24} xl={10}>
          <RevenueCard revenue={solarData.revenue} grid2x2 />
        </Col>
      </Row>

      <ForecastCard />
    </div>
  );
};

export default Dashboard;
