import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { validateBody } from '../middleware/validate.js';
import { EGYPT_PAYMENT_METHODS } from '../services/egyptPaymentService.js';

const router = express.Router();

const contactSchema = z.object({
  fullName: z.string().min(2, 'الاسم مطلوب').max(100),
  email: z.string().email('البريد الإلكتروني غير صحيح'),
  phone: z.string().min(8, 'رقم الهاتف مطلوب').max(25),
  branch: z.string().min(2).max(100).default('New Cairo - Fifth Settlement'),
  subject: z.string().min(2, 'الموضوع مطلوب').max(150),
  message: z.string().min(5, 'يرجى كتابة تفاصيل رسالتك').max(2000)
});

function getNextDateForDay(dayOfWeek) {
  const now = new Date();
  const diff = (dayOfWeek + 7 - now.getDay()) % 7;
  const target = new Date(now);
  target.setDate(target.getDate() + diff);
  return target.toISOString().split('T')[0];
}

router.get('/bootstrap', async (_req, res, next) => {
  try {
    const [plans, trainers, rawClasses, totalMembers, totalEquipment] = await Promise.all([
      prisma.membershipPlan.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' }
      }),
      prisma.user.findMany({
        where: { role: 'TRAINER', isActive: true },
        select: {
          id: true,
          memberCode: true,
          fullName: true,
          specialization: true,
          bio: true,
          certifications: true,
          experienceYears: true,
          rating: true,
          gender: true
        },
        orderBy: { experienceYears: 'desc' }
      }),
      prisma.gymClass.findMany({
        where: { isActive: true },
        include: {
          trainer: {
            select: { id: true, fullName: true, specialization: true }
          },
          bookings: {
            where: { status: { in: ['CONFIRMED', 'WAITLISTED'] } },
            select: { id: true, status: true, sessionDate: true, userId: true }
          }
        },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }]
      }),
      prisma.user.count({ where: { role: 'MEMBER', isActive: true } }),
      prisma.equipment.aggregate({ _sum: { quantity: true } })
    ]);

    const formattedPlans = plans.map((p) => ({
      ...p,
      features: JSON.parse(p.featuresJson || '[]')
    }));

    const classes = rawClasses.map((c) => {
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

    const transformations = [
      {
        id: 'tr-1',
        memberName: 'كريم عبد العزيز — 29 سنة',
        memberNameEn: 'Karim Abdelaziz — Age 29',
        duration: '16 أسبوعاً',
        durationEn: '16 Weeks',
        headlineAr: 'خسارة 14.5 كجم دهون وبناء 4.2 كجم عضل صافي',
        headlineEn: '-14.5 kg Body Fat & +4.2 kg Lean Muscle',
        beforeStats: '96.5 كجم • 26.4% دهون',
        afterStats: '86.2 كجم • 13.9% دهون',
        coachName: 'كابتن طارق الشناوي',
        quoteAr: 'الالتزام بالجدول الغذائي ومتابعة الكوتش أسبوعياً عبر GMS Pro غيّر حياتي وطاقتي بالكامل.',
        quoteEn: 'Weekly macro tracking and coach check-ins inside GMS Pro completely transformed my physique and energy.'
      },
      {
        id: 'tr-2',
        memberName: 'نادية مصطفى — 32 سنة',
        memberNameEn: 'Nadia Mostafa — Age 32',
        duration: '12 أسبوعاً',
        durationEn: '12 Weeks',
        headlineAr: 'نحت القوام ورفع اللياقة القلبية بعد الولادة',
        headlineEn: 'Post-Natal Core Conditioning & Body Sculpt',
        beforeStats: '78.0 كجم • 31.0% دهون',
        afterStats: '64.5 كجم • 21.5% دهون',
        coachName: 'كابتن سلمى عبد الرحمن',
        quoteAr: 'كلاسات HIIT وحجز الحصص الفوري من الموبايل خلاني منتظمة 4 أيام في الأسبوع بدون أي أعذار.',
        quoteEn: 'Instant mobile class booking and HIIT sessions kept me consistent 4 days a week without missing a beat.'
      },
      {
        id: 'tr-3',
        memberName: 'عمر الشافعي — 25 سنة',
        memberNameEn: 'Omar El-Shafei — Age 25',
        duration: '20 أسبوعاً',
        durationEn: '20 Weeks',
        headlineAr: 'زيادة 8 كجم كتلة عضلية وتحطيم أرقام القوة',
        headlineEn: '+8.0 kg Lean Mass & Strength PRs',
        beforeStats: '68.0 كجم • بنش 60 كجم',
        afterStats: '76.0 كجم • بنش 110 كجم',
        coachName: 'كابتن عمر الفاروق',
        quoteAr: 'تسجيل الأوزان القياسية ومتابعة التطور البياني في لوحة العضو حافز لا يتوقف.',
        quoteEn: 'Tracking my PRs and progress curves right inside my member portal kept me locked in every single week.'
      }
    ];

    const branches = [
      {
        id: 'nc',
        nameAr: 'فرع التجمع الخامس (Flagship Arena)',
        nameEn: 'New Cairo — Fifth Settlement Flagship',
        addressAr: 'شارع التسعين الشمالي، مول كايرو فيستيفال سيتي — الدور الثاني، القاهرة الجديدة',
        addressEn: 'North 90th Street, Cairo Festival City District, New Cairo',
        hours: '06:00 AM – 12:00 AM',
        phone: '0100-987-6543',
        facilities: ['Iron Arena', 'Cryo & Sauna Lounge', 'Redline HIIT Studio', 'Protein Bar']
      },
      {
        id: 'sz',
        nameAr: 'فرع الشيخ زايد (West Hub)',
        nameEn: 'Sheikh Zayed — Arkan West Hub',
        addressAr: 'محور 26 يوليو، أركان بلازا توسعات الشيخ زايد، الجيزة',
        addressEn: '26th of July Corridor, Arkan Extension, Sheikh Zayed, Giza',
        hours: '06:00 AM – 12:00 AM',
        phone: '0111-987-6543',
        facilities: ['Olympic Lifting Zone', 'Boxing Ring', 'Zen Yoga Loft', 'VIP Valet']
      },
      {
        id: 'md',
        nameAr: 'فرع المعادي (Nile View Club)',
        nameEn: 'Maadi — Degla Executive Club',
        addressAr: 'شارع 233 دجلة المعادي، بجوار نادي المعادي، القاهرة',
        addressEn: 'Street 233, Degla Maadi, Cairo',
        hours: '06:30 AM – 11:30 PM',
        phone: '0122-987-6543',
        facilities: ['Strength & Cardio', 'Cycle Theater', 'InBody Lab', 'Recovery Lounge']
      }
    ];

    res.json({
      plans: formattedPlans,
      trainers,
      classes,
      transformations,
      branches,
      paymentMethods: Object.values(EGYPT_PAYMENT_METHODS),
      stats: {
        activeMembers: totalMembers + 1240,
        weeklyClasses: classes.length * 6,
        certifiedCoaches: trainers.length + 15,
        equipmentUnits: (totalEquipment._sum.quantity || 32) + 140
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/contact', validateBody(contactSchema), async (req, res, next) => {
  try {
    const inquiry = await prisma.contactInquiry.create({
      data: req.validatedBody
    });
    res.status(201).json({
      message: 'تم استلام رسالتك بنجاح! سيتواصل معك فريق خدمة الأعضاء خلال ساعات.',
      inquiry
    });
  } catch (err) {
    next(err);
  }
});

export default router;
