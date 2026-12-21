import React from "react";
import type { MenuProps } from "antd";
import {
  HddOutlined,
  ApiOutlined,
  BarChartOutlined,
  CloudServerOutlined,
  DashboardOutlined,
  FileProtectOutlined,
  FileTextOutlined,
  FireOutlined,
  LineChartOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  LinkOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import { withoutKeys } from "../../components/layout/menu-tree";
import { useAuth } from "../../helpers/hooks/useAuth";

/** Pages the read-only viewer cannot use: they manage accounts or start syncs. */
const VIEWER_HIDDEN = new Set(["/admin/users", "/admin/user-stations", "/admin/hopecloud/sync-data"]);

/**
 * The admin menu, grouped by the job to be done rather than by inverter brand: first the whole
 * fleet, then the O&M contract work, then each vendor's own pages (the raw data, kept for
 * checking), then account management. Labels are Uzbek throughout.
 *
 * Hidden on purpose (routes still exist): FSolar settings, templates, tasks, monitor and run
 * records (remote control is off and FSolar is only the two office units), SolisCloud EPM and
 * Weather (no such hardware), the API test page, and the unfinished Sites, Devices, FusionSolar,
 * Reports, Monitoring, Analytics and Notifications pages.
 */
const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isViewer = user?.role === "viewer";

  const go = (path: string) => () => navigate(path);
  const leaf = (path: string, label: string, icon?: React.ReactNode) => ({
    key: path,
    icon,
    label,
    onClick: go(path),
  });

  const sidebarItems: MenuProps["items"] = [
    {
      key: "g-fleet",
      type: "group",
      label: "Umumiy",
      children: [
        leaf("/admin", "Bosh sahifa", <DashboardOutlined />),
        leaf("/admin/availability", "Ishlash foizi", <LineChartOutlined />),
        leaf("/admin/plan", "Reja va haqiqat", <BarChartOutlined />),
        leaf("/admin/temperature", "Invertor harorati", <FireOutlined />),
      ],
    },
    {
      key: "g-om",
      type: "group",
      label: "O&M shartnoma",
      children: [
        leaf("/admin/om", "Availability", <FileProtectOutlined />),
        leaf("/admin/om/journal", "Jurnallar", <ToolOutlined />),
        leaf("/admin/om/report", "Hisobotlar", <FileTextOutlined />),
      ],
    },
    {
      key: "g-vendors",
      type: "group",
      label: "Vendor platformalar",
      children: [
        {
          key: "soliscloud",
          icon: <CloudServerOutlined />,
          label: "SolisCloud",
          children: [
            leaf("/admin/soliscloud/dashboard", "Umumiy ko'rinish"),
            leaf("/admin/soliscloud/stations", "Stansiyalar"),
            leaf("/admin/soliscloud/inverters", "Invertorlar"),
            leaf("/admin/soliscloud/alarms", "Alarmlar"),
            leaf("/admin/soliscloud/collectors", "Kollektorlar"),
          ],
        },
        {
          key: "hopecloud",
          icon: <ApiOutlined />,
          label: "HopeCloud",
          children: [
            leaf("/admin/hopecloud/real-time-data", "Real vaqt"),
            leaf("/admin/hopecloud/sync-data", "Sinxronlash"),
          ],
        },
        {
          key: "huawei",
          icon: <ThunderboltOutlined />,
          label: "Huawei",
          children: [leaf("/admin/huawei", "Stansiyalar")],
        },
        {
          key: "fsolar",
          icon: <HddOutlined />,
          label: "FSolar (ofis)",
          children: [
            leaf("/admin/fsolar/realtime", "Real vaqt"),
            leaf("/admin/fsolar/devices", "Qurilmalar"),
            leaf("/admin/fsolar/energy", "Energiya tahlili"),
            leaf("/admin/fsolar/history", "Tarix"),
            leaf("/admin/fsolar/alarms", "Alarmlar"),
          ],
        },
      ],
    },
    {
      key: "g-admin",
      type: "group",
      label: "Boshqaruv",
      children: [
        leaf("/admin/users", "Foydalanuvchilar", <TeamOutlined />),
        leaf("/admin/user-stations", "Stansiya biriktirish", <LinkOutlined />),
      ],
    },
  ];

  const items = isViewer ? withoutKeys(sidebarItems, VIEWER_HIDDEN) : sidebarItems;

  return (
    <AppShell
      items={items}
      profilePath="/admin/profile"
      titleFor={(path) => (path.startsWith("/admin/stations/") ? { section: "Stansiyalar", title: "Stansiya sahifasi" } : null)}
      fallbackName={isViewer ? "Kuzatuvchi" : "Admin"}
    />
  );
};

export default AdminLayout;
