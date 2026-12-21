import React from 'react';
import { Tooltip } from 'antd';
import { HAIRLINE, STATUS_ERROR, STATUS_SUCCESS, STATUS_WARNING, TEXT, TEXT_MUTED } from '../../theme/tokens';
import { VENDOR_COLOR, type VendorName } from '../../theme/vendors';

/**
 * The few building blocks every page is made of. Minimalist on purpose: no boxes, fills,
 * gradients or icon badges. A figure is a label over a number, a state is a dot and a word, a
 * section is a heading over its content.
 */

interface StatTileProps {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: React.ReactNode;
  /** Accepted from older callers and not drawn: figures carry no decoration. */
  icon?: React.ReactNode;
  color?: string;
}

/** A figure: a quiet label, the number, its unit. */
export const StatTile: React.FC<StatTileProps> = ({ label, value, unit, hint }) => (
  <div style={{ minWidth: 0 }}>
    <div style={{ fontSize: 13, color: TEXT_MUTED }}>{label}</div>
    <div style={{ marginTop: 4, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 28, fontWeight: 600, color: TEXT, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}>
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

/** The vendor a station reports through: its dot and its name. */
export const VendorBadge: React.FC<{ vendor: VendorName; compact?: boolean }> = ({ vendor }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: TEXT_MUTED, whiteSpace: 'nowrap' }}>
    <Dot color={VENDOR_COLOR[vendor]} />
    {vendor}
  </span>
);

export type PillTone = 'ok' | 'warn' | 'bad' | 'off';
const TONE: Record<PillTone, { dot: string; text: string }> = {
  ok: { dot: STATUS_SUCCESS, text: TEXT },
  warn: { dot: STATUS_WARNING, text: '#B45309' },
  bad: { dot: STATUS_ERROR, text: '#B91C1C' },
  off: { dot: '#A3A3A3', text: TEXT_MUTED },
};

/** A state as a dot and a word: Onlayn, Oflayn, 2 alarm. Only trouble colours the word. */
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
        color: TONE[tone].text,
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
  /** Accepted from older callers and not drawn. */
  icon?: React.ReactNode;
  /** 0 for content that brings its own rhythm (a table); anything else gets air under the heading. */
  bodyPadding?: number | string;
}

/** A section: a heading row with its controls, a hairline, the content. No box around it. */
export const Panel: React.FC<PanelProps> = ({ title, extra, children, style, bodyPadding }) => (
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
        <h2 style={{ margin: 0, fontWeight: 600, fontSize: 16, color: TEXT }}>{title}</h2>
        {extra}
      </header>
    )}
    <div style={{ paddingTop: title && bodyPadding !== 0 ? 12 : 0 }}>{children}</div>
  </section>
);
