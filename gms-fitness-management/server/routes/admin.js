import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  activateOrUpgradeSubscription,
  toggleFreezeSubscription,
  addDays
} from '../services/subscriptionService.js';

const router = express.Router();

const createUserSchema = z.object({
  fullName: z.string().min(3).max(100),
  email: z.string().email().transform((v) => v.toLowerCase().trim()),
  password: z.string().min(6).default('Demo@1234'),
  phone: z.string().optional().nullable(),
  role: z.enum(['MEMBER', 'TRAINER', 'RECEPTIONIST', 'ADMIN']).default('MEMBER'),
  gender: z.enum(['MALE', 'FEMALE']).default('MALE'),
  specialization: z.string().optional().nullable(),
  certifications: z.string().optional().nullable(),
  experienceYears: z.coerce.number().int().min(0).max(40).optional().default(0),
  planId: z.string().optional().nullable()
});

const equipmentSchema = z.object({
  assetCode: z.string().min(2).max(30),
  nameAr: z.string().min(2).max(120),
  nameEn: z.string().min(2).max(120),
  category: z.enum(['CARDIO', 'STRENGTH', 'FREE_WEIGHTS', 'FUNCTIONAL']),
  brand: z.string().min(2).max(80),
  quantity: z.coerce.number().int().min(1).max(200),
  condition: z.enum(['OPTIMAL', 'MAINTENANCE', 'OUT_OF_ORDER']).default('OPTIMAL'),
  locationZone: z.string().min(2).max(80).default('Strength Floor'),
  notes: z.string().max(400).optional().nullable()
});

router.get('/overview', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (_req, res, next) => {
  try {
    const [
      users,
      plans,
      transactions,
      attendanceLogs,
      classes,
      equipment,
      inquiries
    ] = await Promise.all([
      prisma.user.findMany({
        include: {
          subscriptions: {
            include: { plan: true },
            orderBy: { endDate: 'desc' },
            take: 1
          },
          assignedTrainer: {
            select: { id: true, fullName: true }
          },
          _count: {
            select: { assignedMembers: true, taughtClasses: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.membershipPlan.findMany({ orderBy: { sortOrder: 'asc' } }),
      prisma.paymentTransaction.findMany({
        include: {
          user: { select: { id: true, memberCode: true, fullName: true, email: true, phone: true } },
          plan: { select: { id: true, nameAr: true, nameEn: true } }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.attendanceLog.findMany({
        include: {
          user: { select: { memberCode: true, fullName: true, role: true } }
        },
        orderBy: { checkInTime: 'desc' },
        take: 100
      }),
      prisma.gymClass.findMany({
        where: { isActive: true },
        include: {
          trainer: { select: { id: true, fullName: true } },
          _count: { select: { bookings: true } }
        },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }]
      }),
      prisma.equipment.findMany({ orderBy: { assetCode: 'asc' } }),
      prisma.contactInquiry.findMany({ orderBy: { createdAt: 'desc' } })
    ]);

    const members = users.filter((u) => u.role === 'MEMBER');
    const staff = users.filter((u) => u.role !== 'MEMBER');

    const activeMembersCount = members.filter((m) => m.subscriptions[0]?.status === 'ACTIVE').length;
    const frozenMembersCount = members.filter((m) => m.subscriptions[0]?.status === 'FROZEN').length;
    const expiredMembersCount = members.filter((m) => m.subscriptions[0]?.status === 'EXPIRED').length;
    const churnRate =
      members.length > 0 ? Number(((expiredMembersCount / members.length) * 100).toFixed(1)) : 0;

    const paidTransactions = transactions.filter((t) => t.status === 'PAID');
    const totalRevenueEgp = paidTransactions.reduce((acc, t) => acc + t.amountEgp, 0);
    const pendingVerificationCount = transactions.filter((t) => t.status === 'PENDING_VERIFICATION').length;

    // Revenue by Egyptian Payment Method
    const methodBreakdown = {};
    for (const tx of paidTransactions) {
      methodBreakdown[tx.paymentMethod] = (methodBreakdown[tx.paymentMethod] || 0) + tx.amountEgp;
    }

    // Peak Hours histogram (06:00 to 23:00)
    const hourBuckets = Array.from({ length: 18 }, (_, idx) => {
      const hour = idx + 6;
      return {
        hour: `${String(hour).padStart(2, '0')}:00`,
        count: 0
      };
    });
    for (const log of attendanceLogs) {
      if (log.status === 'GRANTED') {
        const h = new Date(log.checkInTime).getHours();
        if (h >= 6 && h <= 23) {
          hourBuckets[h - 6].count += 1;
        }
      }
    }

    res.json({
      kpis: {
        totalRevenueEgp,
        activeMembersCount,
        frozenMembersCount,
        expiredMembersCount,
        totalMembersCount: members.length,
        churnRate,
        pendingVerificationCount,
        todayCheckIns: attendanceLogs.filter((l) => l.status === 'GRANTED').length
      },
      methodBreakdown,
      peakHours: hourBuckets,
      members,
      staff,
      plans,
      transactions,
      attendanceLogs: attendanceLogs.slice(0, 25),
      classes,
      equipment,
      inquiries
    });
  } catch (err) {
    next(err);
  }
});

router.post('/users', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), validateBody(createUserSchema), async (req, res, next) => {
  try {
    const data = req.validatedBody;
    if (req.user.role === 'RECEPTIONIST' && data.role !== 'MEMBER') {
      return res.status(403).json({ error: 'موظف الاستقبال يمكنه إضافة أعضاء فقط.' });
    }

    const exists = await prisma.user.findUnique({ where: { email: data.email } });
    if (exists) {
      return res.status(409).json({ error: 'البريد الإلكتروني مسجل مسبقاً.' });
    }

    const count = await prisma.user.count();
    const prefix = data.role === 'TRAINER' ? 'GMS-TR' : data.role === 'MEMBER' ? 'GMS-' : 'GMS-ST';
    const memberCode = `${prefix}${1001 + count + Math.floor(Math.random() * 50)}`;
    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        memberCode,
        fullName: data.fullName,
        email: data.email,
        passwordHash,
        phone: data.phone || null,
        role: data.role,
        gender: data.gender,
        specialization: data.specialization || null,
        certifications: data.certifications || null,
        experienceYears: data.experienceYears || 0,
        isActive: true
      }
    });

    if (data.role === 'MEMBER' && data.planId) {
      await activateOrUpgradeSubscription({ userId: user.id, planId: data.planId });
    }

    res.status(201).json({
      message: 'تم إنشاء الحساب بنجاح!',
      user
    });
  } catch (err) {
    next(err);
  }
});

router.post('/members/:userId/subscription-action', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req, res, next) => {
  try {
    const { action, planId, extraDays } = req.body;
    const { userId } = req.params;

    if (action === 'FREEZE_TOGGLE') {
      const sub = await toggleFreezeSubscription({ userId, isAdminOverride: true });
      return res.json({ message: 'تم تحديث حالة تجميد الاشتراك بنجاح.', subscription: sub });
    }

    if (action === 'ASSIGN_PLAN' && planId) {
      const sub = await activateOrUpgradeSubscription({ userId, planId });
      return res.json({ message: 'تم تفعيل الباقة الجديدة للعضو بنجاح.', subscription: sub });
    }

    if (action === 'EXTEND_DAYS') {
      const days = Number(extraDays || 7);
      const sub = await prisma.subscription.findFirst({
        where: { userId },
        orderBy: { endDate: 'desc' }
      });
      if (!sub) {
        return res.status(404).json({ error: 'لا يوجد اشتراك لهذا العضو لتمديده.' });
      }
      const base = new Date(sub.endDate) > new Date() ? new Date(sub.endDate) : new Date();
      const updated = await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          status: 'ACTIVE',
          endDate: addDays(base, days)
        }
      });
      return res.json({ message: `تم تمديد الاشتراك ${days} يوماً بنجاح!`, subscription: updated });
    }

    res.status(400).json({ error: 'Invalid subscription action' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/users/:userId', authenticateToken, authorizeRoles('ADMIN'), async (req, res, next) => {
  try {
    if (req.params.userId === req.user.id) {
      return res.status(400).json({ error: 'لا يمكنك حذف حسابك الشخصي أثناء تسجيل الدخول.' });
    }
    await prisma.user.delete({ where: { id: req.params.userId } });
    res.json({ message: 'تم حذف المستخدم بنجاح.' });
  } catch (err) {
    next(err);
  }
});

router.post('/equipment', authenticateToken, authorizeRoles('ADMIN'), validateBody(equipmentSchema), async (req, res, next) => {
  try {
    const created = await prisma.equipment.create({
      data: {
        ...req.validatedBody,
        lastMaintainedAt: new Date()
      }
    });
    res.status(201).json({ message: 'تم إضافة المعدة الرياضية إلى المخزون.', equipment: created });
  } catch (err) {
    next(err);
  }
});

router.patch('/equipment/:id', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req, res, next) => {
  try {
    const { condition, notes } = req.body;
    const updated = await prisma.equipment.update({
      where: { id: req.params.id },
      data: {
        ...(condition ? { condition } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(condition === 'OPTIMAL' ? { lastMaintainedAt: new Date() } : {})
      }
    });
    res.json({ message: 'تم تحديث حالة الجهاز بنجاح.', equipment: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/inquiries/:id', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req, res, next) => {
  try {
    const updated = await prisma.contactInquiry.update({
      where: { id: req.params.id },
      data: { status: req.body.status || 'CONTACTED' }
    });
    res.json({ message: 'تم تحديث حالة الرسالة.', inquiry: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
