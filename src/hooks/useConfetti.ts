import { useCallback, useEffect } from 'react';
import { clearConfettiCanvas, launchConfettiBurst } from '../lib/confetti';

interface ConfettiOptions {
  confettiEnabled: boolean;
}

export function useConfetti({ confettiEnabled }: ConfettiOptions) {
  const launchConfetti = useCallback(() => {
    if (!confettiEnabled) return;
    launchConfettiBurst(90);
  }, [confettiEnabled]);

  const clearConfetti = useCallback(() => {
    clearConfettiCanvas();
  }, []);

  useEffect(() => {
    return () => {
      clearConfettiCanvas();
    };
  }, []);

  return { launchConfetti, clearConfetti };
}
