'use client';

import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/** 航空工业精密无损探伤声波/雷达徽标 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 34, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="1.5"
      width="37"
      height="37"
      rx="10"
      className="fill-[#0F52BA] dark:fill-[#0F2440]"
      stroke="currentColor"
      strokeOpacity="0.18"
      strokeWidth="1.2"
    />
    {/* 精密坐标刻度环 */}
    <circle
      cx="20"
      cy="20"
      r="13.5"
      stroke="#38BDF8"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeDasharray="3 3"
    />
    {/* 十字准星 */}
    <path d="M20 4.5V9M20 31V35.5M4.5 20H9M31 20H35.5" stroke="#93C5FD" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
    {/* 超声 A 扫描脉冲回波波形 */}
    <path
      d="M7.5 22H13L15.2 13L18.5 27.5L21.5 10.5L24.5 24.5L26.8 18.5L29 22H32.5"
      stroke="#FFFFFF"
      className="dark:stroke-[#38BDF8]"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* 缺陷回波信号点 */}
    <circle cx="21.5" cy="10.5" r="2" fill="#F59E0B" />
  </svg>
);
