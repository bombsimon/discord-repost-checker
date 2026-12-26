import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import type { Profile } from "../stats/request.ts";
import { FONT_FAMILY } from "./fonts.ts";
import { formatNumber } from "./text.ts";
import { COLORS, MARGIN, VIDEO } from "./theme.ts";

export const TRANSITION_FRAMES = 14;

/** Goes from 0 to 1 with a small overshoot, starting after the delay. */
export function useEntrance(delay = 0): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return spring({ frame: frame - delay, fps, config: { damping: 15 } });
}

/** Goes from 0 to 1 without overshooting, for bars and numbers. */
export function useProgress(delay: number, duration: number): number {
  return interpolate(useCurrentFrame(), [delay, delay + duration], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

type SceneProps = {
  background: string;
  color?: string;
  isFirst?: boolean;
  children: ReactNode;
};

/** A full screen card which slides in on top of the previous one. */
export function Scene({
  background,
  color = COLORS.ink,
  isFirst = false,
  children,
}: SceneProps) {
  const offset = interpolate(
    useCurrentFrame(),
    [0, TRANSITION_FRAMES],
    [isFirst ? 0 : VIDEO.height, 0],
    { easing: Easing.inOut(Easing.cubic), extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        background,
        color,
        fontFamily: FONT_FAMILY,
        fontWeight: 500,
        fontSize: 40,
        lineHeight: 1.2,
        padding: `96px ${MARGIN}px`,
        translate: `0 ${offset}px`,
        overflow: "hidden",
      }}
    >
      {children}
    </AbsoluteFill>
  );
}

type AppearProps = {
  delay?: number;
  style?: CSSProperties;
  children: ReactNode;
};

export function Appear({ delay = 0, style, children }: AppearProps) {
  const entrance = useEntrance(delay);

  return (
    <div
      style={{
        opacity: Math.min(1, entrance * 1.5),
        translate: `0 ${(1 - entrance) * 48}px`,
        textWrap: "balance",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <Appear
      delay={8}
      style={{
        fontSize: 64,
        fontWeight: 800,
        lineHeight: 1.02,
        letterSpacing: "-0.02em",
        textWrap: "balance",
      }}
    >
      {children}
    </Appear>
  );
}

type EchoProps = {
  text: string;
  fontSize: number;
  delay?: number;
  fill?: string;
  outline?: string;
  copies?: number;
};

/** Big text posted again and again, since that is what this is all about. */
export function Echo({
  text,
  fontSize,
  delay = 10,
  fill = COLORS.paper,
  outline = COLORS.ink,
  copies = 4,
}: EchoProps) {
  const entrance = useEntrance(delay);
  const spread = useEntrance(delay + 10);
  const step = fontSize * 0.13;

  return (
    <div
      style={{
        position: "relative",
        fontSize,
        fontWeight: 800,
        lineHeight: 0.95,
        letterSpacing: "-0.03em",
        whiteSpace: "nowrap",
        scale: String(0.7 + entrance * 0.3),
        opacity: Math.min(1, entrance * 2),
        transformOrigin: "left center",
        marginBottom: step * copies,
      }}
    >
      {Array.from({ length: copies + 1 }, (_, index) => copies - index).map(
        (copy) => (
          <div
            key={copy}
            style={{
              position: copy === 0 ? "relative" : "absolute",
              inset: 0,
              translate: `0 ${copy * step * spread}px`,
              color: fill,
              WebkitTextStroke: `${Math.max(8, fontSize * 0.06)}px ${outline}`,
              paintOrder: "stroke fill",
            }}
          >
            {text}
          </div>
        ),
      )}
    </div>
  );
}

type CountUpProps = { value: number; delay?: number };

export function CountUp({ value, delay = 10 }: CountUpProps) {
  return <>{formatNumber(value * useProgress(delay, 32))}</>;
}

type RepostArrowsProps = { size: number; fill?: string };

/** The two arrows from the logo of the bot. */
export function RepostArrows({ size, fill = COLORS.mint }: RepostArrowsProps) {
  const frame = useCurrentFrame();
  const entrance = useEntrance(4);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      style={{ rotate: `${entrance * 180 - 180 + frame * 0.25}deg` }}
    >
      <g fill={fill} stroke={COLORS.ink} strokeWidth={6} strokeLinejoin="round">
        <path d="M27 14 48 42H37V92H66L80 113H16V42H6Z" />
        <path d="M101 114 80 86H91V36H62L48 15H112V86H122Z" />
      </g>
    </svg>
  );
}

type AvatarProps = { profile: Profile; size: number };

export function Avatar({ profile, size }: AvatarProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const entrance = useEntrance(4);
  const initial = [...profile.displayName.trim()][0]?.toUpperCase() ?? "?";

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        border: `10px solid ${COLORS.ink}`,
        background: COLORS.sun,
        overflow: "hidden",
        display: "grid",
        placeItems: "center",
        fontSize: size * 0.5,
        fontWeight: 800,
        scale: String(entrance),
      }}
    >
      {profile.avatarUrl && !hasFailed ? (
        <Img
          src={profile.avatarUrl}
          onError={() => setHasFailed(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        initial
      )}
    </div>
  );
}

type RankingProps = {
  items: { label: string; count: number }[];
  highlight: string;
};

/** Horizontal bars, where only the winner is highlighted. */
export function Ranking({ items, highlight }: RankingProps) {
  const highest = Math.max(...items.map((item) => item.count), 1);

  return (
    <div style={{ display: "grid", gap: 56, marginTop: 72 }}>
      {items.map((item, index) => (
        <RankingRow
          key={index}
          {...item}
          share={item.count / highest}
          delay={16 + index * 6}
          color={index === 0 ? highlight : COLORS.ink}
        />
      ))}
    </div>
  );
}

type RankingRowProps = {
  label: string;
  count: number;
  share: number;
  delay: number;
  color: string;
};

function RankingRow({ label, count, share, delay, color }: RankingRowProps) {
  const progress = useProgress(delay, 28);

  return (
    <Appear delay={delay}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 24,
          fontSize: 44,
          fontWeight: 800,
          marginBottom: 12,
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </span>
        <span style={{ fontVariantNumeric: "tabular-nums" }}>
          <CountUp value={count} delay={delay} />
        </span>
      </div>
      <div
        style={{
          width: `${share * progress * 100}%`,
          height: 64,
          background: color,
          borderRadius: "0 8px 8px 0",
        }}
      />
    </Appear>
  );
}
