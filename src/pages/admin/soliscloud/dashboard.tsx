import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Segmented, Spin, Table, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BellOutlined,
  CalendarOutlined,
  DatabaseOutlined,
  HomeOutlined,
  SearchOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import solisCloudService from '../../../service/soliscloud.service';
import { Panel, StatTile, StatusPill, VendorBadge } from '../../../components/kit';
import { TEXT_MUTED } from '../../../theme/tokens';
import { VENDOR_COLOR } from '../../../theme/vendors';

/** SolisCloud sends a number and its unit separately ("kWh", "MWh", "GWh"). */
const toKwh = (value: unknown, unit?: string): number => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const u = (unit || '').toLowerCase();
  return u.startsWith('gwh') ? n * 1_000_000 : u.startsWith('mwh') ? n * 1000 : n;
};

const stationPowerKw = (station: any): number => {
  const n = Number(station.power ?? station.pac);
  if (!Number.isFinite(n)) return 0;
  const u = String(station.powerStr || 'kW').toLowerCase();
  return u === 'w' ? n / 1000 : u.startsWith('mw') ? n * 1000 : n;
};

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
}

type StatusFilter = 'all' | 'online' | 'offline';

interface Loaded {
  stations: any[];
  day: any[];
  month: any[];
  year: any[];
  inverterStatus: any;
  alarms: any[];
  collectors: number;
}

const SolisCloudDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setFailed(false);
      // The plants are in Tashkent (UTC+5); a UTC date is still "yesterday" until 05:00 there.
      const tashkent = new Date(Date.now() + 5 * 3_600_000).toISOString();
      const page = { pageNo: 1, pageSize: 100 };
      const [stations, day, inverters, alarms, collectors] = await Promise.all([
        solisCloudService.getStationDetailList(page),
        solisCloudService.getStationDayList({ time: tashkent.slice(0, 10), ...page }),
        solisCloudService.getInverterList(page),
        solisCloudService.getAlarmList(page),
        solisCloudService.getCollectorList(page),
      ]);
      // The month and year lists fail now and then; the detail list carries the same figures.
      const [month, year] = await Promise.all([
        solisCloudService.getStationMonthList({ month: tashkent.slice(0, 7), ...page }).catch(() => []),
        solisCloudService.getStationYearList({ time: tashkent.slice(0, 4), ...page } as any).catch(() => []),
      ]);
      setData({
        stations: (stations as any)?.records ?? [],
        day: (day as any) ?? [],
        month: (month as any) ?? [],
        year: (year as any) ?? [],
        inverterStatus: (inverters as any)?.inverterStatusVo ?? {},
        alarms: (alarms as any)?.records ?? [],
        collectors: (collectors as any)?.records?.length ?? 0,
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

  const rows: StationRow[] = useMemo(() => {
    if (!data) return [];
    const list = (x: any): any[] => (Array.isArray(x) ? x : []);
    return data.stations.map((s: any) => {
      // The batch energy lists identify the station by `id` (API manual p.96-101).
      const same = (r: any) => String(r.stationId ?? r.id) === String(s.id);
      const pick = (items: any[], own: number) => {
        const n = Number(items.find(same)?.energy);
        return Number.isFinite(n) ? n : own;
      };
      const kwp = Number(s.capacity);
      return {
        id: String(s.id),
        name: s.stationName || String(s.id),
        place: [s.cityStr || s.regionStr, s.countryStr === '乌兹别克斯坦' ? 'Uzbekistan' : s.countryStr].filter(Boolean).join(', '),
        online: s.state === 1,
        kwp: Number.isFinite(kwp) && kwp > 0 ? kwp : null,
        nowKw: stationPowerKw(s),
        todayKwh: pick(list(data.day), toKwh(s.dayEnergy ?? s.eToday, s.dayEnergyStr)),
        monthKwh: pick(list(data.month), toKwh(s.monthEnergy, s.monthEnergyStr)),
        yearKwh: pick(list(data.year), toKwh(s.yearEnergy, s.yearEnergyStr)),
        totalKwh: toKwh(s.allEnergy ?? s.eTotal, s.allEnergyStr),
      };
    });
  }, [data]);

  const openAlarms = useMemo(() => (data?.alarms ?? []).filter((a: any) => String(a.state) === '0'), [data]);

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
  const inv = data?.inverterStatus ?? {};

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
            {rows.length} ta stansiya{kwpTotal > 0 ? ` · ${fixed(kwpTotal, 1)} kWp` : ''} · ma'lumot SolisCloud'dan to'g'ridan-to'g'ri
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
          hint={`Invertorlar: ${inv.normal ?? 0}/${inv.all ?? 0} onlayn${inv.fault ? `, ${inv.fault} ta nosoz` : ''}`}
        />
        <StatTile
          icon={<BellOutlined />}
          label="Ochiq alarmlar"
          value={openAlarms.length}
          unit="ta"
          color={openAlarms.length > 0 ? '#EF4444' : '#8B5CF6'}
          hint={
            <span>
              <DatabaseOutlined /> Kollektorlar: {data?.collectors ?? 0} ta
            </span>
          }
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

      {openAlarms.length > 0 && (
        <Panel
          title={`Ochiq alarmlar (${openAlarms.length})`}
          icon={<BellOutlined />}
          bodyPadding={0}
          extra={<Link to="/admin/soliscloud/alarms">Hammasini ko'rish</Link>}
        >
          <Table
            rowKey={(a: any) => String(a.id ?? `${a.alarmDeviceSn}-${a.alarmBeginTime}-${a.alarmCode}`)}
            dataSource={openAlarms.slice(0, 8)}
            pagination={false}
            scroll={{ x: 700 }}
            columns={[
              {
                title: 'Alarm',
                dataIndex: 'alarmMsg',
                render: (v: string) => <span style={{ fontWeight: 600 }}>{v || '—'}</span>,
              },
              { title: 'Stansiya', dataIndex: 'stationName', render: (v: string) => v || '—' },
              { title: 'Qurilma', dataIndex: 'alarmDeviceSn', render: (v: string) => v || '—' },
              {
                title: 'Darajasi',
                dataIndex: 'alarmLevel',
                width: 130,
                render: (v: string) =>
                  String(v) === '1' ? <StatusPill tone="warn">Ogohlantirish</StatusPill> : <StatusPill tone="bad">Jiddiy ({v})</StatusPill>,
              },
            ]}
          />
        </Panel>
      )}
    </div>
  );
};

export default SolisCloudDashboard;
