import prisma from '../lib/prisma.js';

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export async function syncUserSubscriptions(userId) {
  const now = new Date();
  await prisma.subscription.updateMany({
    where: {
      userId,
      status: 'ACTIVE',
      endDate: { lt: now }
    },
    data: {
      status: 'EXPIRED'
    }
  });

  return prisma.subscription.findFirst({
    where: { userId },
    include: { plan: true },
    orderBy: [{ status: 'asc' }, { endDate: 'desc' }, { createdAt: 'desc' }]
  });
}

export async function getActiveOrLatestSubscription(userId) {
  await syncUserSubscriptions(userId);
  const activeOrFrozen = await prisma.subscription.findFirst({
    where: {
      userId,
      status: { in: ['ACTIVE', 'FROZEN'] }
    },
    include: { plan: true },
    orderBy: { endDate: 'desc' }
  });

  if (activeOrFrozen) return activeOrFrozen;

  return prisma.subscription.findFirst({
    where: { userId },
    include: { plan: true },
    orderBy: { createdAt: 'desc' }
  });
}

export async function activateOrUpgradeSubscription({ userId, planId }) {
  const plan = await prisma.membershipPlan.findUnique({ where: { id: planId } });
  if (!plan) {
    throw new Error('Membership plan not found');
  }

  await syncUserSubscriptions(userId);
  const now = new Date();

  const existing = await prisma.subscription.findFirst({
    where: {
      userId,
      status: { in: ['ACTIVE', 'FROZEN'] }
    },
    orderBy: { endDate: 'desc' }
  });

  if (existing && existing.planId === plan.id && existing.status === 'ACTIVE') {
    const baseEnd = existing.endDate > now ? existing.endDate : now;
    return prisma.subscription.update({
      where: { id: existing.id },
      data: {
        endDate: addDays(baseEnd, plan.durationDays),
        remainingFreezeDays: existing.remainingFreezeDays + plan.freezeAllowanceDays,
        ptSessionsRemaining: existing.ptSessionsRemaining + plan.ptSessionsIncluded
      },
      include: { plan: true }
    });
  }

  // Carry over remaining days on upgrade if active
  let carryOverDays = 0;
  let carryOverPt = 0;
  if (existing) {
    if (existing.status === 'ACTIVE' && existing.endDate > now) {
      carryOverDays = Math.min(30, Math.ceil((existing.endDate.getTime() - now.getTime()) / 86400000));
    }
    carryOverPt = existing.ptSessionsRemaining || 0;
    await prisma.subscription.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED' }
    });
  }

  return prisma.subscription.create({
    data: {
      userId,
      planId: plan.id,
      status: 'ACTIVE',
      startDate: now,
      endDate: addDays(now, plan.durationDays + carryOverDays),
      remainingFreezeDays: plan.freezeAllowanceDays,
      ptSessionsRemaining: plan.ptSessionsIncluded + carryOverPt,
      autoRenew: false
    },
    include: { plan: true }
  });
}

export async function toggleFreezeSubscription({ userId, subscriptionId, isAdminOverride = false }) {
  const where = subscriptionId ? { id: subscriptionId } : { userId, status: { in: ['ACTIVE', 'FROZEN'] } };
  const sub = await prisma.subscription.findFirst({
    where,
    include: { plan: true },
    orderBy: { endDate: 'desc' }
  });

  if (!sub) {
    throw new Error('No active or frozen subscription found');
  }
  if (!isAdminOverride && sub.userId !== userId) {
    throw new Error('Unauthorized subscription access');
  }

  const now = new Date();

  if (sub.status === 'ACTIVE') {
    if (!isAdminOverride && sub.remainingFreezeDays <= 0) {
      throw new Error('No freeze days remaining on this plan');
    }
    return prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: 'FROZEN',
        frozenAt: now
      },
      include: { plan: true }
    });
  }

  if (sub.status === 'FROZEN') {
    const frozenAt = sub.frozenAt ? new Date(sub.frozenAt) : now;
    const rawDays = Math.max(1, Math.ceil((now.getTime() - frozenAt.getTime()) / 86400000));
    const creditedDays = isAdminOverride ? rawDays : Math.min(rawDays, Math.max(1, sub.remainingFreezeDays));
    const nextFreezeAllowance = Math.max(0, sub.remainingFreezeDays - creditedDays);

    return prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status: 'ACTIVE',
        frozenAt: null,
        endDate: addDays(sub.endDate, creditedDays),
        remainingFreezeDays: nextFreezeAllowance
      },
      include: { plan: true }
    });
  }

  throw new Error(`Cannot freeze/unfreeze subscription in ${sub.status} state`);
}
