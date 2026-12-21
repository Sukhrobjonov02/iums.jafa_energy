import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Spin, Alert, Space, Typography, Tag, Progress, Grid } from 'antd';
import {
  ThunderboltOutlined,
  SunOutlined,
  FireOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloudServerOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../helpers/hooks/useAuth';
import { unifiedSolarService } from '../../service/unified-solar.service';
import type { UnifiedSolarSummary } from '../../service/unified-solar.service';
import DataAsOf, { relativeAge } from '../../components/DataAsOf';
import ForecastCard from '../../components/forecast/ForecastCard';
import RevenueCard from '../../components/RevenueCard';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

/**
 * User Dashboard - Summary view of solar energy system
 * Shows high-level overview with key metrics
 */
const UserDashboard: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [solarData, setSolarData] = useState<UnifiedSolarSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  useEffect(() => {
    fetchSolarData();
    // Auto-refresh every 5 minutes
    const interval = setInterval(fetchSolarData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchSolarData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await unifiedSolarService.getUnifiedSolarData();
      setSolarData(data);
    } catch (error: any) {
      console.error('Failed to fetch solar data:', error);
      setError(error?.message || 'Failed to load solar data');
    } finally {
      setLoading(false);
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case 'HopeCloud': return '#1890ff';
      case 'SolisCloud': return '#52c41a';
      case 'FSolar': return '#fa8c16';
      case 'Huawei': return '#0891B2';
      default: return '#722ed1';
    }
  };

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case 'HopeCloud': return <CloudServerOutlined />;
      case 'SolisCloud': return <SunOutlined />;
      case 'FSolar': return <ThunderboltOutlined />;
      default: return <DashboardOutlined />;
    }
  };

  if (loading && !solarData) {
    return (
      <div style={{ padding: '48px', textAlign: 'center', minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Space direction="vertical" size="large">
          <Spin size="large" />
          <Text style={{ fontSize: '16px' }}>Loading your solar energy data...</Text>
        </Space>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '24px' }}>
        <Alert
          message="Unable to Load Solar Data"
          description={error}
          type="error"
          showIcon
          action={<a onClick={fetchSolarData} style={{ cursor: 'pointer', fontWeight: 600 }}>Retry</a>}
        />
      </div>
    );
  }

  if (!solarData) return null;

  return (
    <div style={{ padding: '0' }}>
      <Space direction="vertical" size={isMobile ? 16 : 24} style={{ width: '100%' }}>
        {/* Welcome Header */}
        <div>
          <Title level={isMobile ? 3 : 2} style={{ margin: 0, marginBottom: 4 }}>
            Welcome, {user?.firstName} {user?.lastName}!
          </Title>
          <Text type="secondary" style={{ fontSize: isMobile ? '13px' : '14px' }}>
            Here's your solar energy system overview
          </Text>
          <div style={{ marginTop: 6 }}>
            <DataAsOf
              timestamp={solarData.lastUpdate}
              status={!solarData.stale && solarData.lastUpdate ? 'fresh' : undefined}
            />
          </div>
        </div>
        {solarData.stale && (
          <Alert
            type="warning"
            showIcon
            closable
            message="Showing last stored data"
            description={`The newest data we hold is from ${relativeAge(solarData.lastUpdate)}; the vendor connection is behind. Numbers below are the most recent we have.`}
          />
        )}

        {/* Key Metrics Cards */}
        <Row gutter={isMobile ? [12, 12] : [16, 16]}>
          <Col xs={12} sm={12} lg={6}>
            <Card
              size={isMobile ? "small" : "default"}
              style={{ borderLeft: '4px solid #1890ff' }}
              styles={{ body: { padding: isMobile ? '12px' : '24px' } }}
            >
              <Statistic
                title="Current Power"
                value={solarData.totalCurrentPower.toFixed(2)}
                suffix="kW"
                prefix={<ThunderboltOutlined />}
                valueStyle={{ color: '#1890ff', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} lg={6}>
            <Card
              size={isMobile ? "small" : "default"}
              style={{ borderLeft: '4px solid #52c41a' }}
              styles={{ body: { padding: isMobile ? '12px' : '24px' } }}
            >
              <Statistic
                title="Energy Today"
                value={solarData.totalEnergyToday.toFixed(2)}
                suffix="kWh"
                prefix={<SunOutlined />}
                valueStyle={{ color: '#52c41a', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} lg={6}>
            <Card
              size={isMobile ? "small" : "default"}
              style={{ borderLeft: '4px solid #fa8c16' }}
              styles={{ body: { padding: isMobile ? '12px' : '24px' } }}
            >
              <Statistic
                title="Total Energy"
                value={(solarData.totalEnergyLifetime / 1000).toFixed(2)}
                suffix="MWh"
                prefix={<FireOutlined />}
                valueStyle={{ color: '#fa8c16', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={12} lg={6}>
            <Card
              size={isMobile ? "small" : "default"}
              style={{ borderLeft: `4px solid ${solarData.totalActiveAlarms > 0 ? '#f5222d' : '#52c41a'}` }}
              styles={{ body: { padding: isMobile ? '12px' : '24px' } }}
            >
              <Statistic
                title="System Status"
                value={solarData.totalActiveAlarms}
                suffix="Alarms"
                prefix={solarData.totalActiveAlarms > 0 ? <WarningOutlined /> : <CheckCircleOutlined />}
                valueStyle={{ color: solarData.totalActiveAlarms > 0 ? '#f5222d' : '#52c41a', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Card>
          </Col>
        </Row>

        <RevenueCard revenue={solarData.revenue} compact={isMobile} />

        <ForecastCard />

        {/* Your Providers */}
        <Card
          title={<Space><DashboardOutlined /> <span style={{ fontSize: isMobile ? '14px' : '16px' }}>Your Solar Providers</span></Space>}
          size={isMobile ? "small" : "default"}
        >
          <Row gutter={isMobile ? [12, 12] : [16, 16]}>
            {solarData.providers.map((provider) => (
              <Col xs={24} sm={12} md={8} key={provider.provider}>
                <Card
                  size="small"
                  style={{ borderLeft: `4px solid ${getProviderColor(provider.provider)}` }}
                  styles={{ body: { padding: isMobile ? '12px' : '16px' } }}
                >
                  <Space direction="vertical" size={isMobile ? "small" : "middle"} style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <Space size="small">
                        {getProviderIcon(provider.provider)}
                        <Text strong style={{ color: getProviderColor(provider.provider), fontSize: isMobile ? '13px' : '14px' }}>
                          {provider.provider}
                        </Text>
                      </Space>
                      <Space size="small" wrap>
                        {provider.lastUpdate && <DataAsOf compact timestamp={provider.lastUpdate} />}
                        <Tag color={provider.alarms.active > 0 ? 'error' : 'success'} style={{ margin: 0, fontSize: isMobile ? '11px' : '12px' }}>
                          {provider.alarms.active > 0 ? `${provider.alarms.active} Alarms` : 'Healthy'}
                        </Tag>
                      </Space>
                    </div>

                    <Row gutter={8}>
                      <Col span={12}>
                        <Statistic
                          title="Power"
                          value={provider.power.current.toFixed(1)}
                          suffix="kW"
                          valueStyle={{ fontSize: isMobile ? '16px' : '18px', color: getProviderColor(provider.provider) }}
                        />
                      </Col>
                      <Col span={12}>
                        <Statistic
                          title="Today"
                          value={provider.energy.today.toFixed(1)}
                          suffix="kWh"
                          valueStyle={{ fontSize: isMobile ? '16px' : '18px', color: getProviderColor(provider.provider) }}
                        />
                      </Col>
                    </Row>

                    {provider.stations.total > 0 && (
                      <>
                        <div>
                          <Text type="secondary" style={{ fontSize: isMobile ? '11px' : '12px' }}>
                            Stations: {provider.stations.online}/{provider.stations.total} online
                          </Text>
                          <Progress
                            percent={Math.round((provider.stations.online / provider.stations.total) * 100)}
                            strokeColor={getProviderColor(provider.provider)}
                            size="small"
                            status={provider.stations.online === provider.stations.total ? 'success' : 'active'}
                          />
                        </div>
                      </>
                    )}
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>

        {/* System Summary */}
        <Card
          title={<Space><FireOutlined /> <span style={{ fontSize: isMobile ? '14px' : '16px' }}>System Summary</span></Space>}
          size={isMobile ? "small" : "default"}
        >
          <Row gutter={isMobile ? [12, 12] : [16, 16]}>
            <Col xs={12} sm={12} md={6}>
              <Statistic
                title="Total Stations"
                value={solarData.totalStations}
                prefix={<DashboardOutlined />}
                valueStyle={{ color: '#1890ff', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Col>
            <Col xs={12} sm={12} md={6}>
              <Statistic
                title="This Month"
                value={solarData.totalEnergyMonth.toFixed(0)}
                suffix="kWh"
                valueStyle={{ color: '#52c41a', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Col>
            <Col xs={12} sm={12} md={6}>
              <Statistic
                title="This Year"
                value={(solarData.totalEnergyYear / 1000).toFixed(1)}
                suffix="MWh"
                valueStyle={{ color: '#fa8c16', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Col>
            <Col xs={12} sm={12} md={6}>
              <Statistic
                title="Providers"
                value={solarData.providers.length}
                valueStyle={{ color: '#722ed1', fontSize: isMobile ? '18px' : '24px' }}
              />
            </Col>
          </Row>
        </Card>
      </Space>
    </div>
  );
};

export default UserDashboard;
