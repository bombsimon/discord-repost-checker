import { AbsoluteFill, Sequence } from "remotion";

import type { Wrapped } from "../stats/wrapped.ts";
import { TRANSITION_FRAMES } from "./components.tsx";
import { COLORS } from "./theme.ts";
import { createTimeline } from "./timeline.tsx";

export function WrappedVideo(wrapped: Wrapped) {
  let start = 0;

  return (
    <AbsoluteFill style={{ background: COLORS.ink }}>
      {createTimeline(wrapped).map(({ name, frames, scene }) => {
        const from = start;
        start += frames;

        // Stays a bit longer, to be visible while the next scene slides in on top
        return (
          <Sequence
            key={name}
            name={name}
            from={from}
            durationInFrames={frames + TRANSITION_FRAMES}
          >
            {scene}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
