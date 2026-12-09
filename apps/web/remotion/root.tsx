import { Composition, Folder } from 'remotion';
import { BOOKED_FRAMES, Booked } from './booked';
import { BRAND_FRAMES, BrandIntro, GUIDE_FRAMES, Guide } from './guide';
import { FINALE_FRAMES, Finale } from './scenes/finale';
import { LEAVE_FRAMES, Leave } from './scenes/leave';
import { OPEN_FRAMES, Open } from './scenes/open';
import { PICK_FRAMES, Pick } from './scenes/pick';
import { REACH_FRAMES, Reach } from './scenes/reach';
import { SEAT_FRAMES, Seat } from './scenes/seat';
import { FPS, H, W } from './theme';

const size = { width: W, height: H, fps: FPS };

/** Remotion Studio: `pnpm --filter @barber/web motion`. The app plays the same components with <Player>. */
export function RemotionRoot() {
  return (
    <>
      <Composition id="Guide" component={Guide} durationInFrames={GUIDE_FRAMES} {...size} />
      <Composition id="BrandIntro" component={BrandIntro} durationInFrames={BRAND_FRAMES} {...size} />
      <Composition
        id="Booked"
        component={Booked}
        durationInFrames={BOOKED_FRAMES}
        {...size}
        defaultProps={{ code: 'RPKV', shop: 'Campus Cuts', chairAt: '1:00 AM', leaveAt: '12:55 AM' }}
      />
      <Folder name="Guide-Scenes">
        <Composition id="Open" component={Open} durationInFrames={OPEN_FRAMES} {...size} />
        <Composition id="Pick" component={Pick} durationInFrames={PICK_FRAMES} {...size} />
        <Composition id="Reach" component={Reach} durationInFrames={REACH_FRAMES} {...size} />
        <Composition id="Leave" component={Leave} durationInFrames={LEAVE_FRAMES} {...size} />
        <Composition id="Seat" component={Seat} durationInFrames={SEAT_FRAMES} {...size} />
        <Composition id="Finale" component={Finale} durationInFrames={FINALE_FRAMES} {...size} />
      </Folder>
    </>
  );
}
