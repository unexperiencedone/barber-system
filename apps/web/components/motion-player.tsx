'use client';
/**
 * Plays one of SalonChalo's Remotion films (remotion/) inside the app with @remotion/player. Loaded lazily (next/dynamic)
 * by the intro and the booked moment, so pages that don't show a film never download Remotion.
 * Licence: Remotion is free for individuals and companies of up to 3 people; a company licence is needed beyond that.
 */
import { Player, Thumbnail, type PlayerRef } from '@remotion/player';
import { useEffect, useRef } from 'react';
import { BOOKED_FRAMES, Booked, type BookedProps } from '@/remotion/booked';
import { BRAND_FRAMES, BrandIntro, GUIDE_FRAMES, Guide } from '@/remotion/guide';
import { FPS, H, W } from '@/remotion/theme';

type Film =
  { film: 'guide' | 'brand'; inputProps: { appName: string } } | { film: 'booked'; inputProps: BookedProps };

const frame = { compositionWidth: W, compositionHeight: H, fps: FPS };
const fill = { width: '100%', height: '100%' };

export function MotionPlayer({
  onEnded,
  controls = false,
  still = false,
  ...f
}: Film & {
  onEnded?: () => void;
  /** Dev preview: scrub bar and play button. */
  controls?: boolean;
  /** Reduced motion: show the last frame, don't animate. */
  still?: boolean;
}) {
  const ref = useRef<PlayerRef>(null);
  useEffect(() => {
    const p = ref.current;
    if (!p || !onEnded) return;
    p.addEventListener('ended', onEnded);
    return () => p.removeEventListener('ended', onEnded);
  }, [onEnded]);

  // The Player's clock runs on Web Audio, which browsers keep frozen until the person has touched the page. So a
  // film with no sound plays muted (no audio clock), and the booked chime only plays after a tap (Confirm is one).
  const canSound =
    f.film === 'booked' &&
    (typeof navigator === 'undefined' || (navigator.userActivation?.hasBeenActive ?? true));
  const common = {
    ...frame,
    initiallyMuted: !canSound,
    numberOfSharedAudioTags: 0,
    moveToBeginningWhenEnded: false, // hold the last frame (the guide's 'Get started' sits on it)
    style: fill,
    acknowledgeRemotionLicense: true,
    controls,
    autoPlay: !controls,
    clickToPlay: controls,
    doubleClickToFullscreen: false,
    spaceKeyToPlayOrPause: controls,
  };

  if (f.film === 'booked') {
    return still ? (
      <Thumbnail
        component={Booked}
        inputProps={f.inputProps}
        durationInFrames={BOOKED_FRAMES}
        frameToDisplay={BOOKED_FRAMES - 1}
        {...frame}
        style={fill}
      />
    ) : (
      <Player
        ref={ref}
        component={Booked}
        inputProps={f.inputProps}
        durationInFrames={BOOKED_FRAMES}
        {...common}
      />
    );
  }
  return f.film === 'guide' ? (
    <Player
      ref={ref}
      component={Guide}
      inputProps={f.inputProps}
      durationInFrames={GUIDE_FRAMES}
      {...common}
    />
  ) : (
    <Player
      ref={ref}
      component={BrandIntro}
      inputProps={f.inputProps}
      durationInFrames={BRAND_FRAMES}
      {...common}
    />
  );
}
