import React, { useEffect, useMemo, useState } from "react";
import { Avatar, Button, Drawer, Dropdown, Layout, Menu, Typography } from "antd";
import type { MenuProps } from "antd";
import {
  CloseOutlined,
  DownOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../helpers/hooks/useAuth";
import { MAINTAINER_USER_ID, withPageStatus } from "./page-status";
import { findMenuMatch } from "./menu-tree";
import { BRAND_GREEN, HAIRLINE, TEXT_MUTED } from "../../theme/tokens";

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const MOBILE_BREAKPOINT = 768;
const SIDER_WIDTH = 236;
const COLLAPSED_WIDTH = 72;

interface AppShellProps {
  /** Sidebar menu. Leaf keys are route paths; groups are headings, submenus open and close. */
  items: MenuProps["items"];
  /** Where "Profil sozlamalari" goes, which differs per role. */
  profilePath: string;
  /** Shown when the account has no first name yet. */
  fallbackName: string;
  /** Header title for a page that has no menu item of its own (a station's page, say). */
  titleFor?: (pathname: string) => { section?: string; title: string } | null;
}

/** The mark: a green tile with the initial, and the product name beside it unless collapsed. */
const Brand: React.FC<{ compact: boolean }> = ({ compact }) => (
  <div
    style={{
      height: 60,
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: compact ? "0" : "0 20px",
      justifyContent: compact ? "center" : "flex-start",
      borderBottom: `1px solid ${HAIRLINE}`,
    }}
  >
    <div
      style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        background: `linear-gradient(135deg, #10B981 0%, ${BRAND_GREEN} 100%)`,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 800,
        fontSize: 16,
        flexShrink: 0,
      }}
    >
      J
    </div>
    {!compact && (
      <div style={{ lineHeight: 1.15 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: "#111827", letterSpacing: 0.2 }}>
          JAFA Energy
        </div>
        <div style={{ fontSize: 11, color: TEXT_MUTED, letterSpacing: 0.6 }}>IUMS monitoring</div>
      </div>
    )}
  </div>
);

/**
 * The frame every signed-in page sits in: a light sidebar, a slim header that names the page,
 * and the page itself straight on the grey ground (its cards carry their own white surface).
 *
 * All three roles share it and differ only in their menu.
 */
const AppShell: React.FC<AppShellProps> = ({ items, profilePath, fallbackName, titleFor }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < MOBILE_BREAKPOINT,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (!mobile) setMobileMenuOpen(false);
    };
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Following a link should close the drawer, not leave it covering the page.
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Page health dots are for the maintainer only.
  const menuItems = useMemo(
    () => (user?.id === MAINTAINER_USER_ID ? withPageStatus(items) : items),
    [items, user?.id],
  );

  const match = useMemo(() => findMenuMatch(items, location.pathname), [items, location.pathname]);
  const derivedOpenKeys = useMemo(() => match?.openKeys ?? [], [match]);
  const [openKeys, setOpenKeys] = useState<string[]>(derivedOpenKeys);
  useEffect(() => setOpenKeys(derivedOpenKeys), [derivedOpenKeys]);

  // The drawer mounts its menu only when it opens, so the submenu for the current page has to
  // be expanded again at that moment; otherwise it appears with everything collapsed.
  useEffect(() => {
    if (mobileMenuOpen) setOpenKeys(derivedOpenKeys);
  }, [mobileMenuOpen, derivedOpenKeys]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const displayName =
    [user?.firstName || fallbackName, user?.lastName].filter(Boolean).join(" ").trim();
  const initials = (user?.firstName?.[0] ?? fallbackName[0] ?? "?").toUpperCase() +
    (user?.lastName?.[0] ?? "").toUpperCase();

  const userMenuItems: MenuProps["items"] = [
    {
      key: "who",
      disabled: true,
      label: (
        <div style={{ lineHeight: 1.3, padding: "2px 0" }}>
          <div style={{ fontWeight: 600, color: "#111827" }}>{displayName}</div>
          {user?.email && <div style={{ fontSize: 12, color: TEXT_MUTED }}>{user.email}</div>}
        </div>
      ),
    },
    { type: "divider" },
    {
      key: "profile",
      icon: <SettingOutlined />,
      label: "Profil sozlamalari",
      onClick: () => navigate(profilePath),
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Chiqish",
      danger: true,
      onClick: handleLogout,
    },
  ];

  const siderCollapsed = collapsed && !isMobile;

  // A collapsed sider is only icons wide, so a group heading there would be cut to "O&M sh...".
  // Its place is kept by a short rule instead.
  const shownItems = useMemo(
    () =>
      siderCollapsed
        ? (menuItems ?? []).map((item) =>
            item && "type" in item && item.type === "group"
              ? { ...item, label: <div className="iums-menu-rule" /> }
              : item,
          )
        : menuItems,
    [menuItems, siderCollapsed],
  );

  const menu = (
    <Menu
      mode="inline"
      inlineCollapsed={siderCollapsed}
      selectedKeys={match ? [match.key] : []}
      openKeys={siderCollapsed ? undefined : openKeys}
      onOpenChange={setOpenKeys}
      // Closing on navigation alone is not enough: tapping the page you are already on
      // leaves the path unchanged, and the drawer would stay over the content.
      onClick={() => setMobileMenuOpen(false)}
      items={shownItems}
      className="iums-menu"
      style={{ borderInlineEnd: "none", padding: "8px 0 24px" }}
    />
  );

  // Header title: the page's menu label, with the heading it sits under as a small eyebrow.
  const custom = titleFor?.(location.pathname) ?? null;
  const section = custom ? custom.section : match?.trail[0];
  const title = custom ? custom.title : match?.label;

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {isMobile ? (
        <Drawer
          placement="left"
          onClose={() => setMobileMenuOpen(false)}
          open={mobileMenuOpen}
          width={280}
          closable={false}
          styles={{ body: { padding: 0 }, header: { display: "none" } }}
        >
          <div style={{ position: "relative" }}>
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => setMobileMenuOpen(false)}
              style={{ position: "absolute", top: 14, right: 10, zIndex: 10 }}
            />
            <Brand compact={false} />
            {menu}
          </div>
        </Drawer>
      ) : (
        <Sider
          trigger={null}
          collapsible
          collapsed={collapsed}
          width={SIDER_WIDTH}
          collapsedWidth={COLLAPSED_WIDTH}
          style={{
            borderRight: `1px solid ${HAIRLINE}`,
            position: "sticky",
            top: 0,
            height: "100vh",
            overflow: "auto",
          }}
        >
          <Brand compact={collapsed} />
          {menu}
        </Sider>
      )}

      <Layout>
        <Header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 20,
            padding: isMobile ? "0 12px" : "0 24px",
            display: "flex",
            alignItems: "center",
            gap: 12,
            borderBottom: `1px solid ${HAIRLINE}`,
          }}
        >
          <Button
            type="text"
            aria-label="Menyu"
            icon={isMobile ? <MenuOutlined /> : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => (isMobile ? setMobileMenuOpen(true) : setCollapsed(!collapsed))}
          />
          <div style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
            {section && !isMobile && (
              <div
                style={{
                  fontSize: 11,
                  color: "#9CA3AF",
                  textTransform: "uppercase",
                  letterSpacing: 0.8,
                }}
              >
                {section}
              </div>
            )}
            {title && (
              <Text strong ellipsis style={{ fontSize: isMobile ? 15 : 16, display: "block" }}>
                {title}
              </Text>
            )}
          </div>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={["click"]}>
            <button
              type="button"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                lineHeight: 1,
                height: 38,
                background: "transparent",
                border: `1px solid ${HAIRLINE}`,
                borderRadius: 999,
                padding: isMobile ? 2 : "3px 12px 3px 3px",
                cursor: "pointer",
              }}
            >
              <Avatar size={30} style={{ background: BRAND_GREEN, fontSize: 13, fontWeight: 600 }}>
                {initials}
              </Avatar>
              {!isMobile && (
                <>
                  <span style={{ fontSize: 13, fontWeight: 500, color: "#111827" }}>{displayName}</span>
                  <DownOutlined style={{ fontSize: 10, color: TEXT_MUTED }} />
                </>
              )}
            </button>
          </Dropdown>
        </Header>
        <Content style={{ padding: isMobile ? 12 : 24, minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default AppShell;
