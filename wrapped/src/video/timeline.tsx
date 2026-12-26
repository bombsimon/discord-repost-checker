import type { ReactElement } from "react";

import type { ServerWrapped, UserWrapped, Wrapped } from "../stats/wrapped.ts";
import {
  ServerIntroScene,
  ServerRepostsScene,
  TopLinkersScene,
} from "./scenes/server.tsx";
import {
  DomainsScene,
  MonthsScene,
  OutroScene,
  TotalsScene,
} from "./scenes/shared.tsx";
import {
  HabitsScene,
  RepostedByOthersScene,
  RepostsScene,
  TitleScene,
  UserIntroScene,
} from "./scenes/user.tsx";

export type TimelineEntry = {
  name: string;
  frames: number;
  scene: ReactElement;
};

function userTimeline(wrapped: UserWrapped): TimelineEntry[] {
  const { totals, topDomains, linksPerMonth, repostedByOthers } = wrapped;
  const entries: TimelineEntry[] = [
    {
      name: "Intro",
      frames: 80,
      scene: <UserIntroScene wrapped={wrapped} />,
    },
    {
      name: "Totals",
      frames: 110,
      scene: <TotalsScene totals={totals} heading="I år delade du" />,
    },
    {
      name: "Months",
      frames: 110,
      scene: <MonthsScene linksPerMonth={linksPerMonth} />,
    },
    {
      name: "Domains",
      frames: 120,
      scene: <DomainsScene domains={topDomains} heading="Hit gick du oftast" />,
    },
    {
      name: "Habits",
      frames: 110,
      scene: <HabitsScene wrapped={wrapped} />,
    },
    {
      name: "Reposts",
      frames: 110,
      scene: <RepostsScene wrapped={wrapped} />,
    },
  ];

  if (repostedByOthers > 0) {
    entries.push({
      name: "Reposted by others",
      frames: 115,
      scene: <RepostedByOthersScene wrapped={wrapped} />,
    });
  }

  return [
    ...entries,
    { name: "Title", frames: 100, scene: <TitleScene wrapped={wrapped} /> },
    { name: "Outro", frames: 75, scene: <OutroScene /> },
  ];
}

function serverTimeline(wrapped: ServerWrapped): TimelineEntry[] {
  const { totals, topDomains, linksPerMonth } = wrapped;
  const entries: TimelineEntry[] = [
    {
      name: "Intro",
      frames: 80,
      scene: <ServerIntroScene wrapped={wrapped} />,
    },
    {
      name: "Totals",
      frames: 110,
      scene: <TotalsScene totals={totals} heading="I år delade vi" />,
    },
    {
      name: "Months",
      frames: 110,
      scene: <MonthsScene linksPerMonth={linksPerMonth} />,
    },
    {
      name: "Domains",
      frames: 120,
      scene: <DomainsScene domains={topDomains} heading="Hit gick vi oftast" />,
    },
    {
      name: "Top linkers",
      frames: 120,
      scene: <TopLinkersScene wrapped={wrapped} />,
    },
  ];

  if (totals.reposts > 0) {
    entries.push({
      name: "Reposts",
      frames: 120,
      scene: <ServerRepostsScene wrapped={wrapped} />,
    });
  }

  return [...entries, { name: "Outro", frames: 75, scene: <OutroScene /> }];
}

/** Scenes without anything to tell are left out, so the length depends on the stats. */
export function createTimeline(wrapped: Wrapped): TimelineEntry[] {
  return wrapped.kind === "user"
    ? userTimeline(wrapped)
    : serverTimeline(wrapped);
}
