import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Segmented, Spin, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BellOutlined,
  CalendarOutlined,
  HomeOutlined,
  SearchOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import solisCloudService from '../../../service/soliscloud.service';
import { apiClient } from '../../../service/api-client';
import { ApiUrls } from '../../../api/api-urls';
import { agoUz } from '../../../components/kit/time';
import { Panel, StatTile, StatusPill, VendorBadge } from '../../../components/kit';
import { TEXT_MUTED } from '../../../theme/tokens';
import { VENDOR_COLOR } from '../../../theme/vendors';

/** 1 234.5 kWh below 10 MWh, 12.35 MWh above. */
const energy = (kwh: number): { value: string; unit: string } =>
  kwh >= 10_000
    ? { value: (kwh / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 }), unit: 'MWh' }
    : { value: kwh.toLocaleString('ru-RU', { maximumFractionDigits: 1 }), unit: 'kWh' };

const fixed = (n: number, digits = 1) => n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits });

interface StationRow {
  id: string;
  name: string;
  place: string;
  online: boolean;
  kwp: number | null;
  nowKw: number;
  todayKwh: number;
  monthKwh: number;
  yearKwh: number;
  totalKwh: number;
  openAlarms: number;
}

type StatusFilter = 'all' | 'online' | 'offline';

interface Loaded {
  stations: any[];
  devices: number;
  devicesOnline: number;
  dataAsOf: string | null;
}

const SolisCloudDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  // The page used to ask SolisCloud itself seven times on every open, which took 15 s and more.
  // It now reads what the sync already stored (the same source as the home page).
  const load = useCallback(async () => {
    try {
      setLoading(true);
      setFailed(false);
      const response = await apiClient.get(ApiUrls.UNIFIED_SOLAR.GET_DATA);
      const solis = (response.data?.data ?? response.data)?.soliscloud ?? {};
      setData({
        stations: Array.isArray(solis.stations) ? solis.stations : [],
        devices: Number(solis.totalDevices) || 0,
        devicesOnline: Number(solis.totalOnlineDevices) || 0,
        dataAsOf: solis.dataAsOf ?? null,
      });
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSync = async () => {
    try {
      setSyncing(true);
      await solisCloudService.triggerDbSync({ types: ['stations', 'inverters', 'alarms'] });
      message.success('SolisCloud sinxronlandi');
      await load();
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Sinxronlab bo‘lmadi');
    } finally {
      setSyncing(false);
    }
  };

  const rows: StationRow[] = useMemo(
    () =>
      (data?.stations ?? []).map((s: any) => {
        const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
        return {
          id: String(s.id),
          name: s.name || String(s.id),
          place: [s.city, s.country].filter(Boolean).join(', '),
          online: s.state === 1,
          kwp: n(s.installedCapacity) > 0 ? n(s.installedCapacity) : null,
          nowKw: n(s.pac),
          todayKwh: n(s.eToday),
          monthKwh: n(s.eMonth),
          yearKwh: n(s.eYear),
          totalKwh: n(s.eTotal),
          openAlarms: n(s.openAlarms),
        };
      }),
    [data],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === 'all' || (status === 'online') === r.online) &&
        (!q || r.name.toLowerCase().includes(q) || r.place.toLowerCase().includes(q)),
    );
  }, [rows, status, query]);

  if (loading && !data) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Spin size="large" />
      </div>
    );
  }

  const online = rows.filter((r) => r.online).length;
  const sum = (f: (r: StationRow) => number) => rows.reduce((t, r) => t + f(r), 0);
  const kwpTotal = sum((r) => r.kwp ?? 0);
  const nowKw = sum((r) => r.nowKw);
  const today = energy(sum((r) => r.todayKwh));
  const month = energy(sum((r) => r.monthKwh));
  const total = energy(sum((r) => r.totalKwh));
  const openAlarms = sum((r) => r.openAlarms);

  const columns: ColumnsType<StationRow> = [
    {
      title: 'Stansiya',
      dataIndex: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string, r) => (
        <div style={{ minWidth: 0 }}>
          <Link to={`/admin/stations/soliscloud/${encodeURIComponent(r.id)}`} style={{ fontWeight: 600, color: '#111827' }}>
            {name}
          </Link>
          {r.place && <div style={{ fontSize: 12, color: TEXT_MUTED }}>{r.place}</div>}
        </div>
      ),
    },
    {
      title: 'Holati',
      dataIndex: 'online',
      width: 110,
      render: (v: boolean) => (v ? <StatusPill tone="ok">Onlayn</StatusPill> : <StatusPill tone="off">Oflayn</StatusPill>),
    },
    {
      title: 'Alarm',
      dataIndex: 'openAlarms',
      width: 90,
      sorter: (a, b) => a.openAlarms - b.openAlarms,
      render: (v: number) => (v > 0 ? <StatusPill tone="bad">{v} ta</StatusPill> : <span style={{ color: TEXT_MUTED }}>—</span>),
    },
    {
      title: 'kWp',
      dataIndex: 'kwp',
      align: 'right',
      width: 90,
      sorter: (a, b) => (a.kwp ?? 0) - (b.kwp ?? 0),
      render: (v: number | null) => (v === null ? '—' : fixed(v, 1)),
    },
    {
      title: 'Hozir (kW)',
      dataIndex: 'nowKw',
      align: 'right',
      width: 110,
      sorter: (a, b) => a.nowKw - b.nowKw,
      render: (v: number) => fixed(v, 2),
    },
    {
      title: 'Bugun (kWh)',
      dataIndex: 'todayKwh',
      align: 'right',
      width: 120,
      sorter: (a, b) => a.todayKwh - b.todayKwh,
      render: (v: number) => fixed(v, 1),
    },
    {
      title: 'Shu oy (kWh)',
      dataIndex: 'monthKwh',
      align: 'right',
      width: 130,
      sorter: (a, b) => a.monthKwh - b.monthKwh,
      render: (v: number) => fixed(v, 0),
    },
    {
      title: 'Shu yil (MWh)',
      dataIndex: 'yearKwh',
      align: 'right',
      width: 130,
      sorter: (a, b) => a.yearKwh - b.yearKwh,
      render: (v: number) => fixed(v / 1000, 2),
    },
    {
      title: 'Jami (MWh)',
      dataIndex: 'totalKwh',
      align: 'right',
      width: 120,
      sorter: (a, b) => a.totalKwh - b.totalKwh,
      render: (v: number) => fixed(v / 1000, 2),
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <VendorBadge vendor="SolisCloud" />
          <span style={{ fontSize: 13, color: TEXT_MUTED }}>
            {rows.length} ta stansiya{kwpTotal > 0 ? ` · ${fixed(kwpTotal, 1)} kWp` : ''} {data?.dataAsOf ? ` · yangilangan: ${agoUz(data.dataAsOf)}` : ''}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button onClick={load} loading={loading}>
            Yangilash
          </Button>
          <Button type="primary" icon={<SyncOutlined spin={syncing} />} onClick={handleSync} loading={syncing}>
            Sinxronlash
          </Button>
        </div>
      </div>

      {failed && <Alert type="error" showIcon message="SolisCloud ma'lumotini olib bo'lmadi. Yangilab ko'ring." />}

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 45%), 1fr))' }}>
        <StatTile
          icon={<ThunderboltOutlined />}
          label="Hozirgi quvvat"
          value={fixed(nowKw, 1)}
          unit="kW"
          color="#3B82F6"
          hint={kwpTotal > 0 ? `Quvvatning ${Math.round((nowKw / kwpTotal) * 100)}%` : undefined}
        />
        <StatTile icon={<CalendarOutlined />} label="Bugun" value={today.value} unit={today.unit} color="#06B6D4" />
        <StatTile
          icon={<CalendarOutlined />}
          label="Shu oy"
          value={month.value}
          unit={month.unit}
          color="#10B981"
          hint={`Jami: ${total.value} ${total.unit}`}
        />
        <StatTile
          icon={<HomeOutlined />}
          label="Stansiyalar"
          value={`${online}/${rows.length}`}
          unit="onlayn"
          color={VENDOR_COLOR.SolisCloud}
          hint={`Qurilmalar: ${data?.devicesOnline ?? 0}/${data?.devices ?? 0} onlayn`}
        />
        <StatTile
          icon={<BellOutlined />}
          label="Ochiq alarmlar"
          value={openAlarms}
          unit="ta"
          color={openAlarms > 0 ? '#EF4444' : '#8B5CF6'}
          hint={<Link to="/admin/soliscloud/alarms">Alarmlar sahifasi</Link>}
        />
      </div>

      <Panel
        title="Stansiyalar"
        icon={<HomeOutlined />}
        bodyPadding={0}
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Segmented<StatusFilter>
              value={status}
              onChange={setStatus}
              options={[
                { value: 'all', label: `Hammasi ${rows.length}` },
                { value: 'online', label: `Onlayn ${online}` },
                { value: 'offline', label: `Oflayn ${rows.length - online}` },
              ]}
            />
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: TEXT_MUTED }} />}
              placeholder="Qidirish"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: 200 }}
            />
          </div>
        }
      >
        <Table<StationRow>
          rowKey="id"
          dataSource={shown}
          columns={columns}
          pagination={false}
          scroll={{ x: 900 }}
          onRow={(r) => ({
            onClick: () => navigate(`/admin/stations/soliscloud/${encodeURIComponent(r.id)}`),
            style: { cursor: 'pointer' },
          })}
        />
      </Panel>
    </div>
  );
};

export default SolisCloudDashboard;
