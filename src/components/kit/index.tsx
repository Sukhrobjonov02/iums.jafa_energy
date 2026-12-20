import React from 'react';
import { Tooltip } from 'antd';
import { HAIRLINE, TEXT_MUTED } from '../../theme/tokens';
import { VENDOR_COLOR, type VendorName } from '../../theme/vendors';

/**
 * Small building blocks of the 2026-12 redesign, shared by the pages that adopt it: a tinted
 * figure tile (Deye's top strip), a vendor badge, a status pill and a plain white panel.
 */

const hexToRgba = (hex: string, alpha: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

interface StatTileProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  unit?: string;
  /** Accent of the icon badge and the tile's faint wash. */
  color: string;
  hint?: React.ReactNode;
}

/** A figure with its label and unit, on a white tile washed with its accent from the corner. */
export const StatTile: React.FC<StatTileProps> = ({ icon, label, value, unit, color, hint }) => (
  <div
    style={{
      background: `linear-gradient(135deg, ${hexToRgba(color, 0.09)} 0%, #fff 55%)`,
      border: `1px solid ${hexToRgba(color, 0.22)}`,
      borderRadius: 12,
      padding: '14px 16px',
      height: '100%',
      minWidth: 0,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          background: color,
          color: '#fff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 14,
          flexShrink: 0,
        }}
      >
        {icon}
      </span>
      <span style={{ fontSize: 13, color: '#374151', fontWeight: 500 }}>{label}</span>
    </div>
    <div style={{ marginTop: 10, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 26, fontWeight: 700, color: '#111827', lineHeight: 1.1 }}>{value}</span>
      {unit && <span style={{ fontSize: 13, color: TEXT_MUTED }}>{unit}</span>}
    </div>
    {hint && <div style={{ marginTop: 6, fontSize: 12, color: TEXT_MUTED }}>{hint}</div>}
  </div>
);

/** The vendor a station reports through, as a dot and its name. */
export const VendorBadge: React.FC<{ vendor: VendorName; compact?: boolean }> = ({ vendor, compact }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 12,
      fontWeight: 500,
      color: VENDOR_COLOR[vendor],
      background: hexToRgba(VENDOR_COLOR[vendor], 0.08),
      border: `1px solid ${hexToRgba(VENDOR_COLOR[vendor], 0.2)}`,
      borderRadius: 999,
      padding: compact ? '0 8px' : '1px 10px',
      whiteSpace: 'nowrap',
    }}
  >
    <span style={{ width: 6, height: 6, borderRadius: '50%', background: VENDOR_COLOR[vendor] }} />
    {vendor}
  </span>
);

export type PillTone = 'ok' | 'warn' | 'bad' | 'off';
const PILL: Record<PillTone, { fg: string; bg: string }> = {
  ok: { fg: '#15803D', bg: '#DCFCE7' },
  warn: { fg: '#B45309', bg: '#FEF3C7' },
  bad: { fg: '#B91C1C', bg: '#FEE2E2' },
  off: { fg: '#4B5563', bg: '#F3F4F6' },
};

/** A coloured word for a state: Onlayn, Oflayn, 2 alarm. */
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
        fontSize: 12,
        fontWeight: 500,
        color: PILL[tone].fg,
        background: PILL[tone].bg,
        borderRadius: 999,
        padding: '1px 10px',
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: PILL[tone].fg }} />
      {children}
    </span>
  );
  return tooltip ? <Tooltip title={tooltip}>{pill}</Tooltip> : pill;
};

interface PanelProps {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  extra?: React.ReactNode;
  children: React.ReactNode;
  bodyPadding?: number | string;
  style?: React.CSSProperties;
}

/** A white surface with an optional heading row, the unit every redesigned page is built from. */
export const Panel: React.FC<PanelProps> = ({ title, icon, extra, children, bodyPadding = 20, style }) => (
  <section
    style={{
      background: '#fff',
      border: `1px solid ${HAIRLINE}`,
      borderRadius: 12,
      ...style,
    }}
  >
    {(title || extra) && (
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          padding: '14px 20px',
          borderBottom: `1px solid ${HAIRLINE}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 15, color: '#111827' }}>
          {icon && <span style={{ color: TEXT_MUTED, display: 'inline-flex' }}>{icon}</span>}
          {title}
        </div>
        {extra}
      </header>
    )}
    <div style={{ padding: bodyPadding }}>{children}</div>
  </section>
);
