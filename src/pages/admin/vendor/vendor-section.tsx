import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Segmented, Spin, Table, Tooltip, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BarChartOutlined,
  BellOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  HddOutlined,
  HomeOutlined,
  LinkOutlined,
  ReloadOutlined,
  SearchOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { apiClient } from '../../../service/api-client';
import { ApiUrls } from '../../../api/api-urls';
import solisCloudService from '../../../service/soliscloud.service';
import { huaweiService, type HuaweiSyncRun } from '../../../service/huawei.service';
import {
  VENDOR_LABEL,
  isVendorKey,
  type StationAlarm,
  type StationDevice,
  type StationVendorKey,
} from '../../../service/station-detail.service';
import { Panel, StatTile, StatusPill, VendorBadge } from '../../../components/kit';
import { agoUz } from '../../../components/kit/time';
import { TEXT_MUTED } from '../../../theme/tokens';
import { VENDOR_COLOR } from '../../../theme/vendors';
import { useAuth } from '../../../helpers/hooks/useAuth';

const HopeCloudSync = lazy(() => import('../hopecloud/sync-data-management'));

/**
 * The four sections every vendor has in the menu: Stansiyalar, Qurilmalar, Alarmlar, Sinxronlash.
 * One page serves SolisCloud, HopeCloud and Huawei from the stored data, so the three look and
 * behave the same; what only one vendor has stays on its older pages, linked from Sinxronlash.
 */

type VendorSectionKey = 'stations' | 'devices' | 'alarms' | 'sync';
const isSection = (s: string | undefined): s is VendorSectionKey =>
  s === 'stations' || s === 'devices' || s === 'alarms' || s === 'sync';

const vendorSectionPath = (vendor: StationVendorKey, section: VendorSectionKey) => `/admin/vendor/${vendor}/${section}`;
const stationPath = (vendor: StationVendorKey, id: string) => `/admin/stations/${vendor}/${encodeURIComponent(id)}`;

const SITE_OFFSET_MS = 5 * 3_600_000;
const dateTime = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + SITE_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ') : '—';
const fmt = (n: number | null | undefined, digits = 1) =>
  n === null || n === undefined
    ? '—'
    : n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const energy = (kwh: number): { value: string; unit: string } =>
  kwh >= 10_000 ? { value: fmt(kwh / 1000, 2), unit: 'MWh' } : { value: fmt(kwh, 1), unit: 'kWh' };
const numOr0 = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

interface StationRow {
  id: string;
  name: string;
  place: string;
  online: boolean;
  kwp: number | null;
  nowKw: number;
  todayKwh: number;
  monthKwh: number;
  totalKwh: number;
  openAlarms: number;
}

/** One vendor's block of /unified-solar/data as plain station rows. */
const stationRows = (vendor: StationVendorKey, block: any): StationRow[] =>
  (Array.isArray(block?.stations) ? block.stations : []).map((s: any): StationRow => {
    if (vendor === 'hopecloud')
      return {
        id: String(s.id), name: s.name ?? String(s.id), place: s.address ?? '', online: s.status === 1,
        kwp: numOr0(s.kwp) || null, nowKw: numOr0(s.nowKw), todayKwh: numOr0(s.todayKwh),
        monthKwh: numOr0(s.monKwh), totalKwh: numOr0(s.sumKwh), openAlarms: numOr0(s.openAlarms),
      };
    if (vendor === 'soliscloud')
      return {
        id: String(s.id), name: s.name ?? String(s.id), place: s.address || [s.city, s.country].filter(Boolean).join(', '),
        online: s.state === 1, kwp: numOr0(s.installedCapacity) || null, nowKw: numOr0(s.pac), todayKwh: numOr0(s.eToday),
        monthKwh: numOr0(s.eMonth), totalKwh: numOr0(s.eTotal), openAlarms: numOr0(s.openAlarms),
      };
    return {
      id: String(s.plantCode), name: s.name ?? String(s.plantCode), place: s.address ?? '', online: !!s.online,
      kwp: numOr0(s.capacityKw) || null, nowKw: numOr0(s.nowKw), todayKwh: numOr0(s.todayKwh),
      monthKwh: numOr0(s.monthKwh), totalKwh: numOr0(s.totalKwh), openAlarms: numOr0(s.openAlarms),
    };
  });

type Tagged<T> = T & { stationId: string; stationName: string };
interface Fleet {
  devices: Tagged<StationDevice>[];
  alarms: Tagged<StationAlarm>[];
}

const Loading: React.FC = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
    <Spin size="large" />
  </div>
);
const Failed: React.FC = () => <Alert type="error" showIcon message="Ma'lumotni olib bo'lmadi. Yangilab ko'ring." />;

const StationLink: React.FC<{ vendor: StationVendorKey; id: string; name: string }> = ({ vendor, id, name }) => (
  <Link to={stationPath(vendor, id)} style={{ color: '#111827' }} onClick={(e) => e.stopPropagation()}>
    {name}
  </Link>
);

/* ------------------------------------------------------------------ Stansiyalar */

const StationsSection: React.FC<{ vendor: StationVendorKey; rows: StationRow[] }> = ({ vendor, rows }) => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'all' | 'online' | 'offline'>('all');
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === 'all' || (status === 'online') === r.online) &&
        (!q || r.name.toLowerCase().includes(q) || r.place.toLowerCase().includes(q)),
    );
  }, [rows, status, query]);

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
          <span style={{ fontWeight: 600 }}>
            <StationLink vendor={vendor} id={r.id} name={name} />
          </span>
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
    { title: 'kWp', dataIndex: 'kwp', align: 'right', width: 90, sorter: (a, b) => (a.kwp ?? 0) - (b.kwp ?? 0), render: (v: number | null) => fmt(v, 1) },
    { title: 'Hozir (kW)', dataIndex: 'nowKw', align: 'right', width: 110, sorter: (a, b) => a.nowKw - b.nowKw, render: (v: number) => fmt(v, 2) },
    { title: 'Bugun (kWh)', dataIndex: 'todayKwh', align: 'right', width: 120, sorter: (a, b) => a.todayKwh - b.todayKwh, render: (v: number) => fmt(v, 1) },
    { title: 'Shu oy (kWh)', dataIndex: 'monthKwh', align: 'right', width: 130, sorter: (a, b) => a.monthKwh - b.monthKwh, render: (v: number) => fmt(v, 0) },
    { title: 'Jami (MWh)', dataIndex: 'totalKwh', align: 'right', width: 120, sorter: (a, b) => a.totalKwh - b.totalKwh, render: (v: number) => fmt(v / 1000, 2) },
  ];

  return (
    <>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 45%), 1fr))' }}>
        <StatTile
          icon={<ThunderboltOutlined />}
          label="Hozirgi quvvat"
          value={fmt(nowKw, 1)}
          unit="kW"
          color="#3B82F6"
          hint={kwpTotal > 0 ? `Quvvatning ${Math.round((nowKw / kwpTotal) * 100)}%` : undefined}
        />
        <StatTile icon={<CalendarOutlined />} label="Bugun" value={today.value} unit={today.unit} color="#06B6D4" />
        <StatTile
          icon={<BarChartOutlined />}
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
          color={VENDOR_COLOR[VENDOR_LABEL[vendor]]}
          hint={kwpTotal > 0 ? `Jami ${fmt(kwpTotal, 1)} kWp` : undefined}
        />
        <StatTile
          icon={<BellOutlined />}
          label="Ochiq alarmlar"
          value={openAlarms}
          unit="ta"
          color={openAlarms > 0 ? '#EF4444' : '#8B5CF6'}
          hint={<Link to={vendorSectionPath(vendor, 'alarms')}>Alarmlar bo'limi</Link>}
        />
      </div>

      <Panel
        title="Stansiyalar"
        icon={<HomeOutlined />}
        bodyPadding={0}
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Segmented
              value={status}
              onChange={(v) => setStatus(v as typeof status)}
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
          locale={{ emptyText: 'Stansiya topilmadi' }}
          onRow={(r) => ({ onClick: () => navigate(stationPath(vendor, r.id)), style: { cursor: 'pointer' } })}
        />
      </Panel>
    </>
  );
};

/* ------------------------------------------------------------------ Qurilmalar */

const KIND_LABEL: Record<StationDevice['kind'], string> = {
  inverter: 'Invertor',
  logger: 'Logger',
  meter: 'Hisoblagich',
  other: 'Boshqa',
};

const DevicesSection: React.FC<{ vendor: StationVendorKey; devices: Tagged<StationDevice>[] }> = ({ vendor, devices }) => {
  const [kind, setKind] = useState<'all' | StationDevice['kind']>('all');
  const [query, setQuery] = useState('');
  const count = (k: StationDevice['kind']) => devices.filter((d) => d.kind === k).length;
  const kinds = (['inverter', 'logger', 'meter', 'other'] as const).filter((k) => count(k) > 0);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return devices.filter(
      (d) =>
        (kind === 'all' || d.kind === kind) &&
        (!q ||
          d.stationName.toLowerCase().includes(q) ||
          (d.sn ?? '').toLowerCase().includes(q) ||
          (d.model ?? '').toLowerCase().includes(q) ||
          d.name.toLowerCase().includes(q)),
    );
  }, [devices, kind, query]);

  const inverters = devices.filter((d) => d.kind === 'inverter');
  const invOnline = inverters.filter((d) => d.online).length;
  const rated = inverters.reduce((t, d) => t + (d.ratedKw ?? 0), 0);
  const nowKw = inverters.reduce((t, d) => t + (d.nowKw ?? 0), 0);
  const temps = inverters.map((d) => d.temperature).filter((t): t is number => t !== null);

  const columns: ColumnsType<Tagged<StationDevice>> = [
    {
      title: 'Qurilma',
      key: 'name',
      render: (_, d) => (
        <div>
          <div style={{ fontWeight: 500 }}>{d.name}</div>
          <div style={{ fontSize: 12, color: TEXT_MUTED }}>{d.model || '—'}</div>
        </div>
      ),
    },
    { title: 'Stansiya', key: 'station', sorter: (a, b) => a.stationName.localeCompare(b.stationName), render: (_, d) => <StationLink vendor={vendor} id={d.stationId} name={d.stationName} /> },
    { title: 'Turi', key: 'kind', render: (_, d) => KIND_LABEL[d.kind] },
    { title: 'Seriya raqami', dataIndex: 'sn', key: 'sn', render: (v: string | null) => v || '—' },
    {
      title: 'Holati',
      key: 'online',
      render: (_, d) =>
        d.online === null ? (
          <span style={{ color: TEXT_MUTED }}>—</span>
        ) : d.online ? (
          <StatusPill tone="ok">Onlayn</StatusPill>
        ) : (
          <StatusPill tone="off">Oflayn</StatusPill>
        ),
    },
    { title: 'Nominal (kW)', key: 'rated', align: 'right', sorter: (a, b) => (a.ratedKw ?? 0) - (b.ratedKw ?? 0), render: (_, d) => fmt(d.ratedKw, 1) },
    { title: 'Hozir (kW)', key: 'now', align: 'right', sorter: (a, b) => (a.nowKw ?? 0) - (b.nowKw ?? 0), render: (_, d) => fmt(d.nowKw, 2) },
    { title: 'Bugun (kWh)', key: 'today', align: 'right', sorter: (a, b) => (a.todayKwh ?? 0) - (b.todayKwh ?? 0), render: (_, d) => fmt(d.todayKwh, 1) },
    { title: 'Harorat (°C)', key: 'temp', align: 'right', sorter: (a, b) => (a.temperature ?? 0) - (b.temperature ?? 0), render: (_, d) => fmt(d.temperature, 1) },
    {
      title: "Oxirgi ma'lumot",
      key: 'last',
      render: (_, d) => (d.lastSeen ? <Tooltip title={dateTime(d.lastSeen)}>{agoUz(d.lastSeen)}</Tooltip> : '—'),
    },
  ];

  return (
    <>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 45%), 1fr))' }}>
        <StatTile
          icon={<ThunderboltOutlined />}
          label="Invertorlar"
          value={`${invOnline}/${inverters.length}`}
          unit="onlayn"
          color={VENDOR_COLOR[VENDOR_LABEL[vendor]]}
          hint={rated > 0 ? `Nominal jami ${fmt(rated, 1)} kW` : undefined}
        />
        <StatTile icon={<ThunderboltOutlined />} label="Invertorlar quvvati" value={fmt(nowKw, 1)} unit="kW" color="#3B82F6" />
        <StatTile
          icon={<HddOutlined />}
          label="Logger va boshqalar"
          value={devices.length - inverters.length}
          unit="ta"
          color="#8B5CF6"
          hint={`Jami qurilma: ${devices.length} ta`}
        />
        <StatTile
          icon={<BarChartOutlined />}
          label="Eng yuqori harorat"
          value={temps.length ? fmt(Math.max(...temps), 1) : '—'}
          unit={temps.length ? '°C' : undefined}
          color="#F59E0B"
        />
      </div>

      <Panel
        title="Qurilmalar"
        icon={<HddOutlined />}
        bodyPadding={0}
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Segmented
              value={kind}
              onChange={(v) => setKind(v as typeof kind)}
              options={[
                { value: 'all', label: `Hammasi ${devices.length}` },
                ...kinds.map((k) => ({ value: k, label: `${KIND_LABEL[k]} ${count(k)}` })),
              ]}
            />
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: TEXT_MUTED }} />}
              placeholder="Stansiya, SN yoki model"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: 220 }}
            />
          </div>
        }
      >
        <Table<Tagged<StationDevice>>
          rowKey={(d) => `${d.stationId}:${d.kind}:${d.sn ?? d.name}`}
          size="middle"
          columns={columns}
          dataSource={shown}
          pagination={shown.length > 30 ? { pageSize: 30, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: "Qurilmalar ro'yxati yo'q" }}
        />
      </Panel>
    </>
  );
};

/* ------------------------------------------------------------------ Alarmlar */

const SEVERITY: Record<StationAlarm['severity'], { tone: 'bad' | 'warn' | 'off'; label: string }> = {
  critical: { tone: 'bad', label: 'Jiddiy' },
  warning: { tone: 'warn', label: 'Ogohlantirish' },
  info: { tone: 'off', label: "Ma'lumot" },
};

const durationUz = (from: string, to: string | null) => {
  const minutes = Math.max(0, Math.round(((to ? Date.parse(to) : Date.now()) - Date.parse(from)) / 60000));
  if (minutes < 60) return `${minutes} daq`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} soat ${minutes % 60} daq`;
  return `${Math.floor(hours / 24)} kun`;
};

const AlarmsSection: React.FC<{ vendor: StationVendorKey; alarms: Tagged<StationAlarm>[] }> = ({ vendor, alarms }) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'closed'>('open');
  const [query, setQuery] = useState('');
  const open = alarms.filter((a) => a.active);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alarms.filter(
      (a) =>
        (filter === 'all' ? true : filter === 'open' ? a.active : !a.active) &&
        (!q || a.stationName.toLowerCase().includes(q) || a.title.toLowerCase().includes(q) || (a.deviceSn ?? '').toLowerCase().includes(q)),
    );
  }, [alarms, filter, query]);
  const weekAgo = Date.now() - 7 * 86_400_000;

  const columns: ColumnsType<Tagged<StationAlarm>> = [
    {
      title: 'Alarm',
      key: 'title',
      render: (_, a) => (
        <div style={{ maxWidth: 380 }}>
          <div style={{ fontWeight: 500 }}>{a.title}</div>
          {a.detail && <div style={{ fontSize: 12, color: TEXT_MUTED, whiteSpace: 'normal' }}>{a.detail}</div>}
        </div>
      ),
    },
    { title: 'Stansiya', key: 'station', sorter: (a, b) => a.stationName.localeCompare(b.stationName), render: (_, a) => <StationLink vendor={vendor} id={a.stationId} name={a.stationName} /> },
    { title: 'Darajasi', key: 'severity', render: (_, a) => <StatusPill tone={SEVERITY[a.severity].tone}>{SEVERITY[a.severity].label}</StatusPill> },
    {
      title: 'Holati',
      key: 'active',
      render: (_, a) => (a.active ? <StatusPill tone="bad">Ochiq</StatusPill> : <StatusPill tone="ok">Yopilgan</StatusPill>),
    },
    { title: 'Qurilma', dataIndex: 'deviceSn', key: 'sn', render: (v: string | null) => v || '—' },
    { title: 'Boshlangan', key: 'start', sorter: (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt), render: (_, a) => dateTime(a.startedAt) },
    { title: 'Tugagan', key: 'end', render: (_, a) => dateTime(a.endedAt) },
    { title: 'Davomiyligi', key: 'dur', render: (_, a) => durationUz(a.startedAt, a.endedAt) },
  ];

  return (
    <>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 45%), 1fr))' }}>
        <StatTile icon={<BellOutlined />} label="Ochiq alarmlar" value={open.length} unit="ta" color={open.length > 0 ? '#EF4444' : '#10B981'} />
        <StatTile
          icon={<BellOutlined />}
          label="Shundan jiddiy"
          value={open.filter((a) => a.severity === 'critical').length}
          unit="ta"
          color="#F59E0B"
        />
        <StatTile
          icon={<HomeOutlined />}
          label="Alarmli stansiyalar"
          value={new Set(open.map((a) => a.stationId)).size}
          unit="ta"
          color={VENDOR_COLOR[VENDOR_LABEL[vendor]]}
        />
        <StatTile
          icon={<CalendarOutlined />}
          label="Oxirgi 7 kunda"
          value={alarms.filter((a) => Date.parse(a.startedAt) >= weekAgo).length}
          unit="ta"
          color="#8B5CF6"
          hint={`90 kunda: ${alarms.length} ta`}
        />
      </div>

      <Panel
        title="Alarmlar"
        icon={<BellOutlined />}
        bodyPadding={0}
        extra={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Segmented
              value={filter}
              onChange={(v) => setFilter(v as typeof filter)}
              options={[
                { label: `Ochiq ${open.length}`, value: 'open' },
                { label: `Yopilgan ${alarms.length - open.length}`, value: 'closed' },
                { label: `Hammasi ${alarms.length}`, value: 'all' },
              ]}
            />
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: TEXT_MUTED }} />}
              placeholder="Stansiya, alarm yoki SN"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: 220 }}
            />
          </div>
        }
      >
        <Table<Tagged<StationAlarm>>
          rowKey={(a) => `${a.stationId}:${a.id}`}
          size="middle"
          columns={columns}
          dataSource={shown}
          pagination={shown.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
          scroll={{ x: 'max-content' }}
          expandable={{
            rowExpandable: (a) => !!a.advice,
            expandedRowRender: (a) => (
              <div style={{ fontSize: 13, color: '#374151', whiteSpace: 'pre-wrap', maxWidth: 820 }}>
                <strong>Tavsiya: </strong>
                {a.advice}
              </div>
            ),
          }}
          locale={{
            emptyText: (
              <div style={{ padding: 24, color: '#16A34A' }}>
                <CheckCircleFilled /> {filter === 'open' ? "Ochiq alarm yo'q" : "Alarm yo'q"}
              </div>
            ),
          }}
        />
      </Panel>
    </>
  );
};

/* ------------------------------------------------------------------ Sinxronlash */

/** Older pages that only this vendor has; kept reachable from here. */
const EXTRA_PAGES: Record<StationVendorKey, { to: string; label: string; note: string }[]> = {
  soliscloud: [
    { to: '/admin/soliscloud/stations', label: 'Stansiyalar (SolisCloud API)', note: "SolisCloud'dan jonli o'qiladi, sekinroq ochiladi" },
    { to: '/admin/soliscloud/inverters', label: 'Invertorlar (batafsil)', note: 'Har invertor uchun grafik va parametrlar' },
    { to: '/admin/soliscloud/collectors', label: 'Kollektorlar (batafsil)', note: 'Signal kuchi va diagnostika' },
    { to: '/admin/soliscloud/alarms', label: 'Alarmlar (SolisCloud API)', note: "SolisCloud'ning o'z ro'yxati" },
  ],
  hopecloud: [
    { to: '/admin/hopecloud/real-time-data', label: 'HopeCloud boshqaruvi', note: "Stansiya qo'shish, aloqa modullari, foydalanuvchilar, jonli rejim" },
  ],
  huawei: [{ to: '/admin/huawei', label: 'Huawei batafsil jadvali', note: "Har stansiya ichida qurilmalar va oxirgi o'lchovlar" }],
};

const RUN_STATUS: Record<string, { tone: 'ok' | 'warn' | 'bad'; label: string }> = {
  success: { tone: 'ok', label: 'Muvaffaqiyatli' },
  skipped: { tone: 'warn', label: 'Kvota kutilmoqda' },
  failed: { tone: 'bad', label: 'Xato' },
};

const SyncSection: React.FC<{ vendor: StationVendorKey; block: any; onSynced: () => void }> = ({ vendor, block, onSynced }) => {
  const [syncing, setSyncing] = useState(false);
  const [runs, setRuns] = useState<HuaweiSyncRun[] | null>(null);

  useEffect(() => {
    if (vendor !== 'huawei') return;
    huaweiService
      .getSyncStatus()
      .then((s) => setRuns(s.recent))
      .catch(() => setRuns([]));
  }, [vendor]);

  const syncSolis = async () => {
    try {
      setSyncing(true);
      await solisCloudService.triggerDbSync({ types: ['stations', 'inverters', 'alarms'] });
      message.success('SolisCloud sinxronlandi');
      onSynced();
    } catch (error: any) {
      message.error(error?.response?.data?.message || "Sinxronlab bo'lmadi");
    } finally {
      setSyncing(false);
    }
  };

  const asOf: string | null = block?.dataAsOf ?? null;
  const stale = !!block?.stale;

  return (
    <>
      <Panel title="Ma'lumot holati" icon={<SyncOutlined />}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          {stale ? <StatusPill tone="warn">Orqada qolgan</StatusPill> : <StatusPill tone="ok">Yangi</StatusPill>}
          <span style={{ fontSize: 14 }}>
            Oxirgi ma'lumot: <strong>{asOf ? agoUz(asOf) : '—'}</strong>
            {asOf && <span style={{ color: TEXT_MUTED }}> ({dateTime(asOf)})</span>}
          </span>
          {vendor === 'soliscloud' && (
            <Button type="primary" icon={<SyncOutlined spin={syncing} />} loading={syncing} onClick={syncSolis}>
              Hozir sinxronlash
            </Button>
          )}
        </div>
        <div style={{ marginTop: 10, fontSize: 13, color: TEXT_MUTED }}>
          {vendor === 'soliscloud' &&
            "Quvvat va energiya har 5 daqiqada, stansiya va qurilmalar ro'yxati har soatda SolisCloud'dan olinadi."}
          {vendor === 'hopecloud' && "HopeCloud ma'lumoti jadval bo'yicha olinadi; qo'lda sinxronlash pastda."}
          {vendor === 'huawei' &&
            "Huawei FusionSolar'dan ma'lumot har 10 daqiqada, alarmlar har 32 daqiqada, ro'yxatlar har 2 soatda olinadi. Qo'lda sinxronlash yo'q, chunki Huawei so'rovlar sonini cheklaydi."}
        </div>
      </Panel>

      {vendor === 'huawei' && (
        <Panel title="Oxirgi sinxronlashlar" icon={<CalendarOutlined />} bodyPadding={0}>
          <Table<HuaweiSyncRun>
            rowKey="id"
            size="middle"
            loading={runs === null}
            dataSource={(runs ?? []).slice(0, 20)}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: "Yozuv yo'q" }}
            columns={[
              { title: 'Vaqti', dataIndex: 'startedAt', render: (v: string) => dateTime(v) },
              { title: 'Ish', dataIndex: 'job' },
              {
                title: 'Natija',
                dataIndex: 'status',
                render: (v: string) => {
                  const s = RUN_STATUS[v];
                  return s ? <StatusPill tone={s.tone}>{s.label}</StatusPill> : v;
                },
              },
              { title: 'Qatorlar', dataIndex: 'rows', align: 'right' },
              { title: 'Xato', dataIndex: 'error', render: (v: string | null) => v || '—' },
            ]}
          />
        </Panel>
      )}

      {vendor === 'hopecloud' && (
        <Suspense fallback={<Loading />}>
          <HopeCloudSync />
        </Suspense>
      )}

      <Panel title="Qo'shimcha sahifalar" icon={<LinkOutlined />} bodyPadding={0}>
        {EXTRA_PAGES[vendor].map((p, i) => (
          <Link
            key={p.to}
            to={p.to}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              padding: '12px 20px',
              borderTop: i === 0 ? undefined : '1px solid #E7EAEE',
              color: '#111827',
            }}
          >
            <span style={{ fontWeight: 500 }}>{p.label}</span>
            <span style={{ fontSize: 13, color: TEXT_MUTED }}>{p.note}</span>
          </Link>
        ))}
      </Panel>
    </>
  );
};

/* ------------------------------------------------------------------ Page */

const SECTION_TITLE: Record<VendorSectionKey, string> = {
  stations: 'stansiyalar',
  devices: 'qurilmalar',
  alarms: 'alarmlar',
  sync: 'sinxronlash',
};

const VendorSection: React.FC = () => {
  const params = useParams<{ vendor: string; section: string }>();
  const { user } = useAuth();
  const vendor = isVendorKey(params.vendor) ? params.vendor : null;
  const section = isSection(params.section) ? params.section : null;

  const [block, setBlock] = useState<any>(null);
  const [fleet, setFleet] = useState<Fleet | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const needsFleet = section === 'devices' || section === 'alarms';

  const load = useCallback(async () => {
    if (!vendor || !section) return;
    try {
      setLoading(true);
      setFailed(false);
      if (needsFleet) {
        const res = await apiClient.get(ApiUrls.UNIFIED_SOLAR.VENDOR_FLEET(vendor));
        setFleet(res.data.data);
      } else {
        const res = await apiClient.get(ApiUrls.UNIFIED_SOLAR.GET_DATA);
        setBlock((res.data?.data ?? res.data)?.[vendor] ?? {});
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [vendor, section, needsFleet]);

  useEffect(() => {
    setBlock(null);
    setFleet(null);
    load();
  }, [load]);

  const rows = useMemo(() => (vendor && block ? stationRows(vendor, block) : []), [vendor, block]);

  if (!vendor || !section) return <Navigate to="/admin" replace />;
  if (section === 'sync' && user?.role === 'viewer') return <Navigate to={vendorSectionPath(vendor, 'stations')} replace />;

  const ready = needsFleet ? fleet !== null : block !== null;
  const asOf: string | null = block?.dataAsOf ?? null;

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <VendorBadge vendor={VENDOR_LABEL[vendor]} />
          <span style={{ fontSize: 13, color: TEXT_MUTED }}>
            {VENDOR_LABEL[vendor]} {SECTION_TITLE[section]}
            {section === 'stations' && asOf ? ` · yangilangan: ${agoUz(asOf)}` : ''}
          </span>
        </div>
        <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>
          Yangilash
        </Button>
      </div>

      {failed && <Failed />}
      {!ready && loading && <Loading />}
      {ready && section === 'stations' && <StationsSection vendor={vendor} rows={rows} />}
      {ready && section === 'devices' && fleet && <DevicesSection vendor={vendor} devices={fleet.devices} />}
      {ready && section === 'alarms' && fleet && <AlarmsSection vendor={vendor} alarms={fleet.alarms} />}
      {ready && section === 'sync' && <SyncSection vendor={vendor} block={block} onSynced={load} />}
    </div>
  );
};

export default VendorSection;
