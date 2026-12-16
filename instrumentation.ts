export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startOverdueChecker } = await import("./lib/inventory/overdue-checker");
    startOverdueChecker();

    // Backfill Slack group DMs for teams that don't have one yet (batched to avoid rate limits).
    // Defer until after startup so it doesn't compete with serving the first requests.
    const globalForStartup = globalThis as unknown as {
      __inventoryBackfillScheduled?: boolean;
    };
    if (!globalForStartup.__inventoryBackfillScheduled) {
      globalForStartup.__inventoryBackfillScheduled = true;
      const timer = setTimeout(async () => {
        try {
          const { syncTeamChannel } = await import("./lib/inventory/team-channel");
          const prisma = (await import("./lib/prisma")).default;
          const teams = await prisma.team.findMany({
            where: { slackChannelId: null },
            select: { id: true },
          });
          for (const team of teams) {
            await syncTeamChannel(team.id).catch(() => {});
          }
        } catch {
          // Best-effort startup backfill.
        }
      }, 30_000);
      timer.unref?.();
    }
  }
}
