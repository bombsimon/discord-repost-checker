import type { ServerWrapped } from "../../stats/wrapped.ts";
import {
  Appear,
  Echo,
  Heading,
  Ranking,
  RepostArrows,
  Scene,
  useProgress,
} from "../components.tsx";
import { fitNumberFontSize, formatNumber, pluralize } from "../text.ts";
import { COLORS } from "../theme.ts";
import { LinkCard } from "./shared.tsx";

type ServerSceneProps = { wrapped: ServerWrapped };

export function ServerIntroScene({ wrapped }: ServerSceneProps) {
  return (
    <Scene background={COLORS.mint} isFirst>
      <RepostArrows size={260} fill={COLORS.paper} />
      <div style={{ marginTop: "auto" }}>
        <Appear delay={12} style={{ fontSize: 64, fontWeight: 800 }}>
          Vårt år i länkar
        </Appear>
        <Echo text={String(wrapped.year)} fontSize={270} delay={16} />
      </div>
    </Scene>
  );
}

export function TopLinkersScene({ wrapped }: ServerSceneProps) {
  const [winner] = wrapped.topLinkers;

  return (
    <Scene background={COLORS.sky}>
      <Heading>Flest länkar delade {winner?.displayName}</Heading>
      <Ranking
        highlight={COLORS.coral}
        items={wrapped.topLinkers.map(({ displayName, count }) => ({
          label: displayName,
          count,
        }))}
      />
    </Scene>
  );
}

export function ServerRepostsScene({ wrapped }: ServerSceneProps) {
  const { totals, topReposters, mostRepostedLink } = wrapped;
  const progress = useProgress(12, 30);
  const [winner] = topReposters;

  return (
    <Scene background={COLORS.sun}>
      <Heading>Och så allt vi redan hade sett</Heading>
      <div style={{ marginTop: 64 }}>
        <Echo
          text={formatNumber(totals.reposts * progress)}
          fontSize={fitNumberFontSize(totals.reposts, 230)}
        />
        <Appear delay={18} style={{ fontSize: 56, fontWeight: 800 }}>
          {pluralize(totals.reposts, "repost", "reposts")}
        </Appear>
        {winner && (
          <Appear
            delay={28}
            style={{ marginTop: 16, overflowWrap: "anywhere" }}
          >
            Värst var {winner.displayName} med {formatNumber(winner.count)}
          </Appear>
        )}
      </div>
      {mostRepostedLink && (
        <div style={{ marginTop: "auto" }}>
          <LinkCard link={mostRepostedLink} delay={38} />
        </div>
      )}
    </Scene>
  );
}
