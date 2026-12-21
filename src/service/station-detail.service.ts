import { apiClient } from './api-client';
import { ApiUrls } from '../api/api-urls';
import type { VendorName } from '../theme/vendors';

/** The vendor as the API spells it; the fleet's three platforms. */
export type StationVendorKey = 'hopecloud' | 'soliscloud' | 'huawei';

export const VENDOR_LABEL: Record<StationVendorKey, VendorName> = {
  hopecloud: 'HopeCloud',
  soliscloud: 'SolisCloud',
  huawei: 'Huawei',
};
export const vendorKeyOf = (name: string): StationVendorKey => name.toLowerCase() as StationVendorKey;
export const isVendorKey = (v: string | undefined): v is StationVendorKey =>
  v === 'hopecloud' || v === 'soliscloud' || v === 'huawei';

export interface StationHeader {
  vendor: StationVendorKey;
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  kwp: number | null;
  online: boolean;
  nowKw: number;
  todayKwh: number;
  monthKwh: number;
  yearKwh: number;
  totalKwh: number;
  openAlarms: number;
  lastUpdate: string | null;
}

export interface StationDevice {
  sn: string | null;
  name: string;
  kind: 'inverter' | 'logger' | 'meter' | 'other';
  model: string | null;
  ratedKw: number | null;
  online: boolean | null;
  nowKw: number | null;
  todayKwh: number | null;
  totalKwh: number | null;
  temperature: number | null;
  lastSeen: string | null;
}

export interface StationAlarm {
  id: string;
  title: string;
  detail: string | null;
  advice: string | null;
  deviceSn: string | null;
  severity: 'critical' | 'warning' | 'info';
  startedAt: string;
  endedAt: string | null;
  active: boolean;
}

export interface StationOverview {
  station: StationHeader;
  devices: StationDevice[];
  alarms: StationAlarm[];
}

export interface PowerPoint {
  t: string;
  kw: number;
}
export interface DayEnergy {
  day: string;
  kwh: number;
}

/** One plant's page data, the same shape for every vendor (backend: unified-solar/stations). */
export const stationDetailService = {
  async overview(vendor: StationVendorKey, id: string): Promise<StationOverview> {
    const res = await apiClient.get(ApiUrls.UNIFIED_SOLAR.STATION(vendor, id));
    return res.data.data;
  },
  async power(vendor: StationVendorKey, id: string, date: string): Promise<PowerPoint[]> {
    const res = await apiClient.get(`${ApiUrls.UNIFIED_SOLAR.STATION(vendor, id)}/power`, { params: { date } });
    return res.data.data.points;
  },
  async daily(vendor: StationVendorKey, id: string, month: string): Promise<DayEnergy[]> {
    const res = await apiClient.get(`${ApiUrls.UNIFIED_SOLAR.STATION(vendor, id)}/daily`, { params: { month } });
    return res.data.data.days;
  },
};
