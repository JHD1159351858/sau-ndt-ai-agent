'use client';

import React, { useEffect, useRef } from 'react';

export type NdtMode = 'UT' | 'RT' | 'MT' | 'PT' | 'ET';

interface NdtOscilloscopeProps {
  mode: NdtMode;
  height?: number;
  className?: string;
}

const MODE_TELEMETRY: Record<
  NdtMode,
  { channel: string; params: string; status: string; accent: string }
> = {
  UT: {
    channel: 'CH-01 · ULTRASONIC A-SCAN',
    params: 'FREQ 5.0 MHz · VEL 5920 m/s · GAIN 42.5 dB',
    status: 'DEFECT ECHO LOCKED · d=14.2mm',
    accent: '#38BDF8',
  },
  RT: {
    channel: 'CH-02 · X-RAY ATTENUATION',
    params: 'TUBE 220 kV · 4.5 mA · DENSITY 2.45',
    status: 'WELD POROSITY PROFILE ACTIVE',
    accent: '#FB7185',
  },
  MT: {
    channel: 'CH-03 · FLUX LEAKAGE FIELD',
    params: 'YOKE AC 1800 A/m · UV-A 365 nm',
    status: 'SURFACE CRACK FLUX CAPTURED',
    accent: '#60A5FA',
  },
  PT: {
    channel: 'CH-04 · CAPILLARY FLUORESCENCE',
    params: 'DWELL 15 min · UV 1450 μW/cm²',
    status: 'MICRO-FISSURE INDICATION CLEAR',
    accent: '#34D399',
  },
  ET: {
    channel: 'CH-05 · IMPEDANCE PLANE (Z)',
    params: 'DRIVE 120 kHz · PHASE 68.4° · δ=0.82mm',
    status: 'PHASE SHIFT ANOMALY DETECTED',
    accent: '#FBBF24',
  },
};

export const NdtOscilloscope: React.FC<NdtOscilloscopeProps> = ({
  mode,
  height = 148,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meta = MODE_TELEMETRY[mode];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawGrid = (w: number, h: number) => {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
      ctx.lineWidth = 1;
      const cols = 10;
      const rows = 4;
      for (let i = 1; i < cols; i++) {
        const x = (w / cols) * i;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        const y = (h / rows) * j;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    };

    const drawUT = (w: number, h: number, t: number) => {
      const baseY = h * 0.78;
      // 缺陷报警闸门 Gate-A
      const gateX1 = w * 0.42;
      const gateX2 = w * 0.62;
      const gateY = h * 0.44;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
      ctx.fillRect(gateX1, gateY, gateX2 - gateX1, baseY - gateY);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(gateX1, gateY);
      ctx.lineTo(gateX2, gateY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 扫描光标线
      const sweepX = ((t * 0.28) % 1) * w;
      const gradSweep = ctx.createLinearGradient(sweepX - 40, 0, sweepX, 0);
      gradSweep.addColorStop(0, 'rgba(56, 189, 248, 0)');
      gradSweep.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
      ctx.fillStyle = gradSweep;
      ctx.fillRect(sweepX - 40, 0, 40, h);

      // A 扫描波形（始波 + 移动微幅缺陷回波 + 底波 + 实时草状杂波）
      ctx.beginPath();
      const defectCenter = 0.51 + Math.sin(t * 1.4) * 0.025;
      const defectAmp = 0.48 + Math.sin(t * 2.6) * 0.07;

      for (let x = 0; x <= w; x += 2) {
        const nx = x / w;
        // 始波 (0.08)
        const initPulse = Math.exp(-Math.pow((nx - 0.08) / 0.018, 2)) * 0.68;
        // 缺陷回波 (~0.51)
        const defPulse =
          Math.exp(-Math.pow((nx - defectCenter) / 0.014, 2)) *
          defectAmp *
          Math.abs(Math.cos((nx - defectCenter) * 190));
        // 底波 (0.86)
        const backPulse = Math.exp(-Math.pow((nx - 0.86) / 0.02, 2)) * 0.58;
        // 微小高频噪声
        const noise = (Math.sin(nx * 140 + t * 14) * 0.014 + Math.cos(nx * 270 - t * 18) * 0.01);
        const amp = Math.min(0.86, Math.max(0, initPulse + defPulse + backPulse + Math.abs(noise)));
        const y = baseY - amp * h * 0.72;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(56, 189, 248, 0.65)';
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 缺陷峰标记点
      const peakX = defectCenter * w;
      const peakY = baseY - defectAmp * h * 0.72;
      ctx.beginPath();
      ctx.arc(peakX, peakY, 4 + Math.sin(t * 6) * 1.2, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
    };

    const drawRT = (w: number, h: number, t: number) => {
      // 模拟焊缝截面射线底片带
      const bandY = h * 0.2;
      const bandH = h * 0.34;
      const grad = ctx.createLinearGradient(0, bandY, 0, bandY + bandH);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0.08)');
      grad.addColorStop(0.5, 'rgba(226, 232, 240, 0.22)');
      grad.addColorStop(1, 'rgba(148, 163, 184, 0.08)');
      ctx.fillStyle = grad;
      ctx.fillRect(16, bandY, w - 32, bandH);

      // 模拟射线底片上的气孔/夹渣暗影
      const pores = [
        { x: 0.32, y: 0.36, r: 5 },
        { x: 0.37, y: 0.4, r: 3.5 },
        { x: 0.61, y: 0.35, r: 6.5 },
      ];
      pores.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
        ctx.fill();
      });

      // 实时光密度扫描线
      const scanX = 16 + (((t * 0.25) % 1) * (w - 32));
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(scanX, bandY - 6);
      ctx.lineTo(scanX, h - 10);
      ctx.stroke();

      // 下方灰度衰减曲线
      const baseY = h * 0.84;
      ctx.beginPath();
      for (let x = 16; x <= w - 16; x += 2) {
        const nx = x / w;
        let dip = 0;
        pores.forEach((p) => {
          dip += Math.exp(-Math.pow((nx - p.x) / 0.022, 2)) * (p.r * 3.8);
        });
        const ripple = Math.sin(nx * 50 + t * 5) * 1.5;
        const y = baseY - 22 + dip + ripple;
        if (x === 16) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(251, 113, 133, 0.6)';
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    const drawMT = (w: number, h: number, t: number) => {
      // 工件表面线与中部微裂纹缺口
      const surfY = h * 0.56;
      ctx.fillStyle = 'rgba(30, 58, 138, 0.35)';
      ctx.fillRect(16, surfY, w - 32, h - surfY - 12);
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(16, surfY);
      ctx.lineTo(w * 0.485, surfY);
      ctx.lineTo(w * 0.5, surfY + 22);
      ctx.lineTo(w * 0.515, surfY);
      ctx.lineTo(w - 16, surfY);
      ctx.stroke();

      // 磁力线（在裂纹处向上逸出形成拱形漏磁场）
      for (let i = 0; i < 4; i++) {
        const yOff = surfY + 8 + i * 9;
        ctx.beginPath();
        for (let x = 20; x <= w - 20; x += 4) {
          const dist = (x - w * 0.5) / (w * 0.09);
          const arch = Math.exp(-dist * dist) * (36 - i * 4 + Math.sin(t * 3 + i) * 3);
          const y = yOff - arch;
          if (x === 20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(96, 165, 250, ${0.75 - i * 0.14})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // 动态吸附在漏磁场上的荧光磁粉微粒
      for (let p = 0; p < 18; p++) {
        const phase = (t * 0.9 + p * 0.37) % 1;
        const spread = (p % 2 === 0 ? 1 : -1) * (1 - phase) * 34;
        const px = w * 0.5 + spread + Math.sin(t * 4 + p) * 2;
        const py = surfY - 4 - Math.sin(phase * Math.PI) * 16 - (p % 3) * 3;
        ctx.beginPath();
        ctx.arc(px, py, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = p % 3 === 0 ? '#FBBF24' : '#38BDF8';
        ctx.fill();
      }
    };

    const drawPT = (w: number, h: number, t: number) => {
      // 模拟表面开口细微裂纹网络 + 紫外光荧光渗透显像
      const cx = w * 0.5;
      const cy = h * 0.52;
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.5);

      // 紫外扫描光斑
      const uvX = w * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.9)));
      const uvGrad = ctx.createRadialGradient(uvX, cy, 4, uvX, cy, 78);
      uvGrad.addColorStop(0, 'rgba(52, 211, 153, 0.25)');
      uvGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = uvGrad;
      ctx.fillRect(0, 0, w, h);

      // 分叉疲劳微裂纹路径
      ctx.strokeStyle = `rgba(52, 211, 153, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#34D399';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 85, cy + 16);
      ctx.lineTo(cx - 42, cy - 4);
      ctx.lineTo(cx - 10, cy + 6);
      ctx.lineTo(cx + 28, cy - 14);
      ctx.lineTo(cx + 82, cy - 2);
      ctx.moveTo(cx - 10, cy + 6);
      ctx.lineTo(cx + 12, cy + 26);
      ctx.moveTo(cx + 28, cy - 14);
      ctx.lineTo(cx + 50, cy - 30);
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    const drawET = (w: number, h: number, t: number) => {
      // 涡流阻抗平面（李萨如 8 字形相位缺陷轨迹）
      const cx = w * 0.5;
      const cy = h * 0.52;
      const rx = Math.min(w * 0.3, 110);
      const ry = h * 0.34;

      // 坐标十字轴
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - rx - 24, cy);
      ctx.lineTo(cx + rx + 24, cy);
      ctx.moveTo(cx, cy - ry - 12);
      ctx.lineTo(cx, cy + ry + 12);
      ctx.stroke();

      // 8 字形阻抗轨迹
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const a = (i / 140) * Math.PI * 2;
        const x = cx + Math.sin(a) * rx;
        const y = cy + Math.sin(a * 2 + 0.35) * ry * 0.85;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 实时移动相位光点 + 尾迹
      const head = t * 2.1;
      for (let k = 0; k < 22; k++) {
        const a = head - k * 0.06;
        const x = cx + Math.sin(a) * rx;
        const y = cy + Math.sin(a * 2 + 0.35) * ry * 0.85;
        ctx.beginPath();
        ctx.arc(x, y, k === 0 ? 4.5 : Math.max(1.2, 3.4 - k * 0.12), 0, Math.PI * 2);
        ctx.fillStyle = k === 0 ? '#FEF08A' : `rgba(251, 191, 36, ${0.85 - k * 0.038})`;
        ctx.fill();
      }
    };

    const render = (now: number) => {
      const t = (now - startTime) / 1000;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      drawGrid(w, h);
      if (mode === 'UT') drawUT(w, h, t);
      else if (mode === 'RT') drawRT(w, h, t);
      else if (mode === 'MT') drawMT(w, h, t);
      else if (mode === 'PT') drawPT(w, h, t);
      else drawET(w, h, t);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [mode]);

  return (
    <div
      className={`rounded-xl bg-slate-950/85 border border-sky-400/20 overflow-hidden shadow-inner ${className}`}
    >
      {/* 顶部仪表遥测条 */}
      <div className="px-3 py-1.5 border-b border-slate-800/90 flex items-center justify-between gap-2 text-[10px] font-mono-tech">
        <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
          <span
            className="w-1.5 h-1.5 rounded-full animate-scan"
            style={{ backgroundColor: meta.accent }}
          />
          {meta.channel}
        </span>
        <span className="text-slate-400 hidden sm:inline">{meta.params}</span>
      </div>

      {/* 60fps 实时示波画布 */}
      <div style={{ height: `${height}px` }} className="relative w-full">
        <canvas ref={canvasRef} className="w-full h-full block" />
        <div
          className="absolute bottom-1.5 right-2.5 font-mono-tech text-[10px] px-2 py-0.5 rounded bg-slate-900/85 border border-slate-700/70"
          style={{ color: meta.accent }}
        >
          {meta.status}
        </div>
      </div>
    </div>
  );
};
