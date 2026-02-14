'use client';

import { useState, useRef, MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import './landing.css';
import DollarRain from './components/DollarRain';

export default function Home() {
  const router = useRouter();
  const [expandingId, setExpandingId] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const blurRef = useRef<HTMLDivElement>(null);

  const handleNavigate = (path: string, id: string) => {
    setExpandingId(id);
    setTimeout(() => {
      router.push(path);
    }, 600);
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!titleRef.current || !blurRef.current) return;

    // Get relative position inside the title box
    const rect = titleRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // We want to reveal a blurred version of the text at this position
    // We can do this by setting a clip-path or mask on a duplicate layer
    // Or, simplifying: Update CSS variable for the mask position on the blurry layer
    blurRef.current.style.setProperty('--x', `${x}px`);
    blurRef.current.style.setProperty('--y', `${y}px`);
    blurRef.current.style.opacity = '1';
  };

  const handleMouseLeave = () => {
    if (blurRef.current) blurRef.current.style.opacity = '0';
  }

  return (
    <div className={`landing-body ${expandingId ? 'navigating' : ''}`}>
      <DollarRain />

      {/* Title Box with Vicinity Blur */}
      {/* 
         Logic: Two layers.
         1. Bottom: Standard sharp text.
         2. Top: Fully blurred text, hidden by a mask.
         The mask is a radial gradient that moves with the cursor.
      */}
      <div
        className="title-container relative inline-block border-2 border-white/20 rounded-xl p-8 cursor-default"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Base Layer (Sharp) */}
        <h1 ref={titleRef} className="hela-title relative z-10 text-9xl font-black text-white tracking-widest uppercase m-0">
          HeLa Pe
        </h1>

        {/* Blur Layer (Masked) */}
        <h1
          ref={blurRef}
          className="hela-title absolute top-8 left-8 z-20 text-9xl font-black text-white tracking-widest uppercase m-0 pointer-events-none"
          style={{
            filter: 'blur(8px)',
            maskImage: 'radial-gradient(circle 80px at var(--x, 50%) var(--y, 50%), black 0%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(circle 80px at var(--x, 50%) var(--y, 50%), black 0%, transparent 100%)',
            opacity: 0,
            transition: 'opacity 0.2s',
          }}
        >
          HeLa Pe
        </h1>
      </div>

      <div className="portals-container">
        {/* Employer Button */}
        <div
          className={`portal-btn ${expandingId === 'hr' ? 'expanding' : ''}`}
          onClick={() => handleNavigate('/dashboard/hr', 'hr')}
        >
          <h3>Employer</h3>
          <p>Portal</p>
        </div>

        {/* Employee Button */}
        <div
          className={`portal-btn ${expandingId === 'employee' ? 'expanding' : ''}`}
          onClick={() => handleNavigate('/dashboard/employee', 'employee')}
        >
          <h3>Employee</h3>
          <p>Portal</p>
        </div>
      </div>
    </div>
  );
}
