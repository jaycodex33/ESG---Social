import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { DotLoader } from '../common/DotLoader';

interface AuthLoadingScreenProps {
  mode: 'signin' | 'signup';
  userName?: string;
}

const STEPS_BY_MODE = {
  signin: [
    'Verifying credentials...',
    'Loading ESG & HSE modules...',
    'Preparing your dashboard...',
  ],
  signup: [
    'Creating organization profile...',
    'Configuring ESG workspace...',
    'Preparing your dashboard...',
  ],
} as const;

/** Smooth, slow-animated transition screen shown right after login or signup. */
export const AuthLoadingScreen: React.FC<AuthLoadingScreenProps> = ({ mode, userName }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const steps = STEPS_BY_MODE[mode];

  useEffect(() => {
    const t1 = window.setTimeout(() => setStepIdx(1), 550);
    const t2 = window.setTimeout(() => setStepIdx(2), 1150);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [mode]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-in relative flex h-screen w-full flex-col items-center justify-center overflow-hidden px-6 text-white"
      style={{
        animationDuration: '0.55s',
        background:
          'radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.22), transparent 42%), radial-gradient(circle at 80% 80%, rgba(13, 148, 136, 0.24), transparent 44%), linear-gradient(145deg, #021811 0%, #063626 50%, #04251a 100%)',
      }}
    >
      {/* Subtle architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center rounded-[28px] border border-white/15 bg-white/[0.06] px-8 py-10 text-center shadow-[0_32px_90px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl">
        {/* Slow rotating orbital loader */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          <div className="sustain-spin-slow absolute inset-0 rounded-full border border-dashed border-[#5EEAD4]/40" />
          <div className="sustain-spin-slow-rev absolute inset-2.5 rounded-full border border-emerald-400/30" />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-lg">
            <DotLoader size={34} />
          </div>
        </div>

        <h2 className="mt-6 text-[20px] font-extrabold tracking-tight text-white">
          {userName ? `Welcome, ${userName}` : mode === 'signin' ? 'Signing In' : 'Creating Workspace'}
        </h2>

        <p
          key={steps[stepIdx]}
          className="animate-fade-in mt-1.5 min-h-[20px] text-[12.5px] font-medium text-[#5EEAD4]"
          style={{ animationDuration: '0.5s' }}
        >
          {steps[stepIdx]}
        </p>

        {/* Smooth slow-filling progress bar */}
        <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div className="login-loading-bar h-full rounded-full bg-gradient-to-r from-[#5EEAD4] via-emerald-400 to-teal-200" />
        </div>

        <div className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-100/65">
          <ShieldCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
          <span>SUSTAIN 360 Workspace</span>
        </div>
      </div>
    </div>
  );
};
