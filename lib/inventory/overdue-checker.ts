import prisma from "@/lib/prisma";
import { notifyRental } from "./notifications";

const CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

const globalForOverdueChecker = globalThis as unknown as {
  __overdueCheckerStarted?: boolean;
};
const notifiedRentals = new Set<string>();

export function startOverdueChecker() {
  if (globalForOverdueChecker.__overdueCheckerStarted) return;
  globalForOverdueChecker.__overdueCheckerStarted = true;

  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const overdueRentals = await prisma.toolRental.findMany({
        where: {
          status: "CHECKED_OUT",
          dueAt: { lt: new Date() },
        },
        include: {
          tool: { select: { name: true } },
          team: { select: { id: true, name: true } },
        },
      });

      for (const rental of overdueRentals) {
        if (notifiedRentals.has(rental.id)) continue;
        notifiedRentals.add(rental.id);
        notifyRental(
          rental.teamId,
          rental.tool.name,
          "Rental Overdue",
          `Due at ${rental.dueAt!.toLocaleString()}. Please return it to the hardware station.`,
        );
      }

      // Clean up returned rentals from the set
      const overdueIds = new Set(overdueRentals.map((r) => r.id));
      for (const id of notifiedRentals) {
        if (!overdueIds.has(id)) notifiedRentals.delete(id);
      }
    } catch (err) {
      console.error("[OverdueChecker] Error checking overdue rentals:", err);
    } finally {
      running = false;
    }
  }, CHECK_INTERVAL_MS);

  timer.unref?.();
}
