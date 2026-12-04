import type { ReactNode } from 'react';
import type { PhoneMotion } from '../types.ts';

export interface PhoneBodyProps {
  phoneMotion: PhoneMotion;
  children: ReactNode;
}

const EARPIECE = (
  <div className="earpiece" aria-hidden="true">
    <span />
    <span />
    <span />
    <span />
    <span />
  </div>
);

const SIDE_GRIPS = (
  <>
    <div className="phone-grip left" aria-hidden="true" />
    <div className="phone-grip right" aria-hidden="true" />
  </>
);

const MIC_SLIT = <div className="mic-slit" aria-hidden="true" />;

export function PhoneBody({ phoneMotion, children }: PhoneBodyProps) {
  const motionClass =
    phoneMotion === 'vibrate'
      ? ' vibrating'
      : phoneMotion === 'shake'
        ? ' shake-error'
        : '';

  return (
    <div className={`phone-body${motionClass}`}>
      {SIDE_GRIPS}
      {EARPIECE}
      {children}
      {MIC_SLIT}
    </div>
  );
}
