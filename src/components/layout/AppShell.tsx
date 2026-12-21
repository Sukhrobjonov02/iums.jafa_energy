import React, { useEffect, useMemo, useState } from "react";
import { Avatar, Button, Drawer, Dropdown, Layout, Menu } from "antd";
import type { MenuProps } from "antd";
import {
  CloseOutlined,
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
import { HAIRLINE, SUBTLE, TEXT, TEXT_MUTED } from "../../theme/tokens";

const { Header, Sider, Content } = Layout;

const MOBILE_BREAKPOINT = 768;
const SIDER_WIDTH = 224;
const COLLAPSED_WIDTH = 64;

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

/** The name, set in type. Collapsed, only its initial is left. */
const Brand: React.FC<{ compact: boolean }> = ({ compact }) => (
  <div
    style={{
      height: 56,
      display: "flex",
      alignItems: "center",
      padding: compact ? "0" : "0 24px",
      justifyContent: compact ? "center" : "flex-start",
      fontWeight: 700,
      fontSize: 16,
      color: TEXT,
    }}
  >
    {compact ? "J" : "JAFA Energy"}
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

  // Header title: the page's menu label, and nothing above it.
  const custom = titleFor?.(location.pathname) ?? null;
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
            padding: isMobile ? "0 12px" : "0 32px 0 20px",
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
          <h1 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 16, fontWeight: 600, color: TEXT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </h1>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={["click"]}>
            <button
              type="button"
              aria-label={displayName}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                height: 36,
                background: "transparent",
                border: "none",
                borderRadius: 6,
                padding: "0 4px",
                cursor: "pointer",
                fontSize: 14,
                color: TEXT,
              }}
            >
              {!isMobile && <span>{displayName}</span>}
              <Avatar size={28} style={{ background: SUBTLE, color: TEXT, fontSize: 12, fontWeight: 600 }}>
                {initials}
              </Avatar>
            </button>
          </Dropdown>
        </Header>
        <Content style={{ padding: isMobile ? "16px 16px 48px" : "28px 32px 64px", minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default AppShell;
