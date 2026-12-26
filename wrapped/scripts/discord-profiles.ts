import type { Profile } from "../src/stats/request.ts";

type DiscordUser = {
  username: string;
  global_name: string | null;
  avatar: string | null;
};
type DiscordMember = {
  nick: string | null;
  avatar: string | null;
  user: DiscordUser;
};

const CDN = "https://cdn.discordapp.com";

async function fetchFromDiscord<Body>(
  path: string,
  token: string,
): Promise<Body | null> {
  const response = await fetch(`https://discord.com/api/v10${path}`, {
    headers: {
      Authorization: `Bot ${token}`,
      // Discord wants bots to identify themselves in this format
      "User-Agent": "DiscordBot (https://discord.com, 1.0)",
    },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Discord responded with ${response.status} for ${path}`);
  }

  return (await response.json()) as Body;
}

/** Get the nickname in the server, or the normal name for users who left it. */
export async function fetchProfile(
  guildId: string,
  userId: string,
  token: string,
): Promise<Profile | null> {
  const member = await fetchFromDiscord<DiscordMember>(
    `/guilds/${guildId}/members/${userId}`,
    token,
  );
  const user =
    member?.user ??
    (await fetchFromDiscord<DiscordUser>(`/users/${userId}`, token));

  if (user === null) {
    return null;
  }

  let avatarUrl: string | null = null;

  if (member?.avatar) {
    avatarUrl = `${CDN}/guilds/${guildId}/users/${userId}/avatars/${member.avatar}.png?size=512`;
  } else if (user.avatar) {
    avatarUrl = `${CDN}/avatars/${userId}/${user.avatar}.png?size=512`;
  }

  return {
    displayName: member?.nick ?? user.global_name ?? user.username,
    avatarUrl,
  };
}
