export const metadata = {
  title: '网站数据日报',
  description: '每日网站流量和收入数据报告',
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
