import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { AppText, type AppTextProps } from '@/components/common/AppText';

/** Reveals a transcript word by word, like live transcription. */
export function TypewriterText({ text, onDone, ...rest }: { text: string; onDone?: () => void } & AppTextProps) {
  const reduced = useReducedMotion();
  const words = text.split(/(\s+)/);
  const [count, setCount] = useState(reduced ? words.length : 0);

  useEffect(() => {
    if (reduced) {
      setCount(words.length);
      onDone?.();
      return;
    }
    setCount(0);
    let i = 0;
    const t = setInterval(() => {
      i += 2; // word + whitespace
      setCount(i);
      if (i >= words.length) {
        clearInterval(t);
        onDone?.();
      }
    }, 70);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, reduced]);

  return (
    <AppText {...rest} accessibilityLabel={text}>
      {words.slice(0, count).join('')}
      {count < words.length ? <AppText color="champagne">▍</AppText> : null}
    </AppText>
  );
}
