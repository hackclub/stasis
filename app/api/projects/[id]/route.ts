import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { logAudit, AuditAction } from "@/lib/audit";
import { headers } from "next/headers";
import { ProjectTag } from "@/app/generated/prisma/enums";
import { sanitize } from "@/lib/sanitize";
import { isValidUrl, normalizeUrl } from "@/lib/url";
import { getUserRoles, hasRole, Role } from "@/lib/permissions";
import { TIERS, getTierBits } from "@/lib/tiers";
import { totalBomCost } from "@/lib/format";
import { fetchHackatimeProjectSeconds } from "@/lib/hackatime";

const ALLOWED_UPDATE_FIELDS = [
  "title",
  "description",
  "tags",
  "isStarter",
  "starterProjectId",
  "githubRepo",
  "coverImage",
  "noBomNeeded",
  "bomTax",
  "bomShipping",
  "requestedAmount",
  "cartScreenshots",
  "tier",
] as const;

type AllowedUpdateField = (typeof ALLOWED_UPDATE_FIELDS)[number];

const URL_FIELDS: ReadonlySet<string> = new Set(["coverImage", "githubRepo"]);

function pickAllowedFields(body: Record<string, unknown>): Partial<{
  title: string;
  description: string | null;
  tags: ProjectTag[];
  isStarter: boolean;
  starterProjectId: string | null;
  githubRepo: string | null;
  coverImage: string | null;
  noBomNeeded: boolean;
  bomTax: number | null;
  bomShipping: number | null;
  requestedAmount: number | null;
  cartScreenshots: string[];
  tier: number | null;
}> {
  const result: Record<string, unknown> = {};
  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (field in body) {
      const value = body[field];
      if (field === "bomTax" || field === "bomShipping" || field === "requestedAmount") {
        if (value === null) {
          result[field] = null;
        } else if (typeof value === "number" && value >= 0) {
          result[field] = Math.round(value * 100) / 100;
        }
        continue;
      }
      if (field === "tier") {
        if (value === null) {
          result[field] = null;
        } else if (
          typeof value === "number" &&
          Number.isInteger(value) &&
          TIERS.some((t) => t.id === value)
        ) {
          result[field] = value;
        }
        continue;
      }
      if (field === "cartScreenshots") {
        if (Array.isArray(value) && value.every((v: unknown) => typeof v === "string")) {
          result[field] = value.map((v: string) => sanitize(v));
        }
        continue;
      }
      if (typeof value === "string") {
        if (URL_FIELDS.has(field)) {
          const normalized = normalizeUrl(value);
          if (!isValidUrl(normalized)) continue;
          result[field] = sanitize(normalized);
          continue;
        }
        result[field] = sanitize(value);
      } else {
        result[field] = value;
      }
    }
  }
  return result;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const roles = await getUserRoles(session.user.id);
  const isAdmin = hasRole(roles, Role.ADMIN);

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      workSessions: {
        include: { media: true },
        orderBy: { createdAt: "desc" },
      },
      badges: true,
      bomItems: {
        orderBy: { createdAt: "desc" },
      },
      hackatimeProjects: true,
    },
  });

  if (!project || project.deletedAt) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (project.userId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Fetch firmware hours from linked hackatime projects
  const user = await prisma.user.findUnique({
    where: { id: project.userId },
    select: { hackatimeUserId: true },
  });
  let firmwareHoursClaimed = 0;
  let firmwareHoursApproved = 0;
  if (user?.hackatimeUserId && project.hackatimeProjects.length > 0) {
    const results = await Promise.all(
      project.hackatimeProjects.map(async (hp) => {
        const totalSeconds = await fetchHackatimeProjectSeconds(
          user.hackatimeUserId!,
          hp.hackatimeProject,
        );
        return {
          claimed: hp.hoursApproved !== null ? hp.hoursApproved : totalSeconds / 3600,
          approved: hp.hoursApproved ?? 0,
        };
      }),
    );
    for (const { claimed, approved } of results) {
      firmwareHoursClaimed += claimed;
      firmwareHoursApproved += approved;
    }
  }

  const totalHoursClaimed =
    project.workSessions.reduce((acc, s) => acc + s.hoursClaimed, 0) + firmwareHoursClaimed;
  const totalHoursApproved =
    project.workSessions.reduce((acc, s) => acc + (s.hoursApproved ?? 0), 0) +
    firmwareHoursApproved;

  // The grant amount locked in at design approval - this is what the bits
  // ledger actually deducted, which can differ from requestedAmount (legacy
  // over-cap requests, BOM edits after approval, reviewer overrides).
  let chargedGrantAmount: number | null = null;
  if (project.designStatus === "approved") {
    const designAction = await prisma.projectReviewAction.findFirst({
      where: { projectId: id, stage: "DESIGN", decision: "APPROVED" },
      orderBy: { createdAt: "desc" },
      select: { grantAmount: true },
    });
    if (designAction?.grantAmount != null) {
      chargedGrantAmount = Math.round(designAction.grantAmount);
    }
  }

  return NextResponse.json({
    ...project,
    totalHoursClaimed,
    totalHoursApproved,
    chargedGrantAmount,
  });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const roles = await getUserRoles(session.user.id);
  const isAdmin = hasRole(roles, Role.ADMIN);

  const existingProject = await prisma.project.findUnique({
    where: { id },
  });

  if (!existingProject || existingProject.deletedAt) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (existingProject.userId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Prevent editing while either stage is in review (unless admin)
  const inReview =
    existingProject.designStatus === "in_review" || existingProject.buildStatus === "in_review";
  if (inReview && !isAdmin) {
    return NextResponse.json({ error: "Cannot edit project while in review" }, { status: 403 });
  }

  const buildApproved = existingProject.buildStatus === "approved";
  if (buildApproved && !isAdmin) {
    return NextResponse.json(
      { error: "Cannot edit project after build approval" },
      { status: 403 },
    );
  }

  const body = await request.json();
  const allowedData = pickAllowedFields(body);

  // Tier is locked once design is approved — only admins can change it after that point
  if (existingProject.designStatus === "approved" && !isAdmin && "tier" in allowedData) {
    delete (allowedData as Record<string, unknown>).tier;
  }

  // Clamp requestedAmount server-side: a user who bypasses the UI can't request
  // more than (a) their BOM total or (b) 50% of their tier's bit allocation.
  // Admins can set any value (e.g. to unstick a stale request after tier changes).
  if ("requestedAmount" in allowedData && allowedData.requestedAmount != null && !isAdmin) {
    const effectiveTier = (allowedData.tier as number | null | undefined) ?? existingProject.tier;
    const tierMax = effectiveTier ? Math.floor(getTierBits(effectiveTier) * 0.5) : Infinity;
    const bomItems = await prisma.bOMItem.findMany({
      where: { projectId: id },
      select: { totalCost: true, status: true },
    });
    const effectiveBomTax =
      (allowedData.bomTax as number | null | undefined) ?? existingProject.bomTax;
    const effectiveBomShipping =
      (allowedData.bomShipping as number | null | undefined) ?? existingProject.bomShipping;
    const bomCost = totalBomCost(bomItems, effectiveBomTax, effectiveBomShipping);
    const clamped = Math.min(allowedData.requestedAmount, bomCost, tierMax);
    allowedData.requestedAmount = Math.max(0, Math.round(clamped * 100) / 100);
  }

  if (Object.keys(allowedData).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const project = await prisma.project.update({
    where: { id },
    data: allowedData,
  });

  return NextResponse.json(project);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const roles = await getUserRoles(session.user.id);
  const isAdmin = hasRole(roles, Role.ADMIN);

  const existingProject = await prisma.project.findUnique({
    where: { id },
  });

  if (!existingProject || existingProject.deletedAt) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  if (existingProject.userId !== session.user.id && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const approvedSessionCount = await prisma.workSession.count({
    where: {
      projectId: id,
      hoursApproved: { not: null },
    },
  });

  if (approvedSessionCount > 0 && !isAdmin) {
    return NextResponse.json(
      { error: "Cannot delete project with approved sessions" },
      { status: 403 },
    );
  }

  await prisma.project.update({
    where: { id },
    data: { deletedAt: new Date(), deletedById: session.user.id },
  });

  await logAudit({
    action: AuditAction.USER_DELETE_PROJECT,
    actorId: session.user.id,
    actorEmail: session.user.email,
    targetType: "Project",
    targetId: id,
    metadata: { title: existingProject.title },
  });

  return NextResponse.json({ success: true });
}
