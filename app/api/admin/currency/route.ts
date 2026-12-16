import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requirePermission } from "@/lib/admin-auth";
import { Permission } from "@/lib/permissions";
import { appendLedgerEntry, CurrencyTransactionType } from "@/lib/currency";
import { SHOP_ITEM_IDS } from "@/lib/shop";

const VALID_SHOP_ITEM_IDS = Object.values(SHOP_ITEM_IDS) as readonly string[];

/**
 * GET /api/admin/currency
 *
 * Returns all ledger entries, newest first.
 * Optional query params:
 *   ?userId=<id>   filter to a specific user
 *   ?limit=<n>     default 100, max 500
 *   ?offset=<n>    for pagination
 */
export async function GET(request: NextRequest) {
  const authCheck = await requirePermission(Permission.MANAGE_CURRENCY);
  if (authCheck.error) return authCheck.error;

  const { searchParams } = new URL(request.url);
  const limit = Math.min(500, Math.max(1, parseInt(searchParams.get("limit") ?? "100", 10)));
  const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10));
  let userId = searchParams.get("userId") ?? undefined;

  // Allow filtering by email — resolve to userId
  if (userId && userId.includes("@")) {
    const user = await prisma.user.findUnique({ where: { email: userId }, select: { id: true } });
    if (!user) {
      return NextResponse.json({ entries: [], total: 0, limit, offset });
    }
    userId = user.id;
  }

  const [entries, total] = await Promise.all([
    prisma.currencyTransaction.findMany({
      where: userId ? { userId } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.currencyTransaction.count({
      where: userId ? { userId } : undefined,
    }),
  ]);

  return NextResponse.json({ entries, total, limit, offset });
}

const ALLOWED_TYPES = [
  CurrencyTransactionType.ADMIN_GRANT,
  CurrencyTransactionType.ADMIN_DEDUCTION,
  CurrencyTransactionType.DESIGN_APPROVED,
  CurrencyTransactionType.SHOP_REFUND,
] as const;

/**
 * POST /api/admin/currency
 *
 * Creates a manual credit or debit ledger entry for a user.
 * Body: { userId, amount, note, type? }
 *   amount > 0  → defaults to ADMIN_GRANT
 *   amount < 0  → defaults to ADMIN_DEDUCTION
 *   type        → optional override; must be ADMIN_GRANT, ADMIN_DEDUCTION, or DESIGN_APPROVED
 *                 (DESIGN_APPROVED with no projectId = pending bits not tied to a project)
 *   shopItemId  → optional; tags the entry to a shop item so it nets against that
 *                 item's purchases in downstream rollups. Required for a *real*
 *                 refund of a shop purchase (e.g. SHOP_REFUND + 'flight-stipend'),
 *                 otherwise the travel-reimbursement sync still counts the original
 *                 purchases. Must be a known shop item id.
 */
export async function POST(request: NextRequest) {
  const authCheck = await requirePermission(Permission.MANAGE_CURRENCY);
  if (authCheck.error) return authCheck.error;

  const body = await request.json();
  const { userId: userIdOrEmail, amount, note, type: typeOverride, shopItemId } = body;

  if (typeof userIdOrEmail !== "string" || !userIdOrEmail) {
    return NextResponse.json({ error: "userId or email is required" }, { status: 400 });
  }
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount === 0) {
    return NextResponse.json({ error: "amount must be a non-zero integer" }, { status: 400 });
  }
  if (note !== undefined && typeof note !== "string") {
    return NextResponse.json({ error: "note must be a string" }, { status: 400 });
  }
  if (typeOverride !== undefined && !ALLOWED_TYPES.includes(typeOverride)) {
    return NextResponse.json(
      { error: `type must be one of: ${ALLOWED_TYPES.join(", ")}` },
      { status: 400 },
    );
  }
  if (
    shopItemId !== undefined &&
    (typeof shopItemId !== "string" || !VALID_SHOP_ITEM_IDS.includes(shopItemId))
  ) {
    return NextResponse.json(
      { error: `shopItemId must be one of: ${VALID_SHOP_ITEM_IDS.join(", ")}` },
      { status: 400 },
    );
  }

  // Resolve email to user ID if input contains @
  const user = userIdOrEmail.includes("@")
    ? await prisma.user.findUnique({ where: { email: userIdOrEmail }, select: { id: true } })
    : await prisma.user.findUnique({ where: { id: userIdOrEmail }, select: { id: true } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  const userId = user.id;

  const type =
    typeOverride ??
    (amount > 0 ? CurrencyTransactionType.ADMIN_GRANT : CurrencyTransactionType.ADMIN_DEDUCTION);

  const trimmedNote = typeof note === "string" ? note.trim() : "";
  const notePrefix = type === CurrencyTransactionType.SHOP_REFUND ? "ADMIN REFUND" : "ADMIN GRANT";
  const finalNote = trimmedNote ? `${notePrefix}: ${trimmedNote}` : notePrefix;

  const entry = await prisma.$transaction(async (tx) => {
    return appendLedgerEntry(tx, {
      userId,
      amount,
      type,
      note: finalNote,
      createdBy: authCheck.session.user.id,
      shopItemId,
    });
  });

  return NextResponse.json(entry, { status: 201 });
}
