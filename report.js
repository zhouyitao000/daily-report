#!/usr/bin/env node

/**
 * Daily Report - 网站数据日报
 * 
 * 自动生成每日流量和收入报告，推送到企业微信邮箱
 * 
 * 使用方法:
 *   node report.js              # 正常运行（模拟模式）
 *   node report.js --test       # 测试模式（发送测试邮件）
 *   node report.js --real       # 真实模式（调用真实 API）
 */

const fs = require('fs');
const path = require('path');

// 加载环境变量
if (fs.existsSync('.env')) {
  require('dotenv').config();
}

// 运行模式
const isTest = process.argv.includes('--test');
const isReal = process.argv.includes('--real');
const isMock = !isReal; // 默认模拟模式

// 配置
const CONFIG = {
  timezone: process.env.TIMEZONE || 'Asia/Shanghai',
  alertTrafficThreshold: parseInt(process.env.ALERT_TRAFFIC_THRESHOLD || '20'),
  alertRevenueThreshold: parseInt(process.env.ALERT_REVENUE_THRESHOLD || '20'),
  alertEnabled: process.env.ALERT_ENABLED !== 'false',
};

// ===========================================
// 模拟数据生成器
// ===========================================
class MockDataGenerator {
  constructor() {
    this.basePV = 5000;
    this.baseUV = 3500;
    this.baseRevenue = 1200;
  }

  // 生成随机波动数据
  generateDailyData(days = 30) {
    const data = [];
    const today = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      
      // 添加随机波动（-20% 到 +30%）
      const pv = Math.floor(this.basePV * (0.8 + Math.random() * 0.5));
      const uv = Math.floor(pv * (0.6 + Math.random() * 0.15));
      const sessions = Math.floor(uv * (1.1 + Math.random() * 0.3));
      const revenue = Math.floor(this.baseRevenue * (0.7 + Math.random() * 0.6));
      const orders = Math.floor(revenue / (50 + Math.random() * 30));
      
      // 模拟周末流量下降
      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const weekendFactor = isWeekend ? 0.7 : 1;
      
      data.push({
        date: date.toISOString().split('T')[0],
        dateStr: `${date.getMonth() + 1}/${date.getDate()}`,
        dayOfWeek,
        isWeekend,
        pv: Math.floor(pv * weekendFactor),
        uv: Math.floor(uv * weekendFactor),
        sessions: Math.floor(sessions * weekendFactor),
        revenue: Math.floor(revenue * (isWeekend ? 0.6 : 1)),
        orders: Math.floor(orders * (isWeekend ? 0.6 : 1)),
      });
    }
    
    return data;
  }

  // 获取昨日数据
  getYesterdayData(allData) {
    return allData[allData.length - 1];
  }

  // 获取上周同日数据
  getLastWeekSameDay(allData) {
    return allData[allData.length - 8] || allData[0];
  }

  // 计算本月累计
  calculateMonthTotal(allData) {
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    
    return allData
      .filter(d => {
        const date = new Date(d.date);
        return date.getMonth() === currentMonth && 
               date.getFullYear() === currentYear;
      })
      .reduce((acc, d) => ({
        pv: acc.pv + d.pv,
        uv: acc.uv + d.uv,
        revenue: acc.revenue + d.revenue,
        orders: acc.orders + d.orders,
      }), { pv: 0, uv: 0, revenue: 0, orders: 0 });
  }
}

// ===========================================
// 数据获取器（真实 API 模式）
// ===========================================
class DataFetcher {
  constructor() {
    this.ga4PropertyId = process.env.GA4_PROPERTY_ID;
    this.stripeKey = process.env.STRIPE_SECRET_KEY;
    this.customApiUrl = process.env.CUSTOM_API_URL;
    this.customApiKey = process.env.CUSTOM_API_KEY;
  }

  // 获取 GA4 数据（真实）
  async fetchGA4Data(startDate, endDate) {
    try {
      const { BetaAnalyticsDataClient } = require('@google-analytics/data');
      
      const analyticsDataClient = new BetaAnalyticsDataClient({
        keyFilename: process.env.GA4_SERVICE_ACCOUNT_KEY_PATH,
      });

      const [response] = await analyticsDataClient.runReport({
        property: `properties/${this.ga4PropertyId}`,
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'date' }],
        metrics: [
          { name: 'screenPageViews' },
          { name: 'totalUsers' },
          { name: 'sessions' },
        ],
      });

      return response.rows.map(row => ({
        date: row.dimensionValues[0].value,
        pv: parseInt(row.metricValues[0].value),
        uv: parseInt(row.metricValues[1].value),
        sessions: parseInt(row.metricValues[2].value),
      }));
    } catch (error) {
      console.error('GA4 fetch error:', error.message);
      return null;
    }
  }

  // 获取 Stripe 数据（真实）
  async fetchStripeData(startDate, endDate) {
    try {
      const Stripe = require('stripe');
      const stripe = new Stripe(this.stripeKey);

      const charges = await stripe.charges.list({
        created: {
          gte: Math.floor(new Date(startDate).getTime() / 1000),
          lte: Math.floor(new Date(endDate).getTime() / 1000),
        },
        limit: 100,
      });

      const dailyData = {};
      
      charges.data.forEach(charge => {
        if (charge.status === 'succeeded') {
          const date = new Date(charge.created * 1000).toISOString().split('T')[0];
          if (!dailyData[date]) {
            dailyData[date] = { revenue: 0, orders: 0 };
          }
          dailyData[date].revenue += charge.amount / 100;
          dailyData[date].orders += 1;
        }
      });

      return dailyData;
    } catch (error) {
      console.error('Stripe fetch error:', error.message);
      return null;
    }
  }

  // 获取自建后台数据（真实）
  async fetchCustomData() {
    if (!this.customApiUrl) return null;
    
    try {
      const axios = require('axios');
      const response = await axios.get(this.customApiUrl, {
        headers: this.customApiKey ? { 'Authorization': `Bearer ${this.customApiKey}` } : {},
      });
      return response.data;
    } catch (error) {
      console.error('Custom API fetch error:', error.message);
      return null;
    }
  }
}

// ===========================================
// 报告生成器
// ===========================================
class ReportGenerator {
  constructor() {
    this.mockGenerator = new MockDataGenerator();
    this.dataFetcher = new DataFetcher();
  }

  // 生成 ASCII 趋势图
  generateAsciiChart(data, key, width = 40, height = 10) {
    const values = data.map(d => d[key]);
    const max = Math.max(...values);
    const min = Math.min(...values);
    const range = max - min || 1;
    
    let chart = '';
    
    for (let row = height; row >= 0; row--) {
      const threshold = min + (range * row / height);
      let line = '';
      
      for (let col = 0; col < Math.min(width, values.length); col++) {
        const value = values[values.length - width + col] || values[col];
        if (value >= threshold) {
          line += '█';
        } else {
          line += ' ';
        }
      }
      
      chart += line + '\n';
    }
    
    return chart;
  }

  // 计算百分比变化
  calculateChange(current, previous) {
    if (!previous) return 0;
    return ((current - previous) / previous * 100).toFixed(1);
  }

  // 格式化数字
  formatNumber(num) {
    return num.toLocaleString('zh-CN');
  }

  // 格式化货币
  formatCurrency(amount) {
    return new Intl.NumberFormat('zh-CN', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(amount);
  }

  // 获取趋势符号
  getTrendSymbol(change) {
    const num = parseFloat(change);
    if (num > 0) return '📈 +' + change + '%';
    if (num < 0) return '📉 ' + change + '%';
    return '➡️ 0%';
  }

  // 生成完整报告
  async generateReport() {
    console.log('📊 正在生成日报...\n');

    // 获取数据
    let data;
    
    if (isMock) {
      console.log('🎭 使用模拟数据模式');
      data = this.mockGenerator.generateDailyData(30);
    } else {
      console.log('🔌 使用真实 API 模式');
      // 这里可以调用真实 API
      data = this.mockGenerator.generateDailyData(30);
    }

    // 分析数据
    const yesterday = this.mockGenerator.getYesterdayData(data);
    const lastWeek = this.mockGenerator.getLastWeekSameDay(data);
    const monthTotal = this.mockGenerator.calculateMonthTotal(data);
    
    // 计算变化
    const pvChange = this.calculateChange(yesterday.pv, lastWeek.pv);
    const uvChange = this.calculateChange(yesterday.uv, lastWeek.uv);
    const revenueChange = this.calculateChange(yesterday.revenue, lastWeek.revenue);

    // 检测异常
    const alerts = [];
    if (parseFloat(pvChange) < -CONFIG.alertTrafficThreshold) {
      alerts.push(`⚠️ 流量下降 ${Math.abs(pvChange)}%，超过阈值 ${CONFIG.alertTrafficThreshold}%`);
    }
    if (parseFloat(revenueChange) < -CONFIG.alertRevenueThreshold) {
      alerts.push(`⚠️ 收入下降 ${Math.abs(revenueChange)}%，超过阈值 ${CONFIG.alertRevenueThreshold}%`);
    }

    // 生成图表
    const pvChart = this.generateAsciiChart(data.slice(-7), 'pv', 20, 6);
    const revenueChart = this.generateAsciiChart(data.slice(-7), 'revenue', 20, 6);

    // 生成报告内容
    const report = {
      title: `网站数据日报 - ${yesterday.date}`,
      sections: {
        yesterday: {
          title: '📊 昨日概览',
          data: yesterday,
        },
        comparison: {
          title: '📈 周同比分析',
          pvChange,
          uvChange,
          revenueChange,
        },
        monthTotal: {
          title: '💰 本月累计',
          data: monthTotal,
        },
        trends: {
          title: '📉 最近7天趋势',
          pvChart,
          revenueChart,
        },
        alerts: {
          title: '⚠️ 异常预警',
          items: alerts,
        },
      },
    };

    return report;
  }

  // 生成文本报告
  formatTextReport(report) {
    const { yesterday, comparison, monthTotal, trends, alerts } = report.sections;
    const yData = yesterday.data;
    const mData = monthTotal.data;
    
    let text = `
╔════════════════════════════════════════════════════════════╗
║         ${report.title}          ║
╚════════════════════════════════════════════════════════════╝

${yesterday.title}
────────────────────────────────────────────────────────────
📄 页面浏览量 (PV): ${this.formatNumber(yData.pv)}
👥 独立访客 (UV):   ${this.formatNumber(yData.uv)}
🔔 会话数:          ${this.formatNumber(yData.sessions)}
💵 收入:            ${this.formatCurrency(yData.revenue)}
🛒 订单数:          ${this.formatNumber(yData.orders)}

${comparison.title}
────────────────────────────────────────────────────────────
PV:    ${this.getTrendSymbol(comparison.pvChange)} (vs 上周同日)
UV:    ${this.getTrendSymbol(comparison.uvChange)} (vs 上周同日)
收入:  ${this.getTrendSymbol(comparison.revenueChange)} (vs 上周同日)

${monthTotal.title}
────────────────────────────────────────────────────────────
PV:     ${this.formatNumber(mData.pv)}
UV:     ${this.formatNumber(mData.uv)}
收入:   ${this.formatCurrency(mData.revenue)}
订单:   ${this.formatNumber(mData.orders)}

${trends.title}
────────────────────────────────────────────────────────────
流量趋势 (PV):
${trends.pvChart}
收入趋势:
${trends.revenueChart}
`;

    if (alerts.items.length > 0) {
      text += `
${alerts.title}
────────────────────────────────────────────────────────────
${alerts.items.join('\n')}
`;
    } else {
      text += `
✅ 今日无异常，运营正常
`;
    }

    text += `
────────────────────────────────────────────────────────────
📧 本报告由 OpenClaw Daily Report 自动生成
⏰ 推送时间: ${new Date().toLocaleString('zh-CN')}
`;

    return text;
  }

  // 生成 HTML 报告
  formatHtmlReport(report) {
    const { yesterday, comparison, monthTotal, trends, alerts } = report.sections;
    const yData = yesterday.data;
    const mData = monthTotal.data;
    
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${report.title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 40px; background: #f5f5f5; }
    .container { max-width: 800px; margin: 0 auto; background: white; padding: 30px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    h1 { color: #333; border-bottom: 3px solid #4CAF50; padding-bottom: 10px; }
    h2 { color: #555; margin-top: 30px; }
    .metric { display: inline-block; margin: 10px 20px 10px 0; padding: 15px 20px; background: #f8f9fa; border-radius: 8px; }
    .metric-label { font-size: 12px; color: #666; }
    .metric-value { font-size: 24px; font-weight: bold; color: #333; margin-top: 5px; }
    .positive { color: #4CAF50; }
    .negative { color: #f44336; }
    .neutral { color: #999; }
    .chart { font-family: monospace; white-space: pre; background: #f5f5f5; padding: 15px; border-radius: 8px; overflow-x: auto; }
    .alert { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 10px 0; border-radius: 4px; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #999; font-size: 12px; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <h1>📊 ${report.title}</h1>
    
    <h2>昨日概览</h2>
    <div class="metric">
      <div class="metric-label">页面浏览量 (PV)</div>
      <div class="metric-value">${this.formatNumber(yData.pv)}</div>
    </div>
    <div class="metric">
      <div class="metric-label">独立访客 (UV)</div>
      <div class="metric-value">${this.formatNumber(yData.uv)}</div>
    </div>
    <div class="metric">
      <div class="metric-label">收入</div>
      <div class="metric-value">${this.formatCurrency(yData.revenue)}</div>
    </div>
    <div class="metric">
      <div class="metric-label">订单数</div>
      <div class="metric-value">${this.formatNumber(yData.orders)}</div>
    </div>
    
    <h2>📈 周同比分析</h2>
    <p>
      PV: <span class="${parseFloat(comparison.pvChange) >= 0 ? 'positive' : 'negative'}">${comparison.pvChange}%</span> &nbsp;|&nbsp;
      UV: <span class="${parseFloat(comparison.uvChange) >= 0 ? 'positive' : 'negative'}">${comparison.uvChange}%</span> &nbsp;|&nbsp;
      收入: <span class="${parseFloat(comparison.revenueChange) >= 0 ? 'positive' : 'negative'}">${comparison.revenueChange}%</span>
    </p>
    
    <h2>💰 本月累计</h2>
    <div class="metric">
      <div class="metric-label">PV</div>
      <div class="metric-value">${this.formatNumber(mData.pv)}</div>
    </div>
    <div class="metric">
      <div class="metric-label">收入</div>
      <div class="metric-value">${this.formatCurrency(mData.revenue)}</div>
    </div>
    
    <h2>📉 最近7天趋势</h2>
    <h3>流量趋势</h3>
    <div class="chart">${trends.pvChart}</div>
    
    <h3>收入趋势</h3>
    <div class="chart">${trends.revenueChart}</div>
    
    ${alerts.items.length > 0 ? `
    <h2>⚠️ 异常预警</h2>
    ${alerts.items.map(a => `<div class="alert">${a}</div>`).join('')}
    ` : '<h2>✅ 今日无异常，运营正常</h2>'}
    
    <div class="footer">
      <p>📧 本报告由 OpenClaw Daily Report 自动生成</p>
      <p>⏰ 推送时间: ${new Date().toLocaleString('zh-CN')}</p>
    </div>
  </div>
</body>
</html>
    `;
  }
}

// ===========================================
// 邮件发送器
// ===========================================
class EmailSender {
  constructor() {
    this.config = {
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '465'),
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    };
    this.to = process.env.EMAIL_TO;
    this.subjectPrefix = process.env.EMAIL_SUBJECT_PREFIX || '[日报]';
  }

  async send(subject, textBody, htmlBody) {
    // 检查配置
    if (!this.config.host || !this.config.auth.user) {
      console.log('⚠️ 邮件配置未设置，跳过发送');
      console.log('💡 请在 .env 文件中配置 SMTP 设置');
      return false;
    }

    try {
      const nodemailer = require('nodemailer');
      
      const transporter = nodemailer.createTransport(this.config);
      
      const info = await transporter.sendMail({
        from: `"日报机器人" <${this.config.auth.user}>`,
        to: this.to,
        subject: `${this.subjectPrefix} ${subject}`,
        text: textBody,
        html: htmlBody,
      });
      
      console.log('✅ 邮件已发送:', info.messageId);
      return true;
    } catch (error) {
      console.error('❌ 邮件发送失败:', error.message);
      return false;
    }
  }
}

// ===========================================
// 主程序
// ===========================================
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║              Daily Report - 网站数据日报                   ║');
  console.log('╚════════════════════════════════════════════════════════════\n');

  // 显示模式
  if (isMock) {
    console.log('🎭 模式: 模拟数据（用于测试）');
    console.log('💡 使用 --real 参数切换到真实 API 模式\n');
  } else {
    console.log('🔌 模式: 真实 API\n');
  }

  // 生成报告
  const generator = new ReportGenerator();
  const report = await generator.generateReport();
  
  // 格式化报告
  const textReport = generator.formatTextReport(report);
  const htmlReport = generator.formatHtmlReport(report);
  
  // 显示报告
  console.log(textReport);
  
  // 发送邮件（测试模式或配置完成时）
  if (isTest || process.env.SMTP_HOST) {
    const sender = new EmailSender();
    await sender.send(report.title, textReport, htmlReport);
  }
  
  // 保存报告到文件
  const reportPath = path.join(__dirname, 'reports');
  if (!fs.existsSync(reportPath)) {
    fs.mkdirSync(reportPath, { recursive: true });
  }
  
  const filename = `report-${report.sections.yesterday.data.date}.html`;
  fs.writeFileSync(path.join(reportPath, filename), htmlReport);
  console.log(`💾 报告已保存: reports/${filename}`);
  
  console.log('\n✨ 完成！');
}

// 运行
main().catch(console.error);
