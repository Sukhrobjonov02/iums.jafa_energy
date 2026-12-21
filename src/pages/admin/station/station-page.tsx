import React, { useMemo, useState } from 'react';
import { Alert, Button, DatePicker, Empty, Result, Segmented, Skeleton, Spin, Table, Tabs, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  ClusterOutlined,
  ExportOutlined,
  FieldTimeOutlined,
  LeftOutlined,
  ReloadOutlined,
  RightOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate, useParams } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts';
import { Panel, StatTile, StatusPill, VendorBadge } from '../../../components/kit';
import { agoUz } from '../../../components/kit/time';
import {
  VENDOR_LABEL,
  isVendorKey,
  stationDetailService,
  type StationAlarm,
  type StationDevice,
  type StationHeader,
  type StationVendorKey,
} from '../../../service/station-detail.service';
import { CHART_ENERGY, CHART_POWER, HAIRLINE, TEXT_MUTED } from '../../../theme/tokens';

/** The plants are in Uzbekistan; times are shown in its zone whatever the browser's is. */
const SITE_OFFSET_MS = 5 * 3_600_000;
const siteTime = (iso: string) => new Date(Date.parse(iso) + SITE_OFFSET_MS).toISOString();
const hhmm = (iso: string) => siteTime(iso).slice(11, 16);
const dateTime = (iso: string | null) => (iso ? siteTime(iso).slice(0, 16).replace('T', ' ') : '—');
const siteToday = () => dayjs(siteTime(new Date().toISOString()).slice(0, 10));

const fmt = (n: number | null | undefined, digits = 1) =>
  n === null || n === undefined
    ? '—'
    : n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(',', '.');

/** Energy reads better in MWh once it passes 10 000 kWh. */
const energy = (kwh: number): { value: string; unit: string } =>
  kwh >= 10_000 ? { value: fmt(kwh / 1000, 2), unit: 'MWh' } : { value: fmt(kwh, 1), unit: 'kWh' };

/** The vendor's own page for this plant, for what the shared page does not show. */
const vendorPath = (vendor: StationVendorKey, id: string) =>
  vendor === 'soliscloud'
    ? `/admin/soliscloud/stations/${id}`
    : vendor === 'hopecloud'
      ? '/admin/hopecloud/real-time-data'
      : '/admin/huawei';

/** Previous / next around a picker, the stepper Deye puts on every chart. */
const Stepper: React.FC<{
  value: Dayjs;
  onChange: (v: Dayjs) => void;
  unit: 'day' | 'month';
}> = ({ value, onChange, unit }) => {
  const atEnd = !value.isBefore(siteToday(), unit);
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
      <Button type="text" size="small" icon={<LeftOutlined />} aria-label="Oldingi" onClick={() => onChange(value.subtract(1, unit))} />
      <DatePicker
        size="small"
        picker={unit === 'month' ? 'month' : 'date'}
        value={value}
        allowClear={false}
        variant="filled"
        format={unit === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD'}
        disabledDate={(d) => d.isAfter(siteToday(), unit)}
        onChange={(v) => v && onChange(v)}
        style={{ width: unit === 'month' ? 104 : 128 }}
      />
      <Button type="text" size="small" icon={<RightOutlined />} aria-label="Keyingi" disabled={atEnd} onClick={() => onChange(value.add(1, unit))} />
    </div>
  );
};

const ChartState: React.FC<{ loading: boolean; error: boolean; empty: boolean; emptyText: string; children: React.ReactNode }> = ({
  loading,
  error,
  empty,
  emptyText,
  children,
}) => (
  <div style={{ height: 280, position: 'relative' }}>
    {loading ? (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
        <Spin />
      </div>
    ) : error ? (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Grafikni yuklab bo'lmadi" />
      </div>
    ) : empty ? (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
      </div>
    ) : (
      children
    )}
  </div>
);

const PowerChart: React.FC<{ vendor: StationVendorKey; id: string }> = ({ vendor, id }) => {
  const [day, setDay] = useState<Dayjs>(siteToday);
  const date = day.format('YYYY-MM-DD');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['station-power', vendor, id, date],
    queryFn: () => stationDetailService.power(vendor, id, date),
  });
  const points = useMemo(() => (data ?? []).map((p) => ({ time: hhmm(p.t), kw: p.kw })), [data]);
  const peak = points.reduce((m, p) => Math.max(m, p.kw), 0);
  return (
    <Panel
      title="Quvvat grafigi"
      icon={<ThunderboltOutlined />}
      extra={<Stepper value={day} onChange={setDay} unit="day" />}
      style={{ height: '100%' }}
    >
      <div style={{ fontSize: 12, color: TEXT_MUTED, marginBottom: 8 }}>
        {points.length ? `Kunning eng yuqori quvvati: ${fmt(peak, 2)} kW` : '\u00A0'}
      </div>
      <ChartState loading={isLoading} error={isError} empty={!points.length} emptyText="Bu kun uchun o'lchov yo'q">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART_POWER} stopOpacity={0.18} />
                <stop offset="100%" stopColor={CHART_POWER} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#EEF1F4" vertical={false} />
            <XAxis dataKey="time" tick={{ fontSize: 11, fill: TEXT_MUTED }} tickLine={false} axisLine={{ stroke: HAIRLINE }} minTickGap={40} />
            <YAxis tick={{ fontSize: 11, fill: TEXT_MUTED }} tickLine={false} axisLine={false} unit=" kW" width={64} />
            <ChartTooltip formatter={(v) => [`${fmt(Number(v), 2)} kW`, 'Quvvat']} labelFormatter={(l) => `Soat ${l}`} />
            <Area type="monotone" dataKey="kw" stroke={CHART_POWER} strokeWidth={2} fill="url(#powerFill)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartState>
    </Panel>
  );
};

const DailyChart: React.FC<{ vendor: StationVendorKey; id: string; kwp: number | null }> = ({ vendor, id, kwp }) => {
  const [month, setMonth] = useState<Dayjs>(() => siteToday().startOf('month'));
  const ym = month.format('YYYY-MM');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['station-daily', vendor, id, ym],
    queryFn: () => stationDetailService.daily(vendor, id, ym),
  });
  // Every day of the month has its place on the axis, with or without a figure.
  const bars = useMemo(() => {
    const byDay = new Map((data ?? []).map((d) => [d.day, d.kwh]));
    return Array.from({ length: month.daysInMonth() }, (_, i) => {
      const day = month.date(i + 1).format('YYYY-MM-DD');
      return { d: String(i + 1), kwh: byDay.get(day) ?? null };
    });
  }, [data, month]);
  const total = (data ?? []).reduce((acc, d) => acc + d.kwh, 0);
  return (
    <Panel
      title="Kunlik ishlab chiqarish"
      icon={<CalendarOutlined />}
      extra={<Stepper value={month} onChange={(v) => setMonth(v.startOf('month'))} unit="month" />}
      style={{ height: '100%' }}
    >
      <div style={{ fontSize: 12, color: TEXT_MUTED, marginBottom: 8 }}>
        {data?.length
          ? `Oy bo'yicha jami: ${fmt(total, 0)} kWh${kwp ? ` · ${fmt(total / kwp, 1)} kWh/kWp` : ''}`
          : '\u00A0'}
      </div>
      <ChartState loading={isLoading} error={isError} empty={!data?.length} emptyText="Bu oy uchun ma'lumot yo'q">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bars} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="#EEF1F4" vertical={false} />
            <XAxis dataKey="d" tick={{ fontSize: 11, fill: TEXT_MUTED }} tickLine={false} axisLine={{ stroke: HAIRLINE }} interval={1} />
            <YAxis tick={{ fontSize: 11, fill: TEXT_MUTED }} tickLine={false} axisLine={false} width={64} unit=" kWh" />
            <ChartTooltip
              cursor={{ fill: '#F3F4F6' }}
              formatter={(v) => [`${fmt(Number(v), 1)} kWh`, 'Ishlab chiqarildi']}
              labelFormatter={(l) => `${ym}-${String(l).padStart(2, '0')}`}
            />
            <Bar dataKey="kwh" fill={CHART_ENERGY} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </ChartState>
    </Panel>
  );
};

const KIND_LABEL: Record<StationDevice['kind'], string> = {
  inverter: 'Invertor',
  logger: 'Logger',
  meter: 'Hisoblagich',
  other: 'Boshqa',
};

const DevicesTab: React.FC<{ devices: StationDevice[] }> = ({ devices }) => {
  const columns: ColumnsType<StationDevice> = [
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
    { title: 'Nominal (kW)', key: 'rated', align: 'right', render: (_, d) => fmt(d.ratedKw, 1) },
    { title: 'Hozir (kW)', key: 'now', align: 'right', render: (_, d) => fmt(d.nowKw, 2) },
    { title: 'Bugun (kWh)', key: 'today', align: 'right', render: (_, d) => fmt(d.todayKwh, 1) },
    { title: 'Harorat (°C)', key: 'temp', align: 'right', render: (_, d) => fmt(d.temperature, 1) },
    {
      title: "Oxirgi ma'lumot",
      key: 'last',
      render: (_, d) => (d.lastSeen ? <Tooltip title={dateTime(d.lastSeen)}>{agoUz(d.lastSeen)}</Tooltip> : '—'),
    },
  ];
  return (
    <Panel bodyPadding={0}>
      <Table<StationDevice>
        rowKey={(d) => `${d.kind}:${d.sn ?? d.name}`}
        size="middle"
        columns={columns}
        dataSource={devices}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: "Qurilmalar ro'yxati yo'q" }}
      />
    </Panel>
  );
};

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

const AlarmsTab: React.FC<{ alarms: StationAlarm[] }> = ({ alarms }) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'closed'>('all');
  const open = alarms.filter((a) => a.active).length;
  const shown = alarms.filter((a) => (filter === 'all' ? true : filter === 'open' ? a.active : !a.active));
  const columns: ColumnsType<StationAlarm> = [
    {
      title: 'Alarm',
      key: 'title',
      render: (_, a) => (
        <div style={{ maxWidth: 420 }}>
          <div style={{ fontWeight: 500 }}>{a.title}</div>
          {a.detail && <div style={{ fontSize: 12, color: TEXT_MUTED, whiteSpace: 'normal' }}>{a.detail}</div>}
        </div>
      ),
    },
    { title: 'Darajasi', key: 'severity', render: (_, a) => <StatusPill tone={SEVERITY[a.severity].tone}>{SEVERITY[a.severity].label}</StatusPill> },
    {
      title: 'Holati',
      key: 'active',
      render: (_, a) => (a.active ? <StatusPill tone="bad">Ochiq</StatusPill> : <StatusPill tone="ok">Yopilgan</StatusPill>),
    },
    { title: 'Qurilma', dataIndex: 'deviceSn', key: 'sn', render: (v: string | null) => v || '—' },
    { title: 'Boshlangan', key: 'start', render: (_, a) => dateTime(a.startedAt) },
    { title: 'Tugagan', key: 'end', render: (_, a) => dateTime(a.endedAt) },
    { title: 'Davomiyligi', key: 'dur', render: (_, a) => durationUz(a.startedAt, a.endedAt) },
  ];
  return (
    <Panel
      bodyPadding={0}
      title={
        <Segmented
          value={filter}
          onChange={(v) => setFilter(v as typeof filter)}
          options={[
            { label: `Hammasi ${alarms.length}`, value: 'all' },
            { label: `Ochiq ${open}`, value: 'open' },
            { label: `Yopilgan ${alarms.length - open}`, value: 'closed' },
          ]}
        />
      }
      extra={<span style={{ fontSize: 12, color: TEXT_MUTED }}>Ochiq alarmlar va oxirgi 90 kun</span>}
    >
      <Table<StationAlarm>
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={shown}
        pagination={shown.length > 20 ? { pageSize: 20, showSizeChanger: false } : false}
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
              <CheckCircleFilled /> Alarm yo'q
            </div>
          ),
        }}
      />
    </Panel>
  );
};

const InfoTab: React.FC<{ station: StationHeader; onVendor: () => void }> = ({ station, onVendor }) => {
  const rows: [string, React.ReactNode][] = [
    ['Nomi', station.name],
    ['Vendor platforma', <VendorBadge key="v" vendor={VENDOR_LABEL[station.vendor]} />],
    ['Vendor ID', station.id],
    ['Manzil', station.address || '—'],
    [
      'Koordinatalar',
      station.latitude !== null && station.longitude !== null ? (
        <a
          key="m"
          href={`https://www.google.com/maps?q=${station.latitude},${station.longitude}`}
          target="_blank"
          rel="noreferrer"
        >
          {station.latitude.toFixed(5)}, {station.longitude.toFixed(5)}
        </a>
      ) : (
        '—'
      ),
    ],
    ["O'rnatilgan quvvat", station.kwp ? `${fmt(station.kwp, station.kwp % 1 ? 2 : 0)} kWp` : '—'],
    ["Oxirgi ma'lumot", dateTime(station.lastUpdate)],
  ];
  return (
    <Panel
      title="Stansiya ma'lumoti"
      extra={
        <Button icon={<ExportOutlined />} onClick={onVendor}>
          {VENDOR_LABEL[station.vendor]} sahifasida ochish
        </Button>
      }
    >
      <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 220px) 1fr', rowGap: 12, margin: 0 }}>
        {rows.map(([label, value]) => (
          <React.Fragment key={label}>
            <dt style={{ color: TEXT_MUTED }}>{label}</dt>
            <dd style={{ margin: 0, color: '#111827', wordBreak: 'break-word' }}>{value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </Panel>
  );
};

/**
 * One plant, the same page whichever vendor it reports through (after Deye Cloud's plant
 * page): a header with the plant's state, then Umumiy (figures, the day's power, the month's
 * energy), Qurilmalar, Alarmlar and Ma'lumot.
 */
const StationPage: React.FC = () => {
  const { vendor, id } = useParams<{ vendor: string; id: string }>();
  const navigate = useNavigate();
  const valid = isVendorKey(vendor) && !!id;
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['station-overview', vendor, id],
    queryFn: () => stationDetailService.overview(vendor as StationVendorKey, id as string),
    enabled: valid,
    refetchInterval: 5 * 60 * 1000,
    retry: (count, err: any) => err?.response?.status !== 404 && count < 2,
  });
  const [tab, setTab] = useState('overview');

  if (!valid || (isError && (error as any)?.response?.status === 404)) {
    return (
      <Result
        status="404"
        title="Stansiya topilmadi"
        subTitle="Bunday stansiya yo'q yoki u sizga biriktirilmagan."
        extra={<Button type="primary" onClick={() => navigate('/admin')}>Bosh sahifaga</Button>}
      />
    );
  }
  if (isLoading) return <Skeleton active paragraph={{ rows: 12 }} />;
  if (isError || !data) {
    return (
      <Alert
        type="error"
        showIcon
        message="Stansiya ma'lumotini yuklab bo'lmadi"
        action={<Button onClick={() => refetch()}>Qayta urinish</Button>}
      />
    );
  }

  const { station, devices, alarms } = data;
  const v = station.vendor;
  const inverters = devices.filter((d) => d.kind === 'inverter');
  const invertersOnline = inverters.filter((d) => d.online).length;
  const knowsInverterState = inverters.some((d) => d.online !== null);
  const month = energy(station.monthKwh);
  const year = energy(station.yearKwh);
  const total = energy(station.totalKwh);

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {/* Plant header */}
      <div
        style={{
          background: '#fff',
          border: `1px solid ${HAIRLINE}`,
          borderRadius: 12,
          padding: '14px 20px 0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <Button type="text" icon={<ArrowLeftOutlined />} aria-label="Orqaga" onClick={() => navigate('/admin')} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#111827' }}>{station.name}</h1>
              <VendorBadge vendor={VENDOR_LABEL[v]} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 6, fontSize: 13, color: TEXT_MUTED }}>
              {station.online ? <StatusPill tone="ok">Onlayn</StatusPill> : <StatusPill tone="off">Oflayn</StatusPill>}
              {station.kwp && <strong style={{ color: '#111827' }}>{fmt(station.kwp, station.kwp % 1 ? 1 : 0)} kWp</strong>}
              {inverters.length > 0 && (
                <span>
                  {knowsInverterState ? `Invertor ${invertersOnline}/${inverters.length} onlayn` : `${inverters.length} ta invertor`}
                </span>
              )}
              {station.openAlarms > 0 && <StatusPill tone="bad">{station.openAlarms} ta ochiq alarm</StatusPill>}
              <span>Oxirgi ma'lumot: {agoUz(station.lastUpdate)}</span>
            </div>
            {station.address && <div style={{ marginTop: 4, fontSize: 12, color: TEXT_MUTED }}>{station.address}</div>}
          </div>
          <Button icon={<ReloadOutlined />} loading={isFetching} onClick={() => refetch()}>
            Yangilash
          </Button>
        </div>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          style={{ marginTop: 6, marginBottom: -1 }}
          tabBarStyle={{ marginBottom: 0 }}
          items={[
            { key: 'overview', label: 'Umumiy' },
            { key: 'devices', label: `Qurilmalar ${devices.length}` },
            { key: 'alarms', label: station.openAlarms > 0 ? `Alarmlar ${station.openAlarms}` : 'Alarmlar' },
            { key: 'info', label: "Ma'lumot" },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 45%), 1fr))' }}>
            <StatTile icon={<ThunderboltOutlined />} label="Hozirgi quvvat" value={fmt(station.nowKw, 2)} unit="kW" color="#3B82F6"
              hint={station.kwp ? `Quvvatning ${fmt((station.nowKw / station.kwp) * 100, 0)}%` : undefined} />
            <StatTile icon={<FieldTimeOutlined />} label="Bugun" value={fmt(station.todayKwh, 1)} unit="kWh" color="#06B6D4"
              hint={station.kwp ? `${fmt(station.todayKwh / station.kwp, 2)} kWh/kWp` : undefined} />
            <StatTile icon={<CalendarOutlined />} label="Shu oy" value={month.value} unit={month.unit} color="#10B981" />
            <StatTile icon={<CalendarOutlined />} label="Shu yil" value={year.value} unit={year.unit} color="#8B5CF6" />
            <StatTile icon={<ClusterOutlined />} label="Jami" value={total.value} unit={total.unit} color="#F59E0B" />
          </div>
          <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(420px, 100%), 1fr))' }}>
            <PowerChart vendor={v} id={station.id} />
            <DailyChart vendor={v} id={station.id} kwp={station.kwp} />
          </div>
        </>
      )}
      {tab === 'devices' && <DevicesTab devices={devices} />}
      {tab === 'alarms' && <AlarmsTab alarms={alarms} />}
      {tab === 'info' && <InfoTab station={station} onVendor={() => navigate(vendorPath(v, station.id))} />}
    </div>
  );
};

export default StationPage;
