'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface DioramaStageProps {
  children: React.ReactNode;
  badge?: string;
  className?: string;
}

const SNAPPY_EASE: [number, number, number, number] = [0.65, 0.05, 0, 1];

export function DioramaStage({
  children,
  badge = 'Live Telemetry',
  className = '',
}: DioramaStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 4, ry: x * 4 });
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      animate={
        prefersReducedMotion
          ? undefined
          : {
              rotateX: tilt.rx,
              rotateY: tilt.ry,
            }
      }
      whileHover={prefersReducedMotion ? undefined : { y: -4 }}
      transition={{ duration: 0.25, ease: SNAPPY_EASE }}
      style={
        prefersReducedMotion
          ? undefined
          : {
              transformStyle: 'preserve-3d',
              transformPerspective: 900,
            }
      }
      className={`relative rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.16)] p-4 sm:p-5 overflow-hidden ${className}`.trim()}
    >
      {badge && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7.2px] bg-[#DF6C4F]/20 border border-[#DF6C4F]/45 text-[11px] font-semibold text-[#F4F4ED] mb-3 tracking-[0.02em]">
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[#ECD06F] shrink-0"
          />
          <span>{badge}</span>
        </span>
      )}
      {children}
    </motion.div>
  );
}

export default DioramaStage;
