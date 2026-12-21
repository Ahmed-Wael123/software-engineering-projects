import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = express.Router();

const workoutPlanSchema = z.object({
  memberId: z.string().min(1, 'يرجى اختيار العضو'),
  title: z.string().min(3, 'عنوان البرنامج التدريبي مطلوب'),
  goal: z.string().min(3, 'الهدف التدريبي مطلوب'),
  durationWeeks: z.coerce.number().int().min(1).max(52).default(4),
  notes: z.string().max(1000).optional().nullable(),
  exercises: z
    .array(
      z.object({
        day: z.string().min(1),
        name: z.string().min(1),
        sets: z.coerce.number().int().min(1).max(20),
        reps: z.string().min(1),
        restSec: z.coerce.number().int().min(10).max(600).default(60),
        notes: z.string().optional().default('')
      })
    )
    .min(1, 'يرجى إضافة تمرين واحد على الأقل')
});

const mealPlanSchema = z.object({
  memberId: z.string().min(1, 'يرجى اختيار العضو'),
  title: z.string().min(3, 'عنوان الخطة الغذائية مطلوب'),
  dailyCalories: z.coerce.number().int().min(900).max(8000),
  proteinGrams: z.coerce.number().int().min(30).max(500),
  carbsGrams: z.coerce.number().int().min(20).max(900),
  fatsGrams: z.coerce.number().int().min(15).max(300),
  notes: z.string().max(1000).optional().nullable(),
  meals: z
    .array(
      z.object({
        time: z.string().min(1),
        mealName: z.string().min(1),
        items: z.string().min(2),
        calories: z.coerce.number().int().min(50).max(3000),
        protein: z.coerce.number().int().min(0).max(200)
      })
    )
    .min(1, 'يرجى إضافة وجبة واحدة على الأقل')
});

router.get('/dashboard', authenticateToken, authorizeRoles('TRAINER', 'ADMIN'), async (req, res, next) => {
  try {
    const trainerFilter = req.user.role === 'TRAINER' ? { assignedTrainerId: req.user.id } : {};
    const classFilter = req.user.role === 'TRAINER' ? { trainerId: req.user.id, isActive: true } : { isActive: true };

    const [clients, allMembers, classes, recentWorkouts, recentMeals] = await Promise.all([
      prisma.user.findMany({
        where: { role: 'MEMBER', isActive: true, ...trainerFilter },
        select: {
          id: true,
          memberCode: true,
          fullName: true,
          email: true,
          phone: true,
          gender: true,
          subscriptions: {
            include: { plan: { select: { nameAr: true, nameEn: true } } },
            orderBy: { endDate: 'desc' },
            take: 1
          },
          progressLogs: {
            orderBy: { loggedAt: 'desc' },
            take: 2
          },
          memberWorkouts: {
            where: { isActive: true },
            select: { id: true, title: true, createdAt: true },
            take: 1
          },
          memberMeals: {
            where: { isActive: true },
            select: { id: true, title: true, dailyCalories: true, createdAt: true },
            take: 1
          }
        },
        orderBy: { fullName: 'asc' }
      }),
      prisma.user.findMany({
        where: { role: 'MEMBER', isActive: true },
        select: { id: true, memberCode: true, fullName: true },
        orderBy: { fullName: 'asc' }
      }),
      prisma.gymClass.findMany({
        where: classFilter,
        include: {
          trainer: { select: { fullName: true } },
          bookings: {
            where: { status: { in: ['CONFIRMED', 'WAITLISTED', 'ATTENDED'] } },
            include: {
              user: { select: { id: true, memberCode: true, fullName: true, phone: true } }
            },
            orderBy: { bookedAt: 'asc' }
          }
        },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }]
      }),
      prisma.workoutPlan.findMany({
        where: req.user.role === 'TRAINER' ? { trainerId: req.user.id } : {},
        include: { member: { select: { fullName: true, memberCode: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10
      }),
      prisma.mealPlan.findMany({
        where: req.user.role === 'TRAINER' ? { trainerId: req.user.id } : {},
        include: { member: { select: { fullName: true, memberCode: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10
      })
    ]);

    res.json({
      clients,
      allMembers,
      classes,
      recentWorkouts,
      recentMeals
    });
  } catch (err) {
    next(err);
  }
});

router.post('/workout-plans', authenticateToken, authorizeRoles('TRAINER', 'ADMIN'), validateBody(workoutPlanSchema), async (req, res, next) => {
  try {
    const { memberId, title, goal, durationWeeks, notes, exercises } = req.validatedBody;
    // Deactivate older plans so the newest assigned plan is primary
    await prisma.workoutPlan.updateMany({
      where: { memberId, isActive: true },
      data: { isActive: false }
    });

    const created = await prisma.workoutPlan.create({
      data: {
        memberId,
        trainerId: req.user.id,
        title,
        goal,
        durationWeeks,
        notes: notes || null,
        exercisesJson: JSON.stringify(exercises),
        isActive: true
      }
    });

    res.status(201).json({
      message: 'تم إنشاء وتعيين البرنامج التدريبي للعضو بنجاح!',
      workoutPlan: created
    });
  } catch (err) {
    next(err);
  }
});

router.post('/meal-plans', authenticateToken, authorizeRoles('TRAINER', 'ADMIN'), validateBody(mealPlanSchema), async (req, res, next) => {
  try {
    const { memberId, title, dailyCalories, proteinGrams, carbsGrams, fatsGrams, notes, meals } = req.validatedBody;
    await prisma.mealPlan.updateMany({
      where: { memberId, isActive: true },
      data: { isActive: false }
    });

    const created = await prisma.mealPlan.create({
      data: {
        memberId,
        trainerId: req.user.id,
        title,
        dailyCalories,
        proteinGrams,
        carbsGrams,
        fatsGrams,
        notes: notes || null,
        mealsJson: JSON.stringify(meals),
        isActive: true
      }
    });

    res.status(201).json({
      message: 'تم إنشاء وتعيين الخطة الغذائية للعضو بنجاح!',
      mealPlan: created
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/bookings/:bookingId/attendance', authenticateToken, authorizeRoles('TRAINER', 'ADMIN', 'RECEPTIONIST'), async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['ATTENDED', 'CONFIRMED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid booking attendance status' });
    }
    const updated = await prisma.classBooking.update({
      where: { id: req.params.bookingId },
      data: { status }
    });
    res.json({ message: 'تم تحديث حضور المتدرب بنجاح', booking: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
