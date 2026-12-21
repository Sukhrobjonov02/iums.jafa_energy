import type { ThemeConfig } from 'antd';

/**
 * One place where the colours and type live.
 *
 * 2026-12 minimalist pass: one white surface, no cards, shadows or gradients. Sections are
 * separated by space and a hairline. Text is near-black on white with one muted grey; the brand
 * green is kept for what the user acts on (a link, the primary button). Colour otherwise appears
 * only where it carries meaning: a status dot, a vendor dot.
 */

export const BRAND_GREEN = '#047857';
export const BRAND_GREEN_DARK = '#064E3B';
export const BRAND_GREEN_HOVER = '#059669';
export const BRAND_GREEN_SOFT = '#ECFDF5';

export const PAGE_BG = '#FFFFFF';
export const SURFACE = '#FFFFFF';
/** The quiet fill: a selected menu item, a hovered row, a segmented track. */
export const SUBTLE = '#F5F5F5';
export const HAIRLINE = '#EAEAEA';
export const TEXT = '#171717';
/** 4.7:1 on white, so small labels still pass AA. */
export const TEXT_MUTED = '#6B6B6B';

/** These say good, careful, wrong, and nothing else uses them. */
export const STATUS_SUCCESS = '#16A34A';
export const STATUS_WARNING = '#D97706';
export const STATUS_ERROR = '#DC2626';
export const STATUS_INFO = '#2563EB';

/**
 * The only colours a chart may use, each with one meaning everywhere: energy that was produced,
 * power right now, and what was forecast. A plan or other reference stays grey.
 */
export const CHART_ENERGY = '#10B981';
export const CHART_POWER = '#3B82F6';
export const CHART_FORECAST = '#F59E0B';
export const CHART_REFERENCE = '#D4D4D4';

/** The reader's own system face: nothing to download, and figures line up with tabular-nums. */
export const FONT_FAMILY =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export const theme: ThemeConfig = {
  token: {
    colorPrimary: BRAND_GREEN,
    colorLink: BRAND_GREEN,
    colorSuccess: STATUS_SUCCESS,
    colorWarning: STATUS_WARNING,
    colorError: STATUS_ERROR,
    colorInfo: STATUS_INFO,
    colorBgLayout: PAGE_BG,
    colorText: TEXT,
    colorTextSecondary: TEXT_MUTED,
    colorBorder: '#DCDCDC',
    colorBorderSecondary: HAIRLINE,
    borderRadius: 6,
    fontSize: 14,
    fontFamily: FONT_FAMILY,
    boxShadowTertiary: 'none',
  },
  components: {
    Layout: {
      bodyBg: PAGE_BG,
      headerBg: SURFACE,
      siderBg: SURFACE,
      headerHeight: 56,
      headerPadding: '0 32px',
    },
    Menu: {
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
      itemSelectedBg: BRAND_GREEN_SOFT,
      itemSelectedColor: BRAND_GREEN,
      itemActiveBg: SUBTLE,
      itemHoverBg: SUBTLE,
      itemColor: '#404040',
      groupTitleColor: TEXT_MUTED,
      groupTitleFontSize: 12,
      itemHeight: 34,
      itemMarginInline: 12,
      itemBorderRadius: 6,
      activeBarBorderWidth: 0,
      iconSize: 15,
    },
    Card: {
      borderRadiusLG: 8,
      colorBorderSecondary: HAIRLINE,
      headerFontSize: 15,
    },
    Table: {
      headerBg: 'transparent',
      headerColor: TEXT_MUTED,
      headerSortActiveBg: 'transparent',
      headerSortHoverBg: SUBTLE,
      bodySortBg: 'transparent',
      headerSplitColor: 'transparent',
      rowHoverBg: '#FAFAFA',
      borderColor: HAIRLINE,
      headerBorderRadius: 0,
    },
    Tabs: {
      inkBarColor: BRAND_GREEN,
      itemSelectedColor: BRAND_GREEN,
      itemHoverColor: TEXT,
      itemColor: TEXT_MUTED,
    },
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
    },
    Segmented: {
      trackBg: SUBTLE,
      itemSelectedColor: TEXT,
      itemColor: TEXT_MUTED,
    },
  },
};

export default theme;
