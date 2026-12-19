import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getActiveOrLatestSubscription } from '../services/subscriptionService.js';

const router = express.Router();

const createClassSchema = z.object({
  titleAr: z.string().min(2),
  titleEn: z.string().min(2),
  descriptionAr: z.string().min(5),
  descriptionEn: z.string().min(5),
  category: z.enum(['HIIT', 'STRENGTH', 'YOGA', 'BOXING', 'SPIN', 'CROSSFIT']),
  trainerId: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.coerce.number().int().min(15).max(180).default(60),
  room: z.string().min(2).default('Main Arena'),
  capacity: z.coerce.number().int().min(2).max(100).default(20),
  caloriesBurn: z.coerce.number().int().min(100).max(1500).default(550),
  level: z.enum(['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('ALL')
});

function getNextDateForDay(dayOfWeek) {
  const now = new Date();
  const diff = (dayOfWeek + 7 - now.getDay()) % 7;
  const target = new Date(now);
  target.setDate(target.getDate() + diff);
  return target.toISOString().split('T')[0];
}

router.get('/', async (_req, res, next) => {
  try {
    const rawClasses = await prisma.gymClass.findMany({
      where: { isActive: true },
      include: {
        trainer: { select: { id: true, fullName: true, specialization: true, rating: true } },
        bookings: {
          where: { status: { in: ['CONFIRMED', 'WAITLISTED'] } },
          select: { id: true, userId: true, sessionDate: true, status: true, waitlistPosition: true }
        }
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }]
    });

    const formatted = rawClasses.map((c) => {
      const nextDate = getNextDateForDay(c.dayOfWeek);
      const sessionBookings = c.bookings.filter((b) => b.sessionDate === nextDate);
      const confirmedCount = sessionBookings.filter((b) => b.status === 'CONFIRMED').length;
      const waitlistCount = sessionBookings.filter((b) => b.status === 'WAITLISTED').length;
      return {
        ...c,
        nextSessionDate: nextDate,
        confirmedCount,
        waitlistCount,
        spotsRemaining: Math.max(0, c.capacity - confirmedCount)
      };
    });

    res.json({ classes: formatted });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticateToken, authorizeRoles('ADMIN'), validateBody(createClassSchema), async (req, res, next) => {
  try {
    const created = await prisma.gymClass.create({
      data: req.validatedBody,
      include: { trainer: { select: { id: true, fullName: true } } }
    });
    res.status(201).json({
      message: 'تم إضافة الكلاس التدريبي إلى الجدول بنجاح!',
      gymClass: created
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticateToken, authorizeRoles('ADMIN'), async (req, res, next) => {
  try {
    await prisma.gymClass.update({
      where: { id: req.params.id },
      data: { isActive: false }
    });
    res.json({ message: 'تم أرشفة الكلاس بنجاح.' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/book', authenticateToken, async (req, res, next) => {
  try {
    const gymClass = await prisma.gymClass.findUnique({ where: { id: req.params.id } });
    if (!gymClass || !gymClass.isActive) {
      return res.status(404).json({ error: 'الكلاس غير متاح حالياً.' });
    }

    // Require active subscription for members
    if (req.user.role === 'MEMBER') {
      const sub = await getActiveOrLatestSubscription(req.user.id);
      if (!sub || sub.status !== 'ACTIVE') {
        return res.status(403).json({
          error: 'يجب أن يكون لديك اشتراك نشط لحجز الكلاسات الجماعية.'
        });
      }
    }

    const sessionDate = req.body?.sessionDate || getNextDateForDay(gymClass.dayOfWeek);

    const existing = await prisma.classBooking.findUnique({
      where: {
        classId_userId_sessionDate: {
          classId: gymClass.id,
          userId: req.user.id,
          sessionDate
        }
      }
    });

    if (existing && (existing.status === 'CONFIRMED' || existing.status === 'WAITLISTED')) {
      return res.status(409).json({
        error:
          existing.status === 'CONFIRMED'
            ? 'أنت مسجل بالفعل في هذا الكلاس!'
            : `أنت بالفعل في قائمة الانتظار (الترتيب #${existing.waitlistPosition}).`
      });
    }

    const activeBookings = await prisma.classBooking.findMany({
      where: {
        classId: gymClass.id,
        sessionDate,
        status: { in: ['CONFIRMED', 'WAITLISTED'] }
      }
    });

    const confirmedCount = activeBookings.filter((b) => b.status === 'CONFIRMED').length;
    const waitlistCount = activeBookings.filter((b) => b.status === 'WAITLISTED').length;

    const isFull = confirmedCount >= gymClass.capacity;
    const status = isFull ? 'WAITLISTED' : 'CONFIRMED';
    const waitlistPosition = isFull ? waitlistCount + 1 : null;

    const booking = existing
      ? await prisma.classBooking.update({
          where: { id: existing.id },
          data: { status, waitlistPosition, bookedAt: new Date() },
          include: { gymClass: true }
        })
      : await prisma.classBooking.create({
          data: {
            classId: gymClass.id,
            userId: req.user.id,
            sessionDate,
            status,
            waitlistPosition
          },
          include: { gymClass: true }
        });

    res.status(201).json({
      message: isFull
        ? `الكلاس مكتمل العدد حالياً — تم إضافتك لقائمة الانتظار (رقم #${waitlistPosition})`
        : 'تم تأكيد حجز مكانك في الكلاس بنجاح!',
      booking
    });
  } catch (err) {
    next(err);
  }
});

router.post('/bookings/:bookingId/cancel', authenticateToken, async (req, res, next) => {
  try {
    const booking = await prisma.classBooking.findUnique({
      where: { id: req.params.bookingId }
    });

    if (!booking) {
      return res.status(404).json({ error: 'الحجز غير موجود.' });
    }
    if (req.user.role === 'MEMBER' && booking.userId !== req.user.id) {
      return res.status(403).json({ error: 'غير مصرح بإلغاء هذا الحجز.' });
    }

    const wasConfirmed = booking.status === 'CONFIRMED';

    await prisma.classBooking.update({
      where: { id: booking.id },
      data: { status: 'CANCELLED', waitlistPosition: null }
    });

    // Promote #1 waitlisted member automatically if a confirmed seat opened up
    if (wasConfirmed) {
      const nextInLine = await prisma.classBooking.findFirst({
        where: {
          classId: booking.classId,
          sessionDate: booking.sessionDate,
          status: 'WAITLISTED'
        },
        orderBy: [{ waitlistPosition: 'asc' }, { bookedAt: 'asc' }]
      });

      if (nextInLine) {
        await prisma.classBooking.update({
          where: { id: nextInLine.id },
          data: { status: 'CONFIRMED', waitlistPosition: null }
        });

        // Re-index remaining waitlisted bookings
        const remainingWaitlist = await prisma.classBooking.findMany({
          where: {
            classId: booking.classId,
            sessionDate: booking.sessionDate,
            status: 'WAITLISTED'
          },
          orderBy: [{ waitlistPosition: 'asc' }, { bookedAt: 'asc' }]
        });

        for (let i = 0; i < remainingWaitlist.length; i++) {
          await prisma.classBooking.update({
            where: { id: remainingWaitlist[i].id },
            data: { waitlistPosition: i + 1 }
          });
        }
      }
    }

    res.json({ message: 'تم إلغاء الحجز بنجاح.' });
  } catch (err) {
    next(err);
  }
});

export default router;
