import type { ThemeConfig } from 'antd';

/**
 * One place where the brand colours live.
 *
 * 2026-12 redesign, after a look at the Deye Cloud console: a light frame (white sidebar and
 * header on a cool grey ground), white cards with a hairline border instead of shadows and
 * gradients, and the brand green kept for what the user acts on: the selected menu item, the
 * primary button, a link. Status colours keep their meaning (good, careful, wrong) and nothing
 * else.
 */

/** Deep enough to read as a brand colour rather than a highlighter. */
export const BRAND_GREEN = '#047857';
export const BRAND_GREEN_DARK = '#064E3B';
export const BRAND_GREEN_HOVER = '#059669';
/** The selected menu item's ground, and other quiet green fills. */
export const BRAND_GREEN_SOFT = '#ECFDF5';

/** Cool grey ground; white cards sit on it the way they do in Deye's console. */
export const PAGE_BG = '#F2F4F7';
export const SURFACE = '#FFFFFF';
export const HAIRLINE = '#E7EAEE';
export const TEXT = '#1F2937';
export const TEXT_MUTED = '#6B7280';

/** Kept as Ant Design's own semantics: these say good, careful, wrong, not "brand". */
export const STATUS_SUCCESS = '#22C55E';
export const STATUS_WARNING = '#F59E0B';
export const STATUS_ERROR = '#EF4444';
export const STATUS_INFO = '#3B82F6';

export const FONT_FAMILY =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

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
    colorBorderSecondary: HAIRLINE,
    borderRadius: 8,
    fontSize: 14,
    fontFamily: FONT_FAMILY,
  },
  components: {
    Layout: {
      bodyBg: PAGE_BG,
      headerBg: SURFACE,
      siderBg: SURFACE,
      headerHeight: 60,
      headerPadding: '0 24px',
    },
    Menu: {
      itemBg: 'transparent',
      subMenuItemBg: 'transparent',
      itemSelectedBg: BRAND_GREEN_SOFT,
      itemSelectedColor: BRAND_GREEN,
      itemHoverBg: '#F3F4F6',
      itemColor: '#374151',
      groupTitleColor: '#9CA3AF',
      groupTitleFontSize: 11,
      itemHeight: 38,
      itemMarginInline: 10,
      itemBorderRadius: 8,
      activeBarBorderWidth: 0,
      iconSize: 16,
    },
    Card: {
      borderRadiusLG: 12,
      colorBorderSecondary: HAIRLINE,
      headerFontSize: 15,
    },
    Table: {
      headerBg: '#F8FAFC',
      headerColor: TEXT_MUTED,
      headerSplitColor: 'transparent',
      rowHoverBg: '#F8FAFC',
      borderColor: HAIRLINE,
    },
    Tabs: {
      inkBarColor: BRAND_GREEN,
      itemSelectedColor: BRAND_GREEN,
    },
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
    },
    Segmented: {
      itemSelectedColor: BRAND_GREEN,
    },
  },
};

export default theme;
