import type { UserWrapped } from "../../stats/wrapped.ts";
import {
  Appear,
  Avatar,
  Echo,
  Heading,
  Scene,
  useEntrance,
  useProgress,
} from "../components.tsx";
import {
  TITLES,
  WEEKDAYS,
  fitFontSize,
  fitNumberFontSize,
  formatNumber,
  pluralize,
} from "../text.ts";
import { COLORS } from "../theme.ts";
import { LinkCard } from "./shared.tsx";

type UserSceneProps = { wrapped: UserWrapped };

export function UserIntroScene({ wrapped }: UserSceneProps) {
  const { user, year } = wrapped;

  return (
    <Scene background={COLORS.mint} isFirst>
      <Avatar profile={user} size={220} />
      <Appear
        delay={8}
        style={{
          marginTop: 40,
          fontSize: fitFontSize(user.displayName, 76),
          fontWeight: 800,
          lineHeight: 1.05,
          overflowWrap: "anywhere",
        }}
      >
        {user.displayName}
      </Appear>
      <div style={{ marginTop: "auto" }}>
        <Appear delay={14} style={{ fontSize: 56, fontWeight: 800 }}>
          Ditt år i länkar
        </Appear>
        <Echo text={String(year)} fontSize={270} delay={16} />
      </div>
    </Scene>
  );
}

const CLOCK_SIZE = 440;

function Clock({ hour }: { hour: number }) {
  const sweep = useProgress(14, 36);
  const entrance = useEntrance(10);
  const hourAngle = (hour % 12) * 30;

  return (
    <svg
      width={CLOCK_SIZE}
      height={CLOCK_SIZE}
      viewBox="-100 -100 200 200"
      style={{ scale: String(entrance), alignSelf: "center" }}
    >
      <circle r={94} fill={COLORS.paper} stroke={COLORS.ink} strokeWidth={8} />
      {Array.from({ length: 12 }, (_, index) => (
        <line
          key={index}
          y1={-82}
          y2={index % 3 === 0 ? -68 : -76}
          stroke={COLORS.ink}
          strokeWidth={4}
          transform={`rotate(${index * 30})`}
        />
      ))}
      <g stroke={COLORS.ink} strokeWidth={9} strokeLinecap="round">
        <line y2={-62} transform={`rotate(${sweep * 720})`} />
        <line
          y2={-40}
          stroke={COLORS.coral}
          transform={`rotate(${hourAngle - 60 + sweep * 60})`}
        />
      </g>
      <circle r={7} fill={COLORS.ink} />
    </svg>
  );
}

export function HabitsScene({ wrapped }: UserSceneProps) {
  const { favouriteWeekday, favouriteHour } = wrapped;
  const hour = String(favouriteHour).padStart(2, "0");

  return (
    <Scene background={COLORS.sky}>
      <Heading>
        Oftast delar du länkar på en {WEEKDAYS[favouriteWeekday]}
      </Heading>
      <div style={{ display: "flex", gap: 10, marginTop: 48 }}>
        {WEEKDAYS.map((weekday, index) => (
          <Appear
            key={weekday}
            delay={14 + index * 2}
            style={{
              flex: 1,
              height: 78,
              display: "grid",
              placeItems: "center",
              borderRadius: 14,
              border: `5px solid ${COLORS.ink}`,
              fontWeight: 800,
              background:
                index === favouriteWeekday ? COLORS.coral : "transparent",
            }}
          >
            {weekday[0]?.toUpperCase()}
          </Appear>
        ))}
      </div>
      <div
        style={{
          marginTop: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 40,
        }}
      >
        <Clock hour={favouriteHour} />
        <Appear delay={34} style={{ fontSize: 52, fontWeight: 800 }}>
          Och helst efter klockan {hour}
        </Appear>
      </div>
    </Scene>
  );
}

function repostComment(percentage: number): string {
  if (percentage < 5) {
    return "Nästan allt du delar är nytt. Imponerande.";
  }

  if (percentage < 15) {
    return "Det händer den bästa.";
  }

  return "Har du provat att scrolla upp?";
}

export function RepostsScene({ wrapped }: UserSceneProps) {
  const { totals, mostRepostedUser } = wrapped;
  const progress = useProgress(12, 30);

  if (totals.reposts === 0) {
    return (
      <Scene background={COLORS.sun}>
        <Heading>Så många gånger var du sist på bollen</Heading>
        <div style={{ marginTop: 72 }}>
          <Echo text="Noll" fontSize={270} />
        </div>
        <Appear delay={34} style={{ marginTop: "auto", fontSize: 52 }}>
          Inte en enda repost på hela året. Helt original.
        </Appear>
      </Scene>
    );
  }

  return (
    <Scene background={COLORS.sun}>
      <Heading>Så många gånger var du sist på bollen</Heading>
      <div style={{ marginTop: 72 }}>
        <Echo
          text={formatNumber(totals.reposts * progress)}
          fontSize={fitNumberFontSize(totals.reposts, 290)}
        />
        <Appear delay={18} style={{ fontSize: 64, fontWeight: 800 }}>
          {pluralize(totals.reposts, "repost", "reposts")}
        </Appear>
        <Appear delay={28} style={{ marginTop: 20 }}>
          {repostComment(totals.repostPercentage)}
        </Appear>
      </div>
      {mostRepostedUser && (
        <Appear delay={42} style={{ marginTop: "auto" }}>
          {mostRepostedUser.count > 1
            ? "Oftast var det"
            : "Bland annat var det"}
          <div
            style={{
              fontSize: fitFontSize(mostRepostedUser.displayName, 68),
              fontWeight: 800,
              lineHeight: 1.05,
              overflowWrap: "anywhere",
              margin: "8px 0",
            }}
          >
            {mostRepostedUser.displayName}
          </div>
          som hann före
        </Appear>
      )}
    </Scene>
  );
}

export function RepostedByOthersScene({ wrapped }: UserSceneProps) {
  const { repostedByOthers, mostRepostedLink } = wrapped;
  const progress = useProgress(12, 30);

  return (
    <Scene background={COLORS.coral}>
      <Heading>Men du var först också</Heading>
      <div style={{ marginTop: 72 }}>
        <Echo
          text={formatNumber(repostedByOthers * progress)}
          fontSize={fitNumberFontSize(repostedByOthers, 250)}
        />
        <Appear delay={18} style={{ fontSize: 48, fontWeight: 800 }}>
          {pluralize(repostedByOthers, "gång", "gånger")} repostade någon annan
          din länk
        </Appear>
      </div>
      {mostRepostedLink && (
        <div style={{ marginTop: "auto" }}>
          <LinkCard link={mostRepostedLink} delay={36} />
        </div>
      )}
    </Scene>
  );
}

export function TitleScene({ wrapped }: UserSceneProps) {
  const { name, reason } = TITLES[wrapped.title];

  return (
    <Scene background={COLORS.ink} color={COLORS.paper}>
      <Appear delay={8} style={{ fontSize: 52 }}>
        Därför är du
      </Appear>
      <div style={{ margin: "auto 0" }}>
        <Echo
          text={name}
          fontSize={fitFontSize(name, 150)}
          copies={8}
          delay={18}
          fill={COLORS.mint}
        />
      </div>
      <Appear delay={36} style={{ fontSize: 52 }}>
        {reason}
      </Appear>
    </Scene>
  );
}
