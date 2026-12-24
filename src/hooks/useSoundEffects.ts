import { useCallback } from 'react';
import {
  playPegTick,
  playRevealChime,
  playShuffleChime,
  playWinnerFanfareSound,
} from '../lib/audio';

interface SoundEffectsOptions {
  soundEnabled: boolean;
}

export function useSoundEffects({ soundEnabled }: SoundEffectsOptions) {
  const playTick = useCallback(
    (pitchMultiplier = 1) => {
      if (soundEnabled) playPegTick(pitchMultiplier);
    },
    [soundEnabled]
  );

  const playWinnerFanfare = useCallback(() => {
    if (soundEnabled) playWinnerFanfareSound();
  }, [soundEnabled]);

  const playReveal = useCallback(() => {
    if (soundEnabled) playRevealChime();
  }, [soundEnabled]);

  const playShuffle = useCallback(() => {
    if (soundEnabled) playShuffleChime();
  }, [soundEnabled]);

  return { playTick, playWinnerFanfare, playReveal, playShuffle };
}
