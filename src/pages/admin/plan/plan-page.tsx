import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Empty, Segmented, Space, Spin, Table, Tooltip, Typography } from 'antd';
import { AimOutlined, InfoCircleOutlined, PercentageOutlined, ThunderboltOutlined, WarningOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { Panel, StatTile, StatusPill, type PillTone } from '../../../components/kit';
import { TEXT_MUTED } from '../../../theme/tokens';
import type { ColumnsType } from 'antd/es/table';
import { forecastService } from '../../../service/forecast.service';
import type { StationPlanReport } from '../../../types/forecast';
import { vendorBadge } from '../availability/provider-tag';
import PlanMonthlyChart from './plan-monthly-chart';

const { Text, Paragraph } = Typography;

const pctTone = (pct: number | null): PillTone => (pct === null ? 'off' : pct >= 90 ? 'ok' : pct >= 70 ? 'warn' : 'bad');
const PctPill = ({ value }: { value: number | null }) => (
  <StatusPill tone={pctTone(value)}>{value === null ? '—' : `${value}%`}</StatusPill>
);
/** "2026-10-15" -> "15.10", joined for a tooltip. */
const dateList = (dates?: string[]) => (dates ?? []).map((d) => `${d.slice(8, 10)}.${d.slice(5, 7)}`).join(', ');
const kwh = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2)} MWh` : `${v.toFixed(0)} kWh`);

/**
 * What each station was sold to produce (panel kWp x the promised yearly yield per kWp, spread by
 * month as in the sizing sheet) against what it actually made. The forecast does not use this
 * promise: tested on 410 station-days it was a worse daily forecast than the weather model.
 */
const PlanPage: React.FC = () => {
  const [windowDays, setWindowDays] = useState<30 | 90>(30);
  const [rows, setRows] = useState<StationPlanReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setError(null);
    forecastService
      .getPlan(windowDays)
      .then((data) => !cancelled && setRows(data))
      .catch((e) => !cancelled && setError(e?.message ?? "Yuklab bo'lmadi"));
    return () => {
      cancelled = true;
    };
  }, [windowDays]);

  const totals = useMemo(() => {
    const r = rows ?? [];
    const promised = r.reduce((a, x) => a + x.promisedKwh, 0);
    const actual = r.reduce((a, x) => a + x.actualKwh, 0);
    return {
      promised,
      actual,
      pct: promised > 0 ? (actual / promised) * 100 : null,
      under: r.filter((x) => x.workingPct !== null && x.workingPct < 70).length,
    };
  }, [rows]);

  const columns: ColumnsType<StationPlanReport> = [
    {
      title: 'Stansiya',
      dataIndex: 'stationName',
      render: (name: string | null, r) => (
        <Space direction="vertical" size={0}>
          {r.provider === 'fsolar' ? (
            <Text strong>{name ?? r.stationId}</Text>
          ) : (
            <Link to={`/admin/stations/${r.provider}/${r.stationId}`} style={{ fontWeight: 600, color: '#111827' }}>
              {name ?? r.stationId}
            </Link>
          )}
          {vendorBadge(r.provider)}
        </Space>
      ),
    },
    {
      title: 'Panel',
      dataIndex: 'kwp',
      align: 'right',
      render: (v: number) => `${v} kWp`,
    },
    {
      title: "Va'da",
      dataIndex: 'yieldKwhPerKwp',
      align: 'right',
      render: (v: number, r) => (
        <Tooltip
          title={
            `Yiliga ${kwh(r.yearlyPromiseKwh)}` +
            (r.yieldIsDefault ? ". Jadvalda ko'rsatilmagan, odatiy 1400 olindi" : '') +
            (r.ownMonthly ? `. Oylar bo'yicha reja: ${r.planSource ?? 'PVsyst'}` : '') +
            (r.startDate ? `. ${r.startDate} dan ishga tushgan, undan oldin reja yo'q` : '')
          }
        >
          <Space direction="vertical" size={0}>
            <span>
              {v} kWh/kWp{r.yieldIsDefault ? '*' : ''}
            </span>
            {r.ownMonthly && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                PVsyst
              </Text>
            )}
          </Space>
        </Tooltip>
      ),
    },
    {
      title: 'Reja (davr)',
      dataIndex: 'promisedKwh',
      align: 'right',
      render: (v: number) => kwh(v),
    },
    {
      title: 'Haqiqiy',
      dataIndex: 'actualKwh',
      align: 'right',
      render: (v: number, r) =>
        r.actualSource === 'counters' ? (
          <Tooltip title="Invertor hisoblagichining shu davrdagi o'sishi (vendor saytidagi Total Yield farqi)">
            <span>{kwh(v)}</span>
          </Tooltip>
        ) : (
          kwh(v)
        ),
    },
    {
      title: (
        <Tooltip title="Haqiqiy / reja, hamma kunlar hisobga olingan">
          <span>Bajarilishi</span>
        </Tooltip>
      ),
      dataIndex: 'deliveredPct',
      align: 'right',
      sorter: (a, b) => (a.deliveredPct ?? 999) - (b.deliveredPct ?? 999),
      render: (v: number | null) => <PctPill value={v} />,
    },
    {
      title: (
        <Tooltip title="Faqat stansiya ishlagan kunlar: ishlaganda va'da qilinganini beryaptimi">
          <span>Ishlagan kunlarda</span>
        </Tooltip>
      ),
      dataIndex: 'workingPct',
      align: 'right',
      defaultSortOrder: 'ascend',
      sorter: (a, b) => (a.workingPct ?? 999) - (b.workingPct ?? 999),
      render: (v: number | null) => <PctPill value={v} />,
    },
    {
      title: (
        <Tooltip title="Stansiya shu kuni boshqa stansiyalar bergan kWh/kWp ning choragidan kam bergan kunlar (bulutli kun buzilish hisoblanmaydi), yoki vendor 0 ko'rsatgan va invertor hisoblagichi ham o'smagan kunlar">
          <span>Buzilish kunlari</span>
        </Tooltip>
      ),
      dataIndex: 'breakdownDays',
      align: 'right',
      render: (v: number, r) =>
        v > 0 ? (
          <StatusPill tone="bad" tooltip={dateList(r.breakdownDates)}>
            {v} / {r.days}
          </StatusPill>
        ) : (
          <Text type="secondary">0 / {r.days}</Text>
        ),
    },
    {
      title: (
        <Tooltip title="Vendor sayti 0 kWh yoki ma'lumot yo'q deb ko'rsatgan, lekin invertor hisoblagichi o'sgan kunlar: stansiya ishlagan, ma'lumot yuboruvchi (datalogger) aloqasi uzilgan">
          <span>Aloqa uzilgan kunlar</span>
        </Tooltip>
      ),
      dataIndex: 'silentDays',
      align: 'right',
      render: (v: number | undefined, r) =>
        v ? (
          <StatusPill tone="warn" tooltip={dateList(r.silentDates)}>
            {v}
          </StatusPill>
        ) : r.noDataDays ? (
          <StatusPill tone="off" tooltip={dateList(r.noDataDates)}>
            {r.noDataDays} kun noma'lum
          </StatusPill>
        ) : (
          <Text type="secondary">0</Text>
        ),
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gap: 16,
        gridTemplateColumns: 'minmax(0, 1fr)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <Text type="secondary">O'rnatishda va'da qilingan ishlab chiqarish va stansiya haqiqatda bergani</Text>
        <Segmented
          value={windowDays}
          onChange={(v) => setWindowDays(v as 30 | 90)}
          options={[
            { label: '30 kun', value: 30 },
            { label: '90 kun', value: 90 },
          ]}
        />
      </div>

      {error && <Alert type="error" showIcon message={error} />}

      <Spin spinning={rows === null && !error}>
        <div
          style={{
            display: 'grid',
            gap: 12,
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          }}
        >
          <StatTile icon={<AimOutlined />} label="Reja" color="#6B7280" value={kwh(totals.promised)} hint={`oxirgi ${windowDays} kun`} />
          <StatTile
            icon={<ThunderboltOutlined />}
            label="Haqiqiy"
            color="#3B82F6"
            value={kwh(totals.actual)}
            hint={`oxirgi ${windowDays} kun`}
          />
          <StatTile
            icon={<PercentageOutlined />}
            label="Bajarilishi"
            color={totals.pct === null ? '#6B7280' : totals.pct >= 90 ? '#22C55E' : totals.pct >= 70 ? '#F59E0B' : '#EF4444'}
            value={totals.pct === null ? '—' : totals.pct.toFixed(1)}
            unit={totals.pct === null ? undefined : '%'}
            hint="haqiqiy / reja"
          />
          <StatTile
            icon={<WarningOutlined />}
            label="70% dan past"
            color={totals.under ? '#EF4444' : '#22C55E'}
            value={totals.under}
            unit="ta stansiya"
            hint="ishlagan kunlarda ham"
          />
        </div>

        <div style={{ marginTop: 16 }}>
          <PlanMonthlyChart />
        </div>

        <Panel title="Stansiyalar" bodyPadding={0} style={{ marginTop: 16, overflow: 'hidden' }}>
          {rows && rows.length === 0 ? (
            <Empty style={{ padding: 32 }} description="Rejasi kiritilgan stansiya yo'q" />
          ) : (
            <Table<StationPlanReport>
              rowKey={(r) => `${r.provider}:${r.stationId}`}
              columns={columns}
              dataSource={rows ?? []}
              pagination={false}
              scroll={{ x: 900 }}
            />
          )}
        </Panel>
      </Spin>

      <Panel title="Qanday hisoblanadi" icon={<InfoCircleOutlined />} bodyPadding="14px 20px">
        <Paragraph style={{ fontSize: 13, margin: 0, color: TEXT_MUTED }}>
          Reja: panel quvvati (kWp) × o'rnatishda va'da qilingan yillik ishlab chiqarish (kWh/kWp), oylarga JAFA'ning hisob jadvalidagi
          ulush bo'yicha taqsimlangan (iyulda eng ko'p, dekabrda eng kam). Ma'lumot: Status_V 2.0.xlsx. "PVsyst" belgili stansiyada reja
          o'zining PVsyst hisobidagi oyma-oy kWh; ishga tushgan oyi ishlagan kunlariga qarab bo'linadi (masalan, Sho'rchi Don 15-noyabrdan:
          noyabr rejasi 30 kundan 16 kuni). Kunlar vendorning o'z kunlik hisobotidan olinadi va har kuni qayta yuklanadi, shuning uchun
          bizning tizimimiz ishlamagan kunlar (masalan, 16–18 oktabr) ham to'ldiriladi. SolisCloud'da davrning ishlab chiqarishi invertor
          hisoblagichidan olinadi: vendor kunlik hisoboti datalogger aloqasi uzilgan kunlarni 0 ko'rsatadi, hisoblagich esa o'sha kunlarda
          ham ishlab chiqarilganini hisoblaydi. Shunday kunlar "Aloqa uzilgan" deb sanaladi, buzilish emas. Buzilish kuni: stansiya shu kuni
          boshqa stansiyalar bergan kWh/kWp ning choragidan kam bergan kun, shuning uchun hammaga bir xil ta'sir qilgan bulutli kun buzilish
          hisoblanmaydi. "Ishlagan kunlarda" ustuni buzilish kunlarini chiqarib tashlaydi: u stansiya ishlaganda va'da qilinganini
          beryaptimi, degan savolga javob. 70% dan past bo'lsa, panellar, string yoki invertor sozlamasini joyida tekshirish kerak. Bu reja
          prognozga qo'shilmagan: sinovda u kunlik prognoz sifatida ob-havo modelidan ancha yomon chiqdi.
        </Paragraph>
      </Panel>
    </div>
  );
};

export default PlanPage;
