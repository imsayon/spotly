import { Injectable, BadRequestException, ConflictException, NotFoundException, ForbiddenException } from "@nestjs/common";
import { Prisma, QueueStatus } from "@prisma/client";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { AppEventsService } from "../../shared/events/app-events.service";
import { QueueUpdatePayload } from "@spotly/types";
import { createHash, randomBytes } from "node:crypto";

const active: QueueStatus[] = ["PENDING_ACCEPTANCE", "WAITING", "CALLED"];
const pendingCutoff = () => new Date(Date.now() - 10 * 60 * 1000);
const queueOutletSelect = {
  id: true,
  merchantId: true,
  name: true,
  address: true,
  lat: true,
  lng: true,
  isActive: true,
  openTime: true,
  closeTime: true,
  timezone: true,
  merchant: { select: { id: true, name: true } },
} as const;

@Injectable()
export class QueueService {
  constructor(private readonly prisma: PrismaService, private readonly appEvents: AppEventsService) {}

  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(work, { isolationLevel: "Serializable" });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === "P2034" && attempt < 3) continue;
          if (["P2002", "P2034"].includes(error.code)) {
            throw new ConflictException("The queue changed. Refresh and try again.");
          }
        }
        throw error;
      }
    }
  }

  async joinQueue(userId: string, outletId: string) {
    await this.cleanupStalePendingEntries();
    const entry = await this.transaction(async (tx) => {
      const outlet = await tx.outlet.findUnique({ where: { id: outletId } });
      if (!outlet?.isActive) throw new BadRequestException("This outlet is not accepting customers");
      if (await tx.queueEntry.findFirst({ where: { userId, status: { in: active } } })) {
        throw new ConflictException("You already have an active queue entry");
      }
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: outlet.timezone, year: "numeric", month: "2-digit", day: "2-digit",
      }).formatToParts(new Date());
      const part = (type: string) => parts.find((p) => p.type === type)!.value;
      const date = new Date(`${part("year")}-${part("month")}-${part("day")}T00:00:00Z`);
      const counter = await tx.outletDailyCounter.upsert({
        where: { outletId_date: { outletId, date } },
        update: { counter: { increment: 1 } }, create: { outletId, date, counter: 1 },
      });
      return tx.queueEntry.create({ data: { userId, outletId, tokenNumber: counter.counter, status: "PENDING_ACCEPTANCE" } });
    });
    await this.emitQueueUpdate(outletId);
    return entry;
  }

  private async entries(outletId: string) {
    return this.prisma.queueEntry.findMany({
      where: { outletId, status: { in: active } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, outletId: true, tokenNumber: true, status: true, createdAt: true, updatedAt: true, calledAt: true, servedAt: true },
    });
  }

  async getQueue(outletId: string) {
    await this.cleanupStalePendingEntries();
    return this.entries(outletId);
  }

  async getEntry(entryId: string, userId: string) {
    await this.cleanupStalePendingEntries();
    const entry = await this.prisma.queueEntry.findUnique({
      where: { id: entryId },
      select: { id: true, userId: true, outletId: true, status: true, tokenNumber: true, calledAt: true, servedAt: true, createdAt: true, updatedAt: true, outlet: { select: queueOutletSelect } },
    });
    if (!entry) throw new NotFoundException("Queue entry not found");
    if (entry.userId !== userId) throw new ForbiddenException("You can only view your own queue entry");
    return entry;
  }

  async getOutletHistory(outletId: string, userId: string) {
    await this.prisma.assertOutletOwner(outletId, userId);
    await this.cleanupStalePendingEntries();
    return this.prisma.$queryRaw`
      SELECT q."id", q."tokenNumber", q."status", q."createdAt", q."calledAt", q."servedAt"
      FROM "QueueEntry" q JOIN "Outlet" o ON o."id" = q."outletId"
      WHERE q."outletId" = ${outletId}
        AND q."createdAt" >= (date_trunc('day', now() AT TIME ZONE o."timezone") AT TIME ZONE o."timezone") AT TIME ZONE 'UTC'
      ORDER BY q."createdAt"`;
  }

  async getOutletVerification(outletId: string, userId: string) {
    await this.prisma.assertOutletOwner(outletId, userId);
    return this.prisma.queueEntry.findFirst({
      where: { outletId, status: "CALLED", verificationUsedAt: { not: null } },
      select: { id: true, outletId: true, verificationUsedAt: true },
    }).then(entry => entry ? { entryId: entry.id, outletId: entry.outletId, verifiedAt: entry.verificationUsedAt } : null);
  }

  async getActiveEntry(userId: string) {
    await this.cleanupStalePendingEntries();
    return this.prisma.queueEntry.findFirst({
      where: { userId, status: { in: active } },
      select: { id: true, userId: true, outletId: true, status: true, tokenNumber: true, calledAt: true, servedAt: true, createdAt: true, updatedAt: true, outlet: { select: queueOutletSelect } },
    });
  }

  async getHistory(userId: string) {
    await this.cleanupStalePendingEntries();
    return this.prisma.queueEntry.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, userId: true, outletId: true, status: true, tokenNumber: true, calledAt: true, servedAt: true, createdAt: true, updatedAt: true, outlet: { select: queueOutletSelect } },
    });
  }

  async issueVerification(userId: string, sessionId: string) {
    const entry = await this.prisma.queueEntry.findFirst({
      where: { userId, status: "CALLED" },
      orderBy: { calledAt: "desc" },
      select: { id: true, outletId: true, tokenNumber: true, verificationUsedAt: true },
    });
    if (!entry) throw new ConflictException("A QR is available only for your called ticket");
    if (entry.verificationUsedAt) throw new ConflictException("This ticket has already been verified");

    const token = randomBytes(32).toString("base64url");
    const digest = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 90 * 1000);
    const updated = await this.prisma.queueEntry.updateMany({
      where: { id: entry.id, userId, status: "CALLED", verificationUsedAt: null },
      data: {
        verificationTokenDigest: digest,
        verificationExpiresAt: expiresAt,
        verificationSessionId: sessionId,
      },
    });
    if (!updated.count) throw new ConflictException("Your called ticket changed. Refresh and try again");
    return { token, entryId: entry.id, outletId: entry.outletId, tokenNumber: entry.tokenNumber, expiresAt };
  }

  async redeemVerification(token: string, outletId: string, userId: string) {
    const digest = createHash("sha256").update(token).digest("hex");
    const now = new Date();
    const entry = await this.prisma.queueEntry.findFirst({
      where: { verificationTokenDigest: digest, outletId, status: "CALLED", verificationUsedAt: null, verificationExpiresAt: { gt: now } },
      select: { id: true, outletId: true, tokenNumber: true, outlet: { select: { merchant: { select: { ownerId: true } } } } },
    });
    if (!entry) throw new ConflictException("This customer QR is expired or already used");
    if (entry.outlet.merchant.ownerId !== userId) throw new ForbiddenException("You do not own this outlet");
    const result = await this.prisma.queueEntry.updateMany({
      where: { id: entry.id, outletId, status: "CALLED", verificationTokenDigest: digest, verificationUsedAt: null, verificationExpiresAt: { gt: now } },
      data: { verificationUsedAt: now, verificationExpiresAt: null },
    });
    if (!result.count) throw new ConflictException("This customer QR is expired or already used");
    await this.emitQueueUpdate(entry.outletId);
    return { verified: true, entryId: entry.id, outletId: entry.outletId, tokenNumber: entry.tokenNumber, verifiedAt: now };
  }

  async advanceQueue(outletId: string, userId: string) {
    await this.prisma.assertOutletOwner(outletId, userId);
    const entry = await this.transaction(async (tx) => {
      if (await tx.queueEntry.findFirst({ where: { outletId, status: "CALLED" } })) {
        throw new ConflictException("Complete the called customer before calling another");
      }
      const next = await tx.queueEntry.findFirst({ where: { outletId, status: "WAITING" }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
      if (!next) return null;
      return tx.queueEntry.update({ where: { id: next.id }, data: { status: "CALLED", calledAt: new Date() } });
    });
    if (entry) this.appEvents.emit("token:called", { outletId, payload: { outletId, tokenNumber: entry.tokenNumber } });
    await this.emitQueueUpdate(outletId);
    return entry;
  }

  async leaveQueue(entryId: string, userId: string) {
    const entry = await this.getEntry(entryId, userId);
    if (entry.userId !== userId) throw new ForbiddenException("You can only leave your own queue");
    const result = await this.prisma.queueEntry.updateMany({ where: { id: entryId, userId, status: { in: active } }, data: { status: "CANCELLED", verificationTokenDigest: null, verificationExpiresAt: null, verificationSessionId: null } });
    if (!result.count) throw new ConflictException("This entry is no longer active");
    await this.emitQueueUpdate(entry.outletId);
  }

  private async transition(entryId: string, outletId: string, userId: string, from: QueueStatus[], status: QueueStatus, requiresVerification = false) {
    await this.prisma.assertOutletOwner(outletId, userId);
    await this.cleanupStalePendingEntries();
    const result = await this.prisma.queueEntry.updateMany({
      where: { id: entryId, outletId, status: { in: from }, ...(requiresVerification ? { verificationUsedAt: { not: null } } : {}) },
      data: {
        status,
        ...(status === "SERVED" ? { servedAt: new Date() } : {}),
        ...(status === "SERVED" || status === "MISSED" ? { verificationTokenDigest: null, verificationExpiresAt: null, verificationSessionId: null } : {}),
      },
    });
    if (!result.count) throw new ConflictException(requiresVerification ? "This queue action is no longer available. Verify the customer's QR before marking served" : "This queue action is no longer available");
    await this.emitQueueUpdate(outletId);
  }

  acceptEntry(id: string, outletId: string, userId: string) { return this.transition(id, outletId, userId, ["PENDING_ACCEPTANCE"], "WAITING"); }
  rejectEntry(id: string, outletId: string, userId: string) { return this.transition(id, outletId, userId, ["PENDING_ACCEPTANCE", "WAITING"], "MISSED"); }
  markServed(id: string, outletId: string, userId: string) { return this.transition(id, outletId, userId, ["CALLED"], "SERVED", true); }
  markMissed(id: string, outletId: string, userId: string) { return this.transition(id, outletId, userId, ["CALLED"], "MISSED"); }

  async cleanupStalePendingEntries() {
    const cutoff = pendingCutoff();
    const stale = await this.prisma.queueEntry.findMany({ where: { status: "PENDING_ACCEPTANCE", createdAt: { lt: cutoff } }, select: { outletId: true } });
    if (!stale.length) return;
    await this.prisma.queueEntry.updateMany({ where: { status: "PENDING_ACCEPTANCE", createdAt: { lt: cutoff } }, data: { status: "MISSED", verificationTokenDigest: null, verificationExpiresAt: null, verificationSessionId: null } });
    for (const outletId of new Set(stale.map((entry) => entry.outletId))) await this.emitQueueUpdate(outletId);
  }

  private async emitQueueUpdate(outletId: string) {
    const entries = await this.entries(outletId);
    const payload: QueueUpdatePayload = { outletId, entries, currentToken: entries.find((entry) => entry.status === "CALLED")?.tokenNumber ?? 0 };
    this.appEvents.emit("queue:update", { outletId, payload });
  }
}
