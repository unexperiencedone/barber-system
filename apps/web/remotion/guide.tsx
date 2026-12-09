import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { Finale, FINALE_FRAMES } from './scenes/finale';
import { LEAVE_FRAMES, Leave } from './scenes/leave';
import { OPEN_FRAMES, Open } from './scenes/open';
import { PICK_FRAMES, Pick } from './scenes/pick';
import { REACH_FRAMES, Reach } from './scenes/reach';
import { SEAT_FRAMES, Seat } from './scenes/seat';
import { glide } from './theme';

/** Each cut slides upward: the camera follows the thread from one scene into the next. */
const CUT = 20;
const SCENES = [OPEN_FRAMES, PICK_FRAMES, REACH_FRAMES, LEAVE_FRAMES, SEAT_FRAMES, FINALE_FRAMES];
export const GUIDE_FRAMES = SCENES.reduce((a, b) => a + b, 0) - CUT * (SCENES.length - 1);

const cut = () => (
  <TransitionSeries.Transition
    presentation={slide({ direction: 'from-bottom' })}
    timing={linearTiming({ durationInFrames: CUT, easing: glide })}
  />
);

/** First-visit guide (decision M0-R): what SalonChalo does, told by one unbroken line, ~15 s. */
export function Guide({ appName = 'SalonChalo' }: { appName?: string }) {
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence name="Open" durationInFrames={OPEN_FRAMES}>
        <Open appName={appName} />
      </TransitionSeries.Sequence>
      {cut()}
      <TransitionSeries.Sequence name="Pick" durationInFrames={PICK_FRAMES}>
        <Pick />
      </TransitionSeries.Sequence>
      {cut()}
      <TransitionSeries.Sequence name="Reach" durationInFrames={REACH_FRAMES}>
        <Reach />
      </TransitionSeries.Sequence>
      {cut()}
      <TransitionSeries.Sequence name="Leave" durationInFrames={LEAVE_FRAMES}>
        <Leave />
      </TransitionSeries.Sequence>
      {cut()}
      <TransitionSeries.Sequence name="Seat" durationInFrames={SEAT_FRAMES}>
        <Seat />
      </TransitionSeries.Sequence>
      {cut()}
      <TransitionSeries.Sequence name="Finale" durationInFrames={FINALE_FRAMES}>
        <Finale appName={appName} />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
}

/** Every later visit: just the guide's last scene, the thread coming home under the name (~3 s; user, 5 Dec 2026). */
export const BRAND_FRAMES = FINALE_FRAMES;
export function BrandIntro({ appName = 'SalonChalo' }: { appName?: string }) {
  return <Finale appName={appName} />;
}
