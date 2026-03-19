# Daily Report - 网站数据日报

自动生成每日网站流量和收入数据报告，推送到企业微信邮箱。

## 功能

- 📊 自动获取 GA4 流量数据
- 💰 自动获取 Stripe 收入数据
- 📈 支持自建后台 API 数据
- 📧 推送格式化报告到邮箱
- ⏰ 定时任务（每天早上 9 点）
- ⚠️ 异常预警（流量/收入骤降）

## 安装

```bash
npm install
```

## 配置

复制环境变量模板：
```bash
cp .env.example .env
```

编辑 `.env` 填入真实凭据：

```bash
# GA4 配置
GA4_PROPERTY_ID=123456789
GA4_SERVICE_ACCOUNT_KEY_PATH=./ga4-key.json

# Stripe 配置
STRIPE_SECRET_KEY=sk_live_xxxxxxxx

# 自建后台 API
CUSTOM_API_URL=https://your-backend.com/api/stats
CUSTOM_API_KEY=your-api-key

# 邮件配置（企业微信邮箱）
SMTP_HOST=smtp.exmail.qq.com
SMTP_PORT=465
SMTP_USER=report@yourcompany.com
SMTP_PASS=your-email-password
EMAIL_TO=admin@yourcompany.com

# 报告设置
REPORT_TIME=09:00
TIMEZONE=Asia/Shanghai
```

## 使用

### 手动运行
```bash
node report.js
```

### 添加到 OpenClaw Cron
在 `~/.openclaw/cron/` 中创建定时任务：

```json
{
  "name": "daily-website-report",
  "schedule": "0 9 * * *",
  "command": "node ~/.openclaw/skills/installed/daily-report/report.js",
  "timezone": "Asia/Shanghai"
}
```

## 报告内容

1. **昨日概览**
   - 页面浏览量 (PV)
   - 独立访客 (UV)
   - 收入金额

2. **周同比分析**
   - 与上周同日对比
   - 变化百分比

3. **本月累计**
   - 本月总流量
   - 本月总收入

4. **趋势图表**
   - 最近 7 天趋势
   - 最近 30 天趋势

5. **异常预警**
   - 流量下降 > 20%
   - 收入下降 > 20%

## 技术栈

- Google Analytics Data API v1
- Stripe API
- Node.js
- Nodemailer (邮件发送)
- Chart.js (图表生成)

## 数据来源

| 来源 | 说明 |
|------|------|
| GA4 | 流量数据（PV/UV/会话） |
| Stripe | 收入数据（订单数/金额） |
| 自建后台 | 自定义业务数据 |

## License

MIT
