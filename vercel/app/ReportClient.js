'use client';

import { useState, useEffect } from 'react';
import reportData from '../data/report.json';

export default function ReportClient() {
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);

  const formatNumber = (num) => {
    return num?.toLocaleString('zh-CN') || '0';
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('zh-CN', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(amount || 0);
  };

  const getTrendClass = (change) => {
    const num = parseFloat(change);
    if (num > 0) return 'positive';
    if (num < 0) return 'negative';
    return 'neutral';
  };

  const getTrendSymbol = (change) => {
    const num = parseFloat(change);
    if (num > 0) return `📈 +${change}%`;
    if (num < 0) return `📉 ${change}%`;
    return '➡️ 0%';
  };

  if (!mounted) return null;

  return (
    <div className="container">
      <h1>📊 {reportData.title}</h1>
      
      <section>
        <h2>昨日概览</h2>
        <div className="metrics">
          <div className="metric">
            <div className="metric-label">页面浏览量 (PV)</div>
            <div className="metric-value">{formatNumber(reportData.yesterday?.pv)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">独立访客 (UV)</div>
            <div className="metric-value">{formatNumber(reportData.yesterday?.uv)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">会话数</div>
            <div className="metric-value">{formatNumber(reportData.yesterday?.sessions)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">收入</div>
            <div className="metric-value">{formatCurrency(reportData.yesterday?.revenue)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">订单数</div>
            <div className="metric-value">{formatNumber(reportData.yesterday?.orders)}</div>
          </div>
        </div>
      </section>

      <section>
        <h2>📈 周同比分析</h2>
        <div className="comparison">
          <div className="comparison-item">
            <span>PV:</span>
            <span className={getTrendClass(reportData.comparison?.pvChange)}>
              {getTrendSymbol(reportData.comparison?.pvChange)}
            </span>
          </div>
          <div className="comparison-item">
            <span>UV:</span>
            <span className={getTrendClass(reportData.comparison?.uvChange)}>
              {getTrendSymbol(reportData.comparison?.uvChange)}
            </span>
          </div>
          <div className="comparison-item">
            <span>收入:</span>
            <span className={getTrendClass(reportData.comparison?.revenueChange)}>
              {getTrendSymbol(reportData.comparison?.revenueChange)}
            </span>
          </div>
        </div>
      </section>

      <section>
        <h2>💰 本月累计</h2>
        <div className="metrics">
          <div className="metric">
            <div className="metric-label">PV</div>
            <div className="metric-value">{formatNumber(reportData.monthTotal?.pv)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">UV</div>
            <div className="metric-value">{formatNumber(reportData.monthTotal?.uv)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">收入</div>
            <div className="metric-value">{formatCurrency(reportData.monthTotal?.revenue)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">订单</div>
            <div className="metric-value">{formatNumber(reportData.monthTotal?.orders)}</div>
          </div>
        </div>
      </section>

      <section>
        <h2>📉 最近7天趋势</h2>
        <div className="trend-section">
          <h3>流量趋势 (PV)</h3>
          <pre className="chart">{reportData.trends?.pvChart}</pre>
        </div>
        <div className="trend-section">
          <h3>收入趋势</h3>
          <pre className="chart">{reportData.trends?.revenueChart}</pre>
        </div>
      </section>

      {reportData.alerts?.items?.length > 0 ? (
        <section>
          <h2>⚠️ 异常预警</h2>
          {reportData.alerts.items.map((alert, idx) => (
            <div key={idx} className="alert">{alert}</div>
          ))}
        </section>
      ) : (
        <section>
          <h2 className="normal">✅ 今日无异常，运营正常</h2>
        </section>
      )}

      <footer>
        <p>📧 本报告由 OpenClaw Daily Report 自动生成</p>
        <p>⏰ 推送时间: {reportData.generatedAt}</p>
      </footer>

      <style jsx global>{`
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          padding: 20px;
        }
        
        .container {
          max-width: 800px;
          margin: 0 auto;
          background: white;
          padding: 40px;
          border-radius: 16px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        
        h1 {
          color: #333;
          border-bottom: 4px solid #4CAF50;
          padding-bottom: 15px;
          margin-bottom: 30px;
          font-size: 28px;
        }
        
        h2 {
          color: #555;
          margin-top: 35px;
          margin-bottom: 20px;
          font-size: 20px;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        
        h2.normal {
          color: #4CAF50;
        }
        
        h3 {
          color: #666;
          margin: 20px 0 10px;
          font-size: 14px;
        }
        
        .metrics {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 15px;
        }
        
        .metric {
          padding: 20px;
          background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
          border-radius: 12px;
          text-align: center;
          transition: transform 0.2s;
        }
        
        .metric:hover {
          transform: translateY(-3px);
        }
        
        .metric-label {
          font-size: 12px;
          color: #666;
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .metric-value {
          font-size: 26px;
          font-weight: bold;
          color: #333;
        }
        
        .comparison {
          display: flex;
          flex-wrap: wrap;
          gap: 20px;
        }
        
        .comparison-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 20px;
          background: #f8f9fa;
          border-radius: 8px;
        }
        
        .positive {
          color: #4CAF50;
          font-weight: bold;
        }
        
        .negative {
          color: #f44336;
          font-weight: bold;
        }
        
        .neutral {
          color: #999;
        }
        
        .trend-section {
          margin: 20px 0;
        }
        
        .chart {
          font-family: 'Courier New', monospace;
          white-space: pre;
          background: #f5f5f5;
          padding: 20px;
          border-radius: 8px;
          overflow-x: auto;
          font-size: 14px;
          line-height: 1.4;
        }
        
        .alert {
          background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%);
          border-left: 4px solid #ffc107;
          padding: 15px 20px;
          margin: 10px 0;
          border-radius: 8px;
          color: #856404;
        }
        
        footer {
          margin-top: 50px;
          padding-top: 30px;
          border-top: 2px solid #eee;
          color: #999;
          font-size: 12px;
          text-align: center;
        }
        
        footer p {
          margin: 5px 0;
        }
        
        @media (max-width: 600px) {
          .container {
            padding: 20px;
          }
          
          .metrics {
            grid-template-columns: repeat(2, 1fr);
          }
          
          .metric-value {
            font-size: 20px;
          }
        }
      `}</style>
    </div>
  );
}
