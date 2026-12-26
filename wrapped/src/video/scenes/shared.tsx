import { useCurrentFrame } from "remotion";

import type { DomainCount, LinkCount, Wrapped } from "../../stats/wrapped.ts";
import {
  Appear,
  CountUp,
  Echo,
  Heading,
  Ranking,
  RepostArrows,
  Scene,
  useProgress,
} from "../components.tsx";
import {
  MONTHS,
  fitNumberFontSize,
  formatNumber,
  pluralize,
  readableUrl,
} from "../text.ts";
import { COLORS } from "../theme.ts";

type TotalsProps = { totals: Wrapped["totals"]; heading: string };

export function TotalsScene({ totals, heading }: TotalsProps) {
  const progress = useProgress(12, 34);

  return (
    <Scene background={COLORS.coral}>
      <Heading>{heading}</Heading>
      <div style={{ marginTop: 72 }}>
        <Echo
          text={formatNumber(totals.links * progress)}
          fontSize={fitNumberFontSize(totals.links, 250)}
        />
        <Appear delay={18} style={{ fontSize: 64, fontWeight: 800 }}>
          {pluralize(totals.links, "länk", "länkar")}
        </Appear>
      </div>
      <div style={{ marginTop: "auto", display: "grid", gap: 36 }}>
        <Appear delay={34}>
          <strong style={{ fontSize: 84, lineHeight: 1 }}>
            <CountUp value={totals.activeDays} delay={34} />
          </strong>
          <br />
          {pluralize(totals.activeDays, "dag", "dagar")} med minst en länk
        </Appear>
        <Appear delay={44}>
          <strong style={{ fontSize: 84, lineHeight: 1 }}>
            <CountUp value={totals.longestStreak} delay={44} />
          </strong>
          <br />
          {pluralize(totals.longestStreak, "dag", "dagar i rad")} som längst
        </Appear>
      </div>
    </Scene>
  );
}

export function MonthsScene({ linksPerMonth }: { linksPerMonth: number[] }) {
  const highest = Math.max(...linksPerMonth);
  const busiestMonth = linksPerMonth.indexOf(highest);

  return (
    <Scene background={COLORS.paper}>
      <Heading>Mest länkar blev det i {MONTHS[busiestMonth]}</Heading>
      <div
        style={{
          marginTop: "auto",
          display: "grid",
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          gap: 8,
          height: 720,
        }}
      >
        {linksPerMonth.map((links, month) => (
          <MonthColumn
            key={month}
            month={month}
            links={links}
            share={links / highest}
            isBusiest={month === busiestMonth}
          />
        ))}
      </div>
    </Scene>
  );
}

type MonthColumnProps = {
  month: number;
  links: number;
  share: number;
  isBusiest: boolean;
};

function MonthColumn({ month, links, share, isBusiest }: MonthColumnProps) {
  const progress = useProgress(16 + month * 3, 26);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        alignItems: "center",
        fontWeight: 800,
      }}
    >
      {isBusiest && (
        <div style={{ fontSize: 44, whiteSpace: "nowrap" }}>
          <CountUp value={links} delay={16 + month * 3} />
        </div>
      )}
      <div
        style={{
          width: "100%",
          height: share * progress * 610,
          background: isBusiest ? COLORS.coral : COLORS.ink,
          borderRadius: "8px 8px 0 0",
        }}
      />
      <div style={{ fontSize: 30, marginTop: 12 }}>
        {MONTHS[month]?.[0]?.toUpperCase()}
      </div>
    </div>
  );
}

type DomainsProps = { domains: DomainCount[]; heading: string };

export function DomainsScene({ domains, heading }: DomainsProps) {
  return (
    <Scene background={COLORS.mint}>
      <Heading>{heading}</Heading>
      <Ranking
        highlight={COLORS.coral}
        items={domains.map(({ domain, count }) => ({ label: domain, count }))}
      />
    </Scene>
  );
}

type LinkCardProps = { link: LinkCount; delay: number };

export function LinkCard({ link, delay }: LinkCardProps) {
  const { domain, path } = readableUrl(link.url);

  return (
    <Appear
      delay={delay}
      style={{
        background: COLORS.paper,
        color: COLORS.ink,
        border: `6px solid ${COLORS.ink}`,
        borderRadius: 24,
        padding: 32,
      }}
    >
      <div style={{ fontWeight: 800, overflowWrap: "anywhere" }}>{domain}</div>
      <div
        style={{
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: 3,
          overflow: "hidden",
          overflowWrap: "anywhere",
          fontSize: 30,
          marginTop: 8,
        }}
      >
        {path}
      </div>
      <div style={{ fontWeight: 800, fontSize: 34, marginTop: 20 }}>
        Repostad {formatNumber(link.count)}{" "}
        {pluralize(link.count, "gång", "gånger")}
      </div>
    </Appear>
  );
}

export function OutroScene() {
  const frame = useCurrentFrame();

  return (
    <Scene background={COLORS.ink} color={COLORS.paper}>
      <div
        style={{
          margin: "auto 0",
          display: "grid",
          gap: 72,
          scale: String(1 + frame * 0.0004),
        }}
      >
        <RepostArrows size={280} />
        <Appear
          delay={12}
          style={{ fontSize: 100, fontWeight: 800, lineHeight: 1 }}
        >
          Tack för alla länkar!
        </Appear>
        <Appear delay={22}>Vi ses nästa år. Jag kommer ihåg allt.</Appear>
      </div>
    </Scene>
  );
}
