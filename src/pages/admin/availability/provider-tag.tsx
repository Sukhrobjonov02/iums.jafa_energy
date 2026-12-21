import { Tag } from 'antd';
import { VendorBadge } from '../../../components/kit';
import type { VendorName } from '../../../theme/vendors';
import type { VendorKey } from '../../../types/availability';

/** The vendor of a station or inverter, as a coloured tag. */
export const providerTag = (p: VendorKey) =>
  p === 'hopecloud' ? (
    <Tag color="blue">HopeCloud</Tag>
  ) : p === 'huawei' ? (
    <Tag color="cyan">Huawei</Tag>
  ) : (
    <Tag color="orange">SolisCloud</Tag>
  );

const VENDOR_NAME: Record<string, VendorName> = {
  soliscloud: 'SolisCloud',
  hopecloud: 'HopeCloud',
  huawei: 'Huawei',
  fsolar: 'FSolar',
};

/** The same, in the redesign's look. */
export const vendorBadge = (p: string) => <VendorBadge vendor={VENDOR_NAME[p] ?? 'SolisCloud'} compact />;
