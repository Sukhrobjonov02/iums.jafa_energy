import React, { useEffect, useMemo, useState } from 'react';
import { Empty, Segmented, Spin, Tooltip } from 'antd';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CloudOutlined, DollarOutlined, FieldTimeOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Panel, StatTile, StatusPill } from '../kit';
import { CHART_ENERGY, CHART_FORECAST, TEXT_MUTED } from '../../theme/tokens';
import dayjs from 'dayjs';
import forecastService from '../../service/forecast.service';
import type { ForecastDay, ForecastHistoryDay, ForecastSummary } from '../../types/forecast';
import { formatKwh, formatUzs, formatUzsShort } from '../../helpers/currency';


/** WMO weather codes, grouped to the handful of words that matter for a solar day. */
const weatherLabel = (code?: number): string => {
  if (code === undefined || code === null) return '';
  if (code === 0) return 'Ochiq';
  if (code <= 2) return 'Kam bulut';
  if (code === 3) return 'Bulutli';
  if (code <= 48) return 'Tuman';
  if (code <= 67) return 'Yomg\'ir';
  if (code <= 77) return 'Qor';
  if (code <= 82) return 'Jala';
  return 'Momaqaldiroq';
};

interface ForecastCardProps {
  /** Compact drops the chart, for the narrow mobile monitor page. */
  compact?: boolean;
}

const ForecastCard: React.FC<ForecastCardProps> = ({ compact = false }) => {
  const [summary, setSummary] = useState<ForecastSummary | null>(null);
  const [history, setHistory] = useState<ForecastHistoryDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [days, setDays] = useState<7 | 15>(7);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    forecastService
      .getSummary()
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Past days are fetched separately and allowed to fail on their own: the forecast itself is
  // useful without them, and this section is empty for the first day after the feature ships.
  useEffect(() => {
    let cancelled = false;
    forecastService
      .getHistory(30)
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const historyData = useMemo(
    () =>
      history.map((d) => ({
        kun: dayjs(d.date).format('DD MMM'),
        Bashorat: Math.round(d.predictedKwh),
        Haqiqiy: Math.round(d.actualKwh),
        xato: d.errorPct,
        stansiya: d.stations,
      })),
    [history],
  );

  const totals = summary ? (days === 7 ? summary.next7 : summary.next15) : null;

  const chartData = useMemo(() => {
    if (!summary) return [];
    return summary.perDay.slice(0, days).map((d: ForecastDay) => ({
      kun: dayjs(d.date).format('DD MMM'),
      kWh: Math.round(d.predictedKwh ?? 0),
      somm: Math.round(d.predictedRevenueUzs ?? 0),
      obHavo: weatherLabel(d.weatherCode),
      harorat: d.tempMax,
      ishonch: d.confidence,
    }));
  }, [summary, days]);

  const header = "Ob-havo bo'yicha prognoz";

  // Two different numbers, and the card must not blur them. mapePct is how far yesterday's
  // forecast for today actually landed from the truth; it only exists once a forecast has
  // been scored against a finished day. modelErrorPct is what the formula gets wrong with
  // the weather known exactly, so it is available at once and is the floor for the other.
  const acc = summary?.accuracy;
  const accuracyTag = !acc ? null : acc.measuredDays > 0 && acc.mapePct !== null ? (
    <Tooltip
      title={
        `Oxirgi ${acc.windowDays} kunda ${acc.measuredDays} ta kun tekshirildi, stansiya ishlagan kunlar bo'yicha. ` +
        (acc.breakdownPoints
          ? `${acc.breakdownPoints} ta stansiya-kun buzilish sababli hisobga olinmadi (stansiya va'da qilinganining ` +
            `choragidan kam bergan; buni ob-havo prognozi oldindan bila olmaydi)` +
            (acc.mapeAllPct !== null && acc.mapeAllPct !== undefined ? `, ular bilan xato ${acc.mapeAllPct}%` : '') +
            '. '
          : '') +
        `O'rtacha ${acc.biasPct !== null && acc.biasPct > 0 ? 'yuqori' : 'past'} bashorat: ` +
        `${acc.biasPct !== null ? Math.abs(acc.biasPct).toFixed(1) : '-'}%.` +
        (acc.modelErrorPct !== null ? ` Formulaning o'z xatosi ${acc.modelErrorPct}%.` : '')
      }
    >
      <span>
        <StatusPill tone={acc.mapePct <= 10 ? 'ok' : acc.mapePct <= 20 ? 'warn' : 'bad'}>O'rtacha xato {acc.mapePct}%</StatusPill>
      </span>
    </Tooltip>
  ) : (
    <Tooltip
      title={
        "Prognoz aniqligi u tekshiriladigan kun kelgandan keyin o'lchanadi, ya'ni ertadan boshlab to'planadi." +
        (acc.modelErrorPct !== null
          ? ` Hozircha faqat formulaning o'z xatosi ma'lum: ob-havo aniq bo'lganda ham u ${acc.modelErrorPct}% atrofida adashadi.`
          : '')
      }
    >
      <span>{acc.modelErrorPct !== null ? `formula xatosi ${acc.modelErrorPct}%` : "aniqlik hali o'lchanmagan"}</span>
    </Tooltip>
  );

  if (loading) {
    return (
      <Panel title={header} icon={<CloudOutlined />}>
        <div style={{ textAlign: 'center', padding: '32px 0' }}>
          <Spin />
        </div>
      </Panel>
    );
  }

  if (failed || !summary || summary.stations === 0 || summary.perDay.length === 0) {
    return (
      <Panel title={header} icon={<CloudOutlined />}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            failed
              ? 'Prognozni olishda xato. Keyinroq urinib ko\'ring.'
              : 'Prognoz hali hisoblanmagan. U har kuni soat 5:00 va 17:00 da yangilanadi.'
          }
        />
      </Panel>
    );
  }

  return (
    <Panel
      title={header}
      icon={<CloudOutlined />}
      extra={
        <Segmented
          value={days}
          onChange={(v) => setDays(v as 7 | 15)}
          options={[
            { label: '7 kun', value: 7 },
            { label: '15 kun', value: 15 },
          ]}
        />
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
        <StatTile icon={<ThunderboltOutlined />} color={CHART_FORECAST} label={`${days} kunda ishlab chiqarish`} value={formatKwh(totals?.kwh)} />
        {/* Shortened so the figure holds a 15-day total; the exact one is a hover away. */}
        <Tooltip title={formatUzs(totals?.revenueUzs)}>
          <div>
            <StatTile icon={<DollarOutlined />} color={CHART_ENERGY} label={`${days} kunda daromad`} value={formatUzsShort(totals?.revenueUzs)} />
          </div>
        </Tooltip>
        <StatTile icon={<FieldTimeOutlined />} color="#3B82F6" label="Kuniga o'rtacha" value={formatKwh((totals?.kwh ?? 0) / Math.max(1, totals?.days ?? 1))} />
      </div>

      <div style={{ marginTop: 12, display: 'flex', gap: '4px 16px', flexWrap: 'wrap', fontSize: 13, color: TEXT_MUTED }}>
        <span>{summary.stations} ta stansiya</span>
        {summary.issuedAt && <span>hisoblangan: {dayjs(summary.issuedAt).format('DD.MM HH:mm')}</span>}
        {accuracyTag}
        {days === 15 && <span>8-15 kun aniqligi pastroq</span>}
        {summary.coordinatesApproximate && (
          <Tooltip title="Stansiyalarning aniq koordinatasi kiritilmagan, Toshkent markazi olingan.">
            <span>koordinata taxminiy</span>
          </Tooltip>
        )}
        {summary.anyDefaultRatio && (
          <Tooltip title="Stansiyaning o'z tarixi yetarli bo'lsa, koeffitsiyent uning haqiqiy ishlab chiqarishidan o'lchanadi. Yetarli bo'lmaganda sozlamadagi qiymat olinadi va bu raqam haqiqatdan farq qilishi mumkin.">
            <span>ba'zi stansiyalarda taxminiy koeffitsiyent</span>
          </Tooltip>
        )}
      </div>

      {!compact && (
        <div style={{ marginTop: 18, height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#F0F0F0" vertical={false} />
              <XAxis dataKey="kun" tick={{ fontSize: 12, fill: TEXT_MUTED }} axisLine={false} tickLine={false} />
              {/* Bare numbers on the axis: the unit is in the tooltip and the tile above,
                  and a " kWh" suffix on every tick wraps the labels onto two lines. */}
              <YAxis tick={{ fontSize: 12, fill: TEXT_MUTED }} axisLine={false} tickLine={false} width={46} tickFormatter={(v: number) => String(Math.round(v))} />
              <ChartTooltip
                formatter={(value: any, name: string) =>
                  name === 'kWh' ? [`${value} kWh`, 'Ishlab chiqarish'] : [value, name]
                }
                labelFormatter={(label: string) => {
                  const row = chartData.find((r) => r.kun === label);
                  return row ? `${label} - ${row.obHavo}, ${row.harorat ?? '-'} C` : label;
                }}
              />
              <Bar dataKey="kWh" fill={CHART_FORECAST} radius={[3, 3, 0, 0]} maxBarSize={56} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* What the forecast promised for days that have since finished, beside what actually
          happened. The single average-error tag says how far out the model is; this says on which
          days and in which direction, which is the part someone can act on. */}
      {!compact && historyData.length > 0 && (
        <div style={{ marginTop: 22 }}>
          <div style={{ marginBottom: 8, fontWeight: 600 }}>O'tgan {historyData.length} kun: bashorat va haqiqat</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historyData} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#F0F0F0" vertical={false} />
                <XAxis dataKey="kun" tick={{ fontSize: 12, fill: TEXT_MUTED }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: TEXT_MUTED }} axisLine={false} tickLine={false} width={46} tickFormatter={(v: number) => String(Math.round(v))} />
                <ChartTooltip
                  formatter={(value: any, name: string) => [`${value} kWh`, name]}
                  labelFormatter={(label: string) => {
                    const row = historyData.find((r) => r.kun === label);
                    if (!row) return label;
                    const yon = row.xato > 0 ? 'yuqori' : 'past';
                    return `${label} - bashorat ${Math.abs(row.xato)}% ${yon}, ${row.stansiya} ta stansiya`;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Bashorat" fill={CHART_FORECAST} radius={[2, 2, 0, 0]} />
                <Bar dataKey="Haqiqiy" fill={CHART_ENERGY} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

    </Panel>
  );
};

export default ForecastCard;
