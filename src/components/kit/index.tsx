import React from 'react';
import { Tooltip } from 'antd';
import { BRAND_GREEN, HAIRLINE, STATUS_ERROR, STATUS_SUCCESS, STATUS_WARNING, TEXT, TEXT_MUTED } from '../../theme/tokens';
import { VENDOR_COLOR, type VendorName } from '../../theme/vendors';

/**
 * The few building blocks every page is made of. The structure stays plain (no boxes inside
 * boxes, no gradients), and colour is spent where it tells the reader something: each key
 * figure has its own icon and tint, a state is a tinted pill, a vendor keeps its colour.
 */

const hexToRgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

interface StatTileProps {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: React.ReactNode;
  /** Says what the figure is at a glance. */
  icon?: React.ReactNode;
  /** The figure's accent: the icon and the tile's light tint. Grey when left out. */
  color?: string;
}

/** A key figure on a lightly tinted tile, with its icon in the same colour. */
export const StatTile: React.FC<StatTileProps> = ({ label, value, unit, hint, icon, color = '#6B7280' }) => (
  <div style={{ minWidth: 0, height: '100%', background: hexToRgba(color, 0.07), borderRadius: 10, padding: '14px 16px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#404040' }}>
      {icon && <span style={{ color, fontSize: 16, display: 'inline-flex' }}>{icon}</span>}
      {label}
    </div>
    <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 26, fontWeight: 600, color: TEXT, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
      {unit && <span style={{ fontSize: 14, color: TEXT_MUTED }}>{unit}</span>}
    </div>
    {hint && <div style={{ marginTop: 2, fontSize: 13, color: TEXT_MUTED }}>{hint}</div>}
  </div>
);

const Dot: React.FC<{ color: string }> = ({ color }) => (
  <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0 }} />
);

/** Darker shades of the vendor colours, so the name passes contrast on white. */
const VENDOR_TEXT: Record<VendorName, string> = {
  SolisCloud: '#C2410C',
  HopeCloud: '#1D4ED8',
  Huawei: '#0E7490',
  FSolar: '#6D28D9',
};

/** The vendor a station reports through, in its own colour. */
export const VendorBadge: React.FC<{ vendor: VendorName; compact?: boolean }> = ({ vendor }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 13,
      fontWeight: 500,
      color: VENDOR_TEXT[vendor],
      whiteSpace: 'nowrap',
    }}
  >
    <Dot color={VENDOR_COLOR[vendor]} />
    {vendor}
  </span>
);

export type PillTone = 'ok' | 'warn' | 'bad' | 'off';
const TONE: Record<PillTone, { dot: string; text: string; bg: string }> = {
  ok: { dot: STATUS_SUCCESS, text: '#15803D', bg: '#DCFCE7' },
  warn: { dot: STATUS_WARNING, text: '#B45309', bg: '#FEF3C7' },
  bad: { dot: STATUS_ERROR, text: '#B91C1C', bg: '#FEE2E2' },
  off: { dot: '#9CA3AF', text: '#4B5563', bg: '#F3F4F6' },
};

/** A state as a tinted pill with a dot: Onlayn, Oflayn, 2 alarm. */
export const StatusPill: React.FC<{ tone: PillTone; children: React.ReactNode; tooltip?: string }> = ({
  tone,
  children,
  tooltip,
}) => {
  const pill = (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 13,
        fontWeight: 500,
        color: TONE[tone].text,
        background: TONE[tone].bg,
        borderRadius: 999,
        padding: '1px 10px',
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <Dot color={TONE[tone].dot} />
      {children}
    </span>
  );
  return tooltip ? <Tooltip title={tooltip}>{pill}</Tooltip> : pill;
};

interface PanelProps {
  title?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
  /** Shown before the heading, in the brand green. */
  icon?: React.ReactNode;
  /** 0 for content that brings its own rhythm (a table); anything else gets air under the heading. */
  bodyPadding?: number | string;
}

/** A section: a heading row with its controls, a hairline, the content. No box around it. */
export const Panel: React.FC<PanelProps> = ({ title, icon, extra, children, style, bodyPadding }) => (
  <section style={{ minWidth: 0, marginTop: title ? 16 : 0, ...style, overflow: undefined, height: undefined }}>
    {(title || extra) && (
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          paddingBottom: 12,
          borderBottom: `1px solid ${HAIRLINE}`,
        }}
      >
        <h2 style={{ margin: 0, fontWeight: 600, fontSize: 16, color: TEXT, display: 'flex', alignItems: 'center', gap: 8 }}>
          {icon && <span style={{ color: BRAND_GREEN, display: 'inline-flex' }}>{icon}</span>}
          {title}
        </h2>
        {extra}
      </header>
    )}
    <div style={{ paddingTop: title && bodyPadding !== 0 ? 12 : 0 }}>{children}</div>
  </section>
);
