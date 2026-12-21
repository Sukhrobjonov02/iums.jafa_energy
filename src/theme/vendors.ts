/**
 * One colour per vendor, used wherever a station or a total says which platform it came from.
 * Kept apart from the status colours: a vendor is a source, not good or bad news.
 */
export type VendorName = 'SolisCloud' | 'HopeCloud' | 'Huawei' | 'FSolar';

export const VENDOR_COLOR: Record<VendorName, string> = {
  SolisCloud: '#F97316',
  HopeCloud: '#3B82F6',
  Huawei: '#0891B2',
  FSolar: '#8B5CF6',
};

/** The vendor's own page in the menu, for "open at the vendor" links. */
export const VENDOR_HOME: Record<VendorName, string> = {
  SolisCloud: '/admin/vendor/soliscloud/stations',
  HopeCloud: '/admin/vendor/hopecloud/stations',
  Huawei: '/admin/vendor/huawei/stations',
  FSolar: '/admin/fsolar/realtime',
};
