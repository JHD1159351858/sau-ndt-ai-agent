'use client';

import React from 'react';

/** 轻量动态航空雷达与声波横幅背景装饰层 */
export const WaveBannerBg: React.FC = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
    {/* 精密坐标细网格 */}
    <div
      className="absolute inset-0 opacity-20"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
      }}
    />

    {/* 缓慢水平激光扫光 */}
    <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-sky-400/12 to-transparent animate-laser-sweep" />

    {/* 右侧旋转雷达准星 */}
    <svg
      className="absolute -right-12 -top-14 w-56 h-56 text-sky-400/20 animate-radar-spin"
      viewBox="0 0 200 200"
      fill="none"
    >
      <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
      <circle cx="100" cy="100" r="56" stroke="currentColor" strokeWidth="1" strokeOpacity="0.6" />
      <path d="M100 100 L186 100 A86 86 0 0 0 144 26 Z" fill="url(#radarCone)" />
      <defs>
        <linearGradient id="radarCone" x1="100" y1="100" x2="170" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" stopOpacity="0.35" />
          <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>

    {/* 底部流光边界线 */}
    <div className="absolute bottom-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-sky-400/50 to-transparent" />
  </div>
);
