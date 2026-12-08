import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '无损探伤 AI 智能体 · SAU NDT Copilot',
  description:
    '沈阳航空航天大学《无损检测概论》智慧教学与学伴平台 — 基于 Next.js + TypeScript + Tailwind + Supabase',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
