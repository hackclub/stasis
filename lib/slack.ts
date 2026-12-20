export async function sendSlackMessage(
  channel: string,
  text: string,
  options?: { blocks?: Record<string, unknown>[] },
): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) {
    return { ok: false, error: "SLACK_BOT_TOKEN not configured" };
  }

  try {
    const blocks = options?.blocks ?? [{ type: "section", text: { type: "mrkdwn", text } }];

    const res = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel, text, blocks }),
    });
    const data = await res.json();
    if (!data.ok) {
      return { ok: false, error: `chat.postMessage: ${data.error}` };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

function isProdSlackEnv(): boolean {
  if (process.env.SLACK_DM_ALLOW_ALL === "true") return true;
  return process.env.NODE_ENV === "production" && process.env.REQUIRE_BASICAUTH !== "true";
}

async function isSlackIdAdmin(slackId: string): Promise<boolean> {
  const { default: prisma } = await import("@/lib/prisma");
  const user = await prisma.user.findFirst({
    where: { slackId },
    select: { roles: { select: { role: true } } },
  });
  return user?.roles.some((r) => r.role === "ADMIN") ?? false;
}

export async function sendSlackDM(
  slackId: string,
  text: string,
  options?: { blocks?: Record<string, unknown>[] },
): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) {
    return { ok: false, error: "SLACK_BOT_TOKEN not configured" };
  }

  if (!isProdSlackEnv()) {
    const allowed = await isSlackIdAdmin(slackId);
    if (!allowed) {
      console.warn(`[slack] blocked DM to ${slackId}: non-prod env restricts DMs to admins`);
      return {
        ok: false,
        error: "blocked: non-prod env can only DM admin users",
      };
    }
  }

  try {
    // Open a DM conversation with the user
    const openRes = await fetch("https://slack.com/api/conversations.open", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ users: slackId }),
    });
    const openData = await openRes.json();
    if (!openData.ok) {
      return { ok: false, error: `conversations.open: ${openData.error}` };
    }

    const channel = openData.channel.id;

    const blocks = options?.blocks ?? [{ type: "section", text: { type: "mrkdwn", text } }];

    const msgRes = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel, text, blocks }),
    });
    const msgData = await msgRes.json();
    if (!msgData.ok) {
      return { ok: false, error: `chat.postMessage: ${msgData.error}` };
    }

    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

const AUTO_JOIN_CHANNELS = ["C09HSQM550A", "C09JP51FHNE", "C09JLLP4YH4"];

export async function inviteToSlackChannels(slackId: string): Promise<void> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) return;

  for (const channel of AUTO_JOIN_CHANNELS) {
    try {
      const res = await fetch("https://slack.com/api/conversations.invite", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ channel, users: slackId }),
      });
      const data = await res.json();
      if (!data.ok && data.error !== "already_in_channel") {
        console.error(`Failed to invite ${slackId} to ${channel}:`, data.error);
      }
    } catch (error) {
      console.error(`Failed to invite ${slackId} to ${channel}:`, error);
    }
  }
}

const SECRET_SPOT_CHANNEL = "C0ANV6PL1AN";

export async function inviteToSecretSpot(slackId: string): Promise<void> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) return;

  try {
    const res = await fetch("https://slack.com/api/conversations.invite", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel: SECRET_SPOT_CHANNEL, users: slackId }),
    });
    const data = await res.json();
    if (!data.ok && data.error !== "already_in_channel") {
      console.error(`Failed to invite ${slackId} to secret spot:`, data.error);
    }
  } catch (error) {
    console.error(`Failed to invite ${slackId} to secret spot:`, error);
  }
}

export async function getSlackDisplayName(slackId: string): Promise<string | null> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) {
    console.warn("SLACK_BOT_TOKEN not configured");
    return null;
  }

  try {
    const response = await fetch(`https://slack.com/api/users.info?user=${slackId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!data.ok) {
      console.error("Slack API error:", data.error);
      return null;
    }

    return data.user?.profile?.display_name || data.user?.real_name || null;
  } catch (error) {
    console.error("Failed to fetch Slack display name:", error);
    return null;
  }
}

function isGravatarUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "gravatar.com" || host.endsWith(".gravatar.com");
  } catch {
    return false;
  }
}

export async function getSlackProfilePicture(slackId: string): Promise<string | null> {
  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) {
    console.warn("SLACK_BOT_TOKEN not configured");
    return null;
  }

  try {
    const response = await fetch(`https://slack.com/api/users.info?user=${slackId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!data.ok) {
      console.error("Slack API error:", data.error);
      return null;
    }

    // Prefer highest quality image available
    // Skip gravatar URLs — these are default placeholders, not real profile pictures
    const candidates = [
      data.user?.profile?.image_original,
      data.user?.profile?.image_512,
      data.user?.profile?.image_192,
      data.user?.profile?.image_72,
      data.user?.profile?.image_48,
    ];
    return candidates.find((url) => url && !isGravatarUrl(url)) || null;
  } catch (error) {
    console.error("Failed to fetch Slack profile picture:", error);
    return null;
  }
}
