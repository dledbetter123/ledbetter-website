import React, { useEffect, useRef } from 'react';
import { mountArt } from './engine';

// A live ASCII piece (see engine.js). It measures the font before drawing, so it waits for
// the web fonts to load.
export default function SynapseArt({ piece, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    let stop = () => {};
    let dead = false;
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(() => { if (!dead && ref.current) stop = mountArt(ref.current, piece); });
    return () => { dead = true; stop(); };
  }, [piece]);
  return <div ref={ref} className={`hm-ascii ${className}`.trim()} aria-hidden="true" />;
}
