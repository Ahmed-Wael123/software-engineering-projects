import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.js';
import { buildSignedQrPayload, generateQrDataUrl } from '../lib/qr.js';
import { getActiveOrLatestSubscription, toggleFreezeSubscription } from '../services/subscriptionService.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

const progressSchema = z.object({
  weightKg: z.coerce.number().min(30).max(300),
  bodyFatPct: z.coerce.number().min(3).max(65).optional().nullable(),
  muscleMassKg: z.coerce.number().min(15).max(150).optional().nullable(),
  chestCm: z.coerce.number().min(50).max(200).optional().nullable(),
  waistCm: z.coerce.number().min(40).max(200).optional().nullable(),
  benchPressKg: z.coerce.number().min(0).max(500).optional().nullable(),
  squatKg: z.coerce.number().min(0).max(600).optional().nullable(),
  deadliftKg: z.coerce.number().min(0).max(600).optional().nullable(),
  notes: z.string().max(400).optional().nullable()
});

router.get('/dashboard', authenticateToken, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const subscription = await getActiveOrLatestSubscription(userId);

    const qrPayload = buildSignedQrPayload(req.user);
    const qrDataUrl = await generateQrDataUrl(qrPayload);

    const [workoutPlans, mealPlans, bookings, progressLogs, transactions, attendanceLogs] = await Promise.all([
      prisma.workoutPlan.findMany({
        where: { memberId: userId, isActive: true },
        include: {
          trainer: { select: { id: true, fullName: true, specialization: true } }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.mealPlan.findMany({
        where: { memberId: userId, isActive: true },
        include: {
          trainer: { select: { id: true, fullName: true, specialization: true } }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.classBooking.findMany({
        where: { userId, status: { in: ['CONFIRMED', 'WAITLISTED', 'ATTENDED'] } },
        include: {
          gymClass: {
            include: {
              trainer: { select: { fullName: true } }
            }
          }
        },
        orderBy: { sessionDate: 'asc' }
      }),
      prisma.progressLog.findMany({
        where: { userId },
        orderBy: { loggedAt: 'asc' }
      }),
      prisma.paymentTransaction.findMany({
        where: { userId },
        include: {
          plan: { select: { nameAr: true, nameEn: true, durationDays: true } }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.attendanceLog.findMany({
        where: { userId },
        orderBy: { checkInTime: 'desc' },
        take: 15
      })
    ]);

    let daysRemaining = 0;
    if (subscription && (subscription.status === 'ACTIVE' || subscription.status === 'FROZEN')) {
      const diff = new Date(subscription.endDate).getTime() - Date.now();
      daysRemaining = Math.max(0, Math.ceil(diff / 86400000));
    }

    res.json({
      subscription: subscription ? { ...subscription, daysRemaining } : null,
      qrCard: {
        memberCode: req.user.memberCode,
        fullName: req.user.fullName,
        qrPayload,
        qrDataUrl,
        accessGranted: subscription?.status === 'ACTIVE' && daysRemaining > 0
      },
      workoutPlans: workoutPlans.map((w) => ({
        ...w,
        exercises: JSON.parse(w.exercisesJson || '[]')
      })),
      mealPlans: mealPlans.map((m) => ({
        ...m,
        meals: JSON.parse(m.mealsJson || '[]')
      })),
      bookings,
      progressLogs,
      transactions,
      attendanceLogs
    });
  } catch (err) {
    next(err);
  }
});

router.post('/subscription/toggle-freeze', authenticateToken, async (req, res, next) => {
  try {
    const updated = await toggleFreezeSubscription({
      userId: req.user.id,
      subscriptionId: req.body?.subscriptionId
    });
    res.json({
      message:
        updated.status === 'FROZEN'
          ? 'تم تجميد اشتراكك بنجاح. تم إيقاف احتساب الأيام مؤقتاً.'
          : 'تم إعادة تفعيل اشتراكك وإضافة أيام التجميد إلى تاريخ الانتهاء!',
      subscription: updated
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/progress', authenticateToken, validateBody(progressSchema), async (req, res, next) => {
  try {
    const log = await prisma.progressLog.create({
      data: {
        userId: req.user.id,
        ...req.validatedBody
      }
    });
    res.status(201).json({
      message: 'تم تسجيل قياساتك وأرقامك القياسية بنجاح!',
      log
    });
  } catch (err) {
    next(err);
  }
});

export default router;
