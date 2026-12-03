import React from 'react';
import useScrambleOnVisible from '../../hooks/useScrambleOnVisible';
import useTypeOnVisible from '../../hooks/useTypeOnVisible';

// The site's two signature text effects, for the home page. Both reserve the final text's space
// with an invisible copy, so nothing moves while the effect runs (styles in MainPage/Home.css).

// Text that arrives as random Greek and Arabic glyphs and decodes, left to right, into the real
// words when it scrolls into view. `start` (optional) holds the decode until something else is done.
export const Decode = ({ text, as: Tag = 'p', className = '', duration = 700, start }) => {
  const [ref, shown] = useScrambleOnVisible(text, duration, 0, start === undefined ? {} : { start });
  return (
    <Tag ref={ref} className={`hm-fx ${className}`}>
      <span className="hm-fx-size" aria-hidden="true">{text || '\u00a0'}</span>
      <span className="hm-fx-live" style={{ unicodeBidi: 'bidi-override', direction: 'ltr' }}>{shown}</span>
    </Tag>
  );
};

// Text typed out one character at a time, with a block cursor while it types.
export const Typed = ({ text, as: Tag = 'span', className = '', speed = 40, onDone }) => {
  const [ref, shown] = useTypeOnVisible(text, speed, { onDone });
  const typing = shown.length < text.length;
  return (
    <Tag ref={ref} className={`hm-fx ${className}`}>
      <span className="hm-fx-size" aria-hidden="true">{text}</span>
      <span className="hm-fx-live">{shown}{typing && <span className="hm-cursor" aria-hidden="true" />}</span>
    </Tag>
  );
};
