import { type CalculateMetadataFunction, Composition } from "remotion";

import { createMockRequest } from "../stats/mock-request.ts";
import { type Wrapped, calculateWrapped } from "../stats/wrapped.ts";
import { WrappedVideo } from "./WrappedVideo.tsx";
import { VIDEO } from "./theme.ts";
import { createTimeline } from "./timeline.tsx";

const SAMPLE_USER_ID = "100000000000000001";

const calculateMetadata: CalculateMetadataFunction<Wrapped> = ({ props }) => ({
  durationInFrames: createTimeline(props).reduce(
    (total, { frames }) => total + frames,
    0,
  ),
});

function sampleStats(userId: string | null): Wrapped {
  const wrapped = calculateWrapped({ ...createMockRequest(), userId });

  if (wrapped === null) {
    throw new Error("The mock data has no links to summarize");
  }

  return wrapped;
}

/** Both work with any stats, the difference is only the sample data shown by default. */
export function Root() {
  return (
    <>
      <Composition
        id="User"
        component={WrappedVideo}
        calculateMetadata={calculateMetadata}
        defaultProps={sampleStats(SAMPLE_USER_ID)}
        {...VIDEO}
      />
      <Composition
        id="Server"
        component={WrappedVideo}
        calculateMetadata={calculateMetadata}
        defaultProps={sampleStats(null)}
        {...VIDEO}
      />
    </>
  );
}
