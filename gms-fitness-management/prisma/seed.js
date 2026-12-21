import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getNextDateForDay(dayOfWeek) {
  const now = new Date();
  const diff = (dayOfWeek + 7 - now.getDay()) % 7;
  const target = addDays(now, diff === 0 ? 0 : diff);
  return target.toISOString().split('T')[0];
}

async function main() {
  console.log('🌱 Seeding GMS Pro Enterprise Database...');

  // Clean existing data in reverse dependency order
  await prisma.contactInquiry.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.progressLog.deleteMany();
  await prisma.mealPlan.deleteMany();
  await prisma.workoutPlan.deleteMany();
  await prisma.attendanceLog.deleteMany();
  await prisma.classBooking.deleteMany();
  await prisma.gymClass.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.membershipPlan.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  // 1. Create Membership Plans (EGP)
  const plans = await Promise.all([
    prisma.membershipPlan.create({
      data: {
        code: 'MONTHLY-PRO',
        nameAr: 'العضوية الشهرية بلس',
        nameEn: 'Monthly Pro Access',
        descriptionAr: 'دخول غير محدود لجميع صالات الحديد والكارديو والكلاسات الجماعية الأساسية.',
        descriptionEn: 'Unlimited access to strength & cardio floors plus core group studio classes.',
        durationDays: 30,
        priceEgp: 1650,
        freezeAllowanceDays: 5,
        ptSessionsIncluded: 1,
        isVip: false,
        badgeTextAr: 'بداية مثالية',
        badgeTextEn: 'Starter Choice',
        sortOrder: 1,
        featuresJson: JSON.stringify([
          'دخول غير محدود طوال أيام الأسبوع (6 ص - 12 م)',
          'تقييم InBody مجاني شهرياً + جلسة تهيئة مع مدرب',
          'حضور غير محدود لكلاسات HIIT والكارديو',
          'خزانة رقمية ذكية ومناشف معقمة مجانية',
          'إمكانية تجميد الاشتراك حتى 5 أيام'
        ])
      }
    }),
    prisma.membershipPlan.create({
      data: {
        code: 'QUARTERLY-ELITE',
        nameAr: 'الباقة الربع سنوية (3 شهور)',
        nameEn: 'Quarterly Performance (3 Months)',
        descriptionAr: 'الخيار الأكثر طلباً لتحقيق تحول بدني ملحوظ مع متابعة غذائية وتدريبية متكاملة.',
        descriptionEn: 'Our most popular transformation tier with structured nutrition and coach check-ins.',
        durationDays: 90,
        priceEgp: 4200,
        freezeAllowanceDays: 15,
        ptSessionsIncluded: 4,
        isVip: false,
        badgeTextAr: 'الأكثر مبيعاً',
        badgeTextEn: 'Most Popular',
        sortOrder: 2,
        featuresJson: JSON.stringify([
          'توفير 750 ج.م مقارنة بالاشتراك الشهري',
          '4 جلسات تدريب شخصي (PT) فردية',
          'برنامج تدريبي وغذائي مخصص عبر التطبيق',
          'دخول الساونا وغرفة البخار والريكفري',
          'إمكانية تجميد الاشتراك حتى 15 يوماً'
        ])
      }
    }),
    prisma.membershipPlan.create({
      data: {
        code: 'ANNUAL-VIP',
        nameAr: 'العضوية السنوية VIP Black',
        nameEn: 'Annual VIP Black Club',
        descriptionAr: 'تجربة نادي النخبة الشاملة على مدار العام مع مدرب شخصي ودخول لجميع الفروع في مصر.',
        descriptionEn: 'All-access executive membership across all Cairo branches with dedicated personal coaching.',
        durationDays: 365,
        priceEgp: 13500,
        freezeAllowanceDays: 45,
        ptSessionsIncluded: 12,
        isVip: true,
        badgeTextAr: 'نخبة VIP',
        badgeTextEn: 'VIP All-Access',
        sortOrder: 3,
        featuresJson: JSON.stringify([
          'دخول غير محدود لجميع الفروع (التجمع، زايد، المعادي)',
          '12 جلسة تدريب شخصي (PT) + متابعة أسبوعية',
          'جلسات استشفاء عضلي (Ice Bath & Cryo Lounge)',
          'دعوتان مجانيتان شهرياً للضيوف (Guest Passes)',
          'أولوية الحجز في الكلاسات + 45 يوم تجميد'
        ])
      }
    }),
    prisma.membershipPlan.create({
      data: {
        code: 'PT-TRANSFORM-12',
        nameAr: 'باقة التحول الشخصي (12 جلسة PT)',
        nameEn: '12-Session PT Transformation Pack',
        descriptionAr: 'تدريب فردي مكثف 1-على-1 مع نخبة مدربي GMS Pro لبناء العضلات أو خسارة الدهون.',
        descriptionEn: 'Intensive 1-on-1 personal training package with dedicated macro & hypertrophy programming.',
        durationDays: 60,
        priceEgp: 5400,
        freezeAllowanceDays: 10,
        ptSessionsIncluded: 12,
        isVip: true,
        badgeTextAr: 'تدريب خاص 1-on-1',
        badgeTextEn: '1-on-1 Coaching',
        sortOrder: 4,
        featuresJson: JSON.stringify([
          '12 جلسة تدريب شخصي خاص مع كوتش معتمد دولياً',
          'تصميم جدول تمارين وتغذية أسبوعي حسب تطورك',
          'قياس InBody كل أسبوعين وتحليل نسب العضلات والدهون',
          'دخول كامل للصالة طوال فترة الباقة (60 يوماً)'
        ])
      }
    })
  ]);

  // 2. Create Admin & Receptionist Staff
  const admin = await prisma.user.create({
    data: {
      memberCode: 'GMS-0001',
      fullName: 'كريم المنشاوي | المدير التنفيذي',
      email: 'admin@gmspro.eg',
      passwordHash,
      phone: '01001234567',
      role: 'ADMIN',
      gender: 'MALE',
      bio: 'General Manager & Operations Director — GMS Pro Egypt',
      isActive: true
    }
  });

  const receptionist = await prisma.user.create({
    data: {
      memberCode: 'GMS-0002',
      fullName: 'نورهان عادل | الاستقبال والمبيعات',
      email: 'desk@gmspro.eg',
      passwordHash,
      phone: '01012345678',
      role: 'RECEPTIONIST',
      gender: 'FEMALE',
      bio: 'Front Desk & Member Relations Lead — New Cairo Flagship',
      isActive: true
    }
  });

  // 3. Create Trainers
  const trainer1 = await prisma.user.create({
    data: {
      memberCode: 'GMS-TR01',
      fullName: 'كابتن طارق الشناوي',
      email: 'trainer@gmspro.eg',
      passwordHash,
      phone: '01022334455',
      role: 'TRAINER',
      gender: 'MALE',
      specialization: 'Hypertrophy, Strength & Athletic Conditioning',
      certifications: 'ISSA Master Trainer, NASM-CPT, Precision Nutrition L1',
      experienceYears: 9,
      rating: 4.98,
      bio: 'مدرب معتمد دولياً متخصص في بناء الكتلة العضلية وإعادة تأهيل الرياضيين وتصميم برامج التغذية الدقيقة.',
      isActive: true
    }
  });

  const trainer2 = await prisma.user.create({
    data: {
      memberCode: 'GMS-TR02',
      fullName: 'كابتن سلمى عبد الرحمن',
      email: 'salma.coach@gmspro.eg',
      passwordHash,
      phone: '01122334455',
      role: 'TRAINER',
      gender: 'FEMALE',
      specialization: 'HIIT, Functional CrossFit & Body Sculpting',
      certifications: 'ACE Certified, CrossFit Level 2, Pre/Post-Natal Specialist',
      experienceYears: 7,
      rating: 4.95,
      bio: 'متخصصة في تمارين الحرق عالي الكثافة HIIT ونحت القوام ورفع اللياقة القلبية والتنفسية.',
      isActive: true
    }
  });

  const trainer3 = await prisma.user.create({
    data: {
      memberCode: 'GMS-TR03',
      fullName: 'كابتن عمر الفاروق',
      email: 'omar.boxing@gmspro.eg',
      passwordHash,
      phone: '01222334455',
      role: 'TRAINER',
      gender: 'MALE',
      specialization: 'Pro Boxing, Kickboxing & Mobility',
      certifications: 'Egyptian Boxing Federation Coach, FMS Level 2',
      experienceYears: 11,
      rating: 4.97,
      bio: 'مدرب ملاكمة ولياقة قتالية محترف، يركز على السرعة، التوازن، وحرق السعرات بأسلوب احترافي.',
      isActive: true
    }
  });

  // 4. Create Members
  const member1 = await prisma.user.create({
    data: {
      memberCode: 'GMS-1001',
      fullName: 'أحمد محمود حسن',
      email: 'member@gmspro.eg',
      passwordHash,
      phone: '01098765432',
      role: 'MEMBER',
      gender: 'MALE',
      dateOfBirth: '1995-04-18',
      emergencyContact: '01011223344',
      assignedTrainerId: trainer1.id,
      isActive: true
    }
  });

  const member2 = await prisma.user.create({
    data: {
      memberCode: 'GMS-1002',
      fullName: 'مريم خالد إبراهيم',
      email: 'mariam@gmspro.eg',
      passwordHash,
      phone: '01198765432',
      role: 'MEMBER',
      gender: 'FEMALE',
      dateOfBirth: '1998-09-12',
      emergencyContact: '01155667788',
      assignedTrainerId: trainer2.id,
      isActive: true
    }
  });

  const member3 = await prisma.user.create({
    data: {
      memberCode: 'GMS-1003',
      fullName: 'يوسف سامح النجار',
      email: 'youssef@gmspro.eg',
      passwordHash,
      phone: '01298765432',
      role: 'MEMBER',
      gender: 'MALE',
      dateOfBirth: '1992-11-03',
      assignedTrainerId: trainer1.id,
      isActive: true
    }
  });

  const member4 = await prisma.user.create({
    data: {
      memberCode: 'GMS-1004',
      fullName: 'دينا أشرف سليمان',
      email: 'dina@gmspro.eg',
      passwordHash,
      phone: '01598765432',
      role: 'MEMBER',
      gender: 'FEMALE',
      dateOfBirth: '1996-02-25',
      assignedTrainerId: trainer3.id,
      isActive: true
    }
  });

  const now = new Date();

  // 5. Create Subscriptions
  const sub1 = await prisma.subscription.create({
    data: {
      userId: member1.id,
      planId: plans[2].id, // Annual VIP
      status: 'ACTIVE',
      startDate: addDays(now, -42),
      endDate: addDays(now, 323),
      remainingFreezeDays: 45,
      ptSessionsRemaining: 9,
      autoRenew: true
    }
  });

  const sub2 = await prisma.subscription.create({
    data: {
      userId: member2.id,
      planId: plans[1].id, // Quarterly
      status: 'ACTIVE',
      startDate: addDays(now, -20),
      endDate: addDays(now, 70),
      remainingFreezeDays: 15,
      ptSessionsRemaining: 3
    }
  });

  const sub3 = await prisma.subscription.create({
    data: {
      userId: member3.id,
      planId: plans[0].id, // Monthly (Expired example for testing QR denial & renewal)
      status: 'EXPIRED',
      startDate: addDays(now, -35),
      endDate: addDays(now, -5),
      remainingFreezeDays: 0,
      ptSessionsRemaining: 0
    }
  });

  const sub4 = await prisma.subscription.create({
    data: {
      userId: member4.id,
      planId: plans[3].id, // PT Pack
      status: 'ACTIVE',
      startDate: addDays(now, -10),
      endDate: addDays(now, 50),
      remainingFreezeDays: 10,
      ptSessionsRemaining: 10
    }
  });

  // 6. Create Gym Classes
  const classes = await Promise.all([
    prisma.gymClass.create({
      data: {
        titleAr: 'حرق الدهون المكثف HIIT Burn',
        titleEn: 'GMS Redline HIIT Burn',
        descriptionAr: 'تمرين متواتر عالي الكثافة يجمع بين الجري السريع وتمارين المقاومة لحرق حتى 750 سعرة.',
        descriptionEn: 'High-intensity interval training combining sprint intervals and metabolic conditioning.',
        category: 'HIIT',
        trainerId: trainer2.id,
        dayOfWeek: now.getDay(),
        startTime: '18:00',
        endTime: '19:00',
        durationMinutes: 60,
        room: 'Redline Studio A',
        capacity: 18,
        caloriesBurn: 720,
        level: 'INTERMEDIATE'
      }
    }),
    prisma.gymClass.create({
      data: {
        titleAr: 'قوة وضخامة عضلية Power Hypertrophy',
        titleEn: 'Barbell Strength & Hypertrophy',
        descriptionAr: 'تطوير القوة القصوى في الرفعات المركبة (سكوات، بنش برس، ديدليفت) بإشراف احترافي.',
        descriptionEn: 'Progressive overload barbell mechanics focusing on compound lifts and muscular symmetry.',
        category: 'STRENGTH',
        trainerId: trainer1.id,
        dayOfWeek: (now.getDay() + 1) % 7,
        startTime: '19:30',
        endTime: '20:30',
        durationMinutes: 60,
        room: 'Iron Arena',
        capacity: 14,
        caloriesBurn: 540,
        level: 'ALL'
      }
    }),
    prisma.gymClass.create({
      data: {
        titleAr: 'ملاكمة ولياقة قتالية Pro Boxing',
        titleEn: 'Fight Club Pro Boxing',
        descriptionAr: 'تقنيات الملاكمة، أكياس اللكم، والتوافق العضلي العصبي لزيادة التحمل والرشاقة.',
        descriptionEn: 'Authentic boxing combinations, heavy bag rounds, and athletic footwork drills.',
        category: 'BOXING',
        trainerId: trainer3.id,
        dayOfWeek: (now.getDay() + 2) % 7,
        startTime: '20:00',
        endTime: '21:00',
        durationMinutes: 60,
        room: 'Combat Zone',
        capacity: 16,
        caloriesBurn: 680,
        level: 'ALL'
      }
    }),
    prisma.gymClass.create({
      data: {
        titleAr: 'كروس فت وتحدي الأداء CrossFit WOD',
        titleEn: 'CrossFit Performance WOD',
        descriptionAr: 'تحدي اللياقة الشاملة والجمباز ورفع الأثقال الأولمبية في أجواء حماسية.',
        descriptionEn: 'Functional movement at high intensity blending Olympic lifting, gymnastics, and conditioning.',
        category: 'CROSSFIT',
        trainerId: trainer1.id,
        dayOfWeek: (now.getDay() + 3) % 7,
        startTime: '17:30',
        endTime: '18:30',
        durationMinutes: 60,
        room: 'Turf Box',
        capacity: 15,
        caloriesBurn: 760,
        level: 'ADVANCED'
      }
    }),
    prisma.gymClass.create({
      data: {
        titleAr: 'يوجا واستشفاء عضلي Power Yoga & Mobility',
        titleEn: 'Recovery Flow & Power Yoga',
        descriptionAr: 'تحسين مرونة المفاصل، تخفيف التوتر، وتسريع الاستشفاء العضلي بعد التمارين الشاقة.',
        descriptionEn: 'Deep myofascial release, joint mobility, and breathwork to accelerate muscular recovery.',
        category: 'YOGA',
        trainerId: trainer2.id,
        dayOfWeek: (now.getDay() + 4) % 7,
        startTime: '11:00',
        endTime: '12:00',
        durationMinutes: 60,
        room: 'Zen Loft',
        capacity: 20,
        caloriesBurn: 320,
        level: 'BEGINNER'
      }
    }),
    prisma.gymClass.create({
      data: {
        titleAr: 'سبينينج إيقاعي Rhythm Cycle',
        titleEn: 'Midnight Rhythm Cycling',
        descriptionAr: 'جولة دراجات داخلية عالية الطاقة على أنغام الموسيقى الحماسية وإضاءة النيون.',
        descriptionEn: 'Beat-driven indoor cycling climbs and sprints with live performance telemetry.',
        category: 'SPIN',
        trainerId: trainer3.id,
        dayOfWeek: (now.getDay() + 5) % 7,
        startTime: '18:30',
        endTime: '19:15',
        durationMinutes: 45,
        room: 'Cycle Theater',
        capacity: 22,
        caloriesBurn: 640,
        level: 'ALL'
      }
    })
  ]);

  // 7. Create Class Bookings
  await prisma.classBooking.create({
    data: {
      classId: classes[0].id,
      userId: member1.id,
      sessionDate: getNextDateForDay(classes[0].dayOfWeek),
      status: 'CONFIRMED'
    }
  });
  await prisma.classBooking.create({
    data: {
      classId: classes[1].id,
      userId: member1.id,
      sessionDate: getNextDateForDay(classes[1].dayOfWeek),
      status: 'CONFIRMED'
    }
  });
  await prisma.classBooking.create({
    data: {
      classId: classes[0].id,
      userId: member2.id,
      sessionDate: getNextDateForDay(classes[0].dayOfWeek),
      status: 'CONFIRMED'
    }
  });

  // 8. Create Workout & Meal Plans
  await prisma.workoutPlan.create({
    data: {
      memberId: member1.id,
      trainerId: trainer1.id,
      title: 'برنامج التضخيم العضلي الصافي (Push / Pull / Legs)',
      goal: 'زيادة الكتلة العضلية 4 كجم مع الحفاظ على نسبة دهون أقل من 13%',
      durationWeeks: 8,
      notes: 'التركيز على التحكم السلبي 3 ثوانٍ في كل عدة، والالتزام بالراحة المحددة.',
      exercisesJson: JSON.stringify([
        { day: 'اليوم 1 - دفع (Push)', name: 'Incline Barbell Bench Press', sets: 4, reps: '8-10', restSec: 90, notes: 'زيادة الوزن تدريجياً في آخر مجموعتين' },
        { day: 'اليوم 1 - دفع (Push)', name: 'Seated Dumbbell Shoulder Press', sets: 4, reps: '10-12', restSec: 75, notes: 'مدى حركي كامل دون قفل الكوع' },
        { day: 'اليوم 1 - دفع (Push)', name: 'Cable Lateral Raises', sets: 4, reps: '15', restSec: 60, notes: 'ثبات الجذع تماماً' },
        { day: 'اليوم 2 - سحب (Pull)', name: 'Weighted Pull-Ups / Lat Pulldown', sets: 4, reps: '8-10', restSec: 90, notes: 'سحب الكوع للأسفل وعصر عضلات الظهر' },
        { day: 'اليوم 2 - سحب (Pull)', name: 'Chest-Supported T-Bar Row', sets: 4, reps: '10-12', restSec: 75, notes: 'ثبات ثانية في أقصى انقباض' },
        { day: 'اليوم 3 - أرجل (Legs)', name: 'High-Bar Back Squat', sets: 4, reps: '6-8', restSec: 120, notes: 'النزول تحت مستوى الركبة بتحكم' },
        { day: 'اليوم 3 - أرجل (Legs)', name: 'Romanian Deadlift (RDL)', sets: 3, reps: '10', restSec: 90, notes: 'إطالة كاملة للعضلة الخلفية' }
      ])
    }
  });

  await prisma.mealPlan.create({
    data: {
      memberId: member1.id,
      trainerId: trainer1.id,
      title: 'نظام التغذية الرياضي عالي البروتين (2,650 سعرة)',
      dailyCalories: 2650,
      proteinGrams: 195,
      carbsGrams: 290,
      fatsGrams: 75,
      notes: 'شرب 3.5 لتر ماء يومياً + 5 جم كرياتين مونوهيدرات بعد التمرين.',
      mealsJson: JSON.stringify([
        { time: '08:30 ص', mealName: 'وجبة الإفطار', items: '4 بيضات كاملة + 80 جم شوفان بالحليب خالي الدسم + موزة + ملعقة زبدة فول سوداني', calories: 680, protein: 42 },
        { time: '01:30 م', mealName: 'وجبة الغداء (قبل التمرين)', items: '220 جم صدور دجاج مشوية + 250 جم أرز بسمتي مطبوخ + سلطة خضراء بزيت الزيتون', calories: 740, protein: 58 },
        { time: '05:30 م', mealName: 'سناك الطاقة', items: 'سكوب واي بروتين + 2 تمر مجدول + فنجان قهوة إسبريسو', calories: 260, protein: 27 },
        { time: '08:30 م', mealName: 'وجبة بعد التمرين', items: '220 جم ستيك لحم صافي أو سمك فيليه + 250 جم بطاطا حلوة مشوية + بروكلي', calories: 650, protein: 52 },
        { time: '11:00 م', mealName: 'وجبة قبل النوم', items: '200 جم جبن قريش أو زبادي يوناني + حفنة لوز نيء', calories: 320, protein: 26 }
      ])
    }
  });

  // 9. Create Progress Logs for Member 1
  const progressData = [
    { daysAgo: 60, weightKg: 86.4, bodyFatPct: 18.2, muscleMassKg: 38.5, benchPressKg: 85, squatKg: 110, deadliftKg: 130, notes: 'بداية البرنامج التدريبي' },
    { daysAgo: 45, weightKg: 85.1, bodyFatPct: 16.9, muscleMassKg: 39.1, benchPressKg: 90, squatKg: 117.5, deadliftKg: 140, notes: 'تحسن ملحوظ في التحمل والقوة' },
    { daysAgo: 30, weightKg: 84.0, bodyFatPct: 15.6, muscleMassKg: 39.8, benchPressKg: 95, squatKg: 125, deadliftKg: 150, notes: 'قياس InBody الشهري - نزول 2.4 كجم دهون' },
    { daysAgo: 14, weightKg: 83.2, bodyFatPct: 14.5, muscleMassKg: 40.4, benchPressKg: 100, squatKg: 132.5, deadliftKg: 160, notes: 'رقم قياسي جديد 100 كجم بنش برس!' },
    { daysAgo: 2,  weightKg: 82.5, bodyFatPct: 13.8, muscleMassKg: 40.9, benchPressKg: 105, squatKg: 140, deadliftKg: 170, notes: 'أفضل فورمة بدنية حتى الآن' }
  ];

  for (const p of progressData) {
    await prisma.progressLog.create({
      data: {
        userId: member1.id,
        loggedAt: addDays(now, -p.daysAgo),
        weightKg: p.weightKg,
        bodyFatPct: p.bodyFatPct,
        muscleMassKg: p.muscleMassKg,
        benchPressKg: p.benchPressKg,
        squatKg: p.squatKg,
        deadliftKg: p.deadliftKg,
        notes: p.notes
      }
    });
  }

  // 10. Create Realistic Egyptian Payment Transactions
  await prisma.paymentTransaction.create({
    data: {
      receiptNumber: 'REC-2026-8801',
      userId: member1.id,
      planId: plans[2].id,
      subscriptionId: sub1.id,
      gateway: 'PAYMOB',
      paymentMethod: 'CARD_MEEZA',
      amountEgp: 13500,
      status: 'PAID',
      gatewayOrderId: 'PMB-994012',
      gatewayReference: 'MZA-44192038',
      paidAt: addDays(now, -42),
      createdAt: addDays(now, -42)
    }
  });

  await prisma.paymentTransaction.create({
    data: {
      receiptNumber: 'REC-2026-8802',
      userId: member2.id,
      planId: plans[1].id,
      subscriptionId: sub2.id,
      gateway: 'PAYMOB',
      paymentMethod: 'VODAFONE_CASH',
      amountEgp: 4200,
      status: 'PAID',
      gatewayOrderId: 'PMB-994188',
      gatewayReference: 'VFC-77129401',
      walletPhone: '01098761122',
      paidAt: addDays(now, -20),
      createdAt: addDays(now, -20)
    }
  });

  await prisma.paymentTransaction.create({
    data: {
      receiptNumber: 'REC-2026-8803',
      userId: member4.id,
      planId: plans[3].id,
      subscriptionId: sub4.id,
      gateway: 'INSTAPAY',
      paymentMethod: 'INSTAPAY',
      amountEgp: 5400,
      status: 'PAID',
      gatewayReference: 'IPA-202611209812',
      instapayHandle: 'dina.ashraf@instapay',
      processedBy: admin.fullName,
      paidAt: addDays(now, -10),
      createdAt: addDays(now, -10)
    }
  });

  await prisma.paymentTransaction.create({
    data: {
      receiptNumber: 'REC-2026-8804',
      userId: member3.id,
      planId: plans[1].id,
      gateway: 'INSTAPAY',
      paymentMethod: 'INSTAPAY',
      amountEgp: 4200,
      status: 'PENDING_VERIFICATION',
      gatewayReference: 'IPA-202612014490',
      instapayHandle: 'youssef.elnaggar@instapay',
      receiptProofUrl: 'https://instapay.eg/receipt/IPA-202612014490',
      createdAt: addDays(now, -1)
    }
  });

  await prisma.paymentTransaction.create({
    data: {
      receiptNumber: 'REC-2026-8805',
      userId: member2.id,
      planId: plans[0].id,
      gateway: 'DESK',
      paymentMethod: 'CASH_DESK',
      amountEgp: 1650,
      status: 'PAID',
      gatewayReference: 'POS-NC-0092',
      processedBy: receptionist.fullName,
      paidAt: addDays(now, -5),
      createdAt: addDays(now, -5)
    }
  });

  // 11. Create Attendance Logs (Peak Hours & Check-ins)
  const checkInHours = [7, 8, 9, 11, 14, 17, 18, 18, 19, 19, 19, 20, 20, 21];
  for (let i = 0; i < checkInHours.length; i++) {
    const t = new Date(now);
    t.setHours(checkInHours[i], (i * 7) % 55, 0, 0);
    await prisma.attendanceLog.create({
      data: {
        userId: i % 3 === 0 ? member1.id : i % 3 === 1 ? member2.id : member4.id,
        checkInTime: t,
        method: i % 4 === 0 ? 'MANUAL_DESK' : 'QR_SCAN',
        gateName: 'Main Turnstile - New Cairo',
        verifiedBy: receptionist.fullName,
        status: 'GRANTED'
      }
    });
  }

  // 12. Create Gym Equipment Inventory
  await prisma.equipment.createMany({
    data: [
      {
        assetCode: 'EQ-CRD-01',
        nameAr: 'مشاية كهربائية احترافية Artis Run',
        nameEn: 'Technogym Artis Run Treadmill',
        category: 'CARDIO',
        brand: 'Technogym',
        quantity: 12,
        condition: 'OPTIMAL',
        locationZone: 'Cardio Deck - Level 2',
        lastMaintainedAt: addDays(now, -15),
        nextMaintenanceAt: addDays(now, 45),
        notes: 'تعمل بكفاءة 100% مع شاشات تفاعلية'
      },
      {
        assetCode: 'EQ-STR-02',
        nameAr: 'محطة كابل كروس مزدوجة',
        nameEn: 'Life Fitness Dual Adjustable Pulley',
        category: 'STRENGTH',
        brand: 'Life Fitness',
        quantity: 4,
        condition: 'OPTIMAL',
        locationZone: 'Strength Arena',
        lastMaintainedAt: addDays(now, -10),
        nextMaintenanceAt: addDays(now, 50)
      },
      {
        assetCode: 'EQ-FW-03',
        nameAr: 'منصة رفع أثقال أولمبية + بارات Eleiko',
        nameEn: 'Eleiko Olympic Lifting Platform & Barbells',
        category: 'FREE_WEIGHTS',
        brand: 'Eleiko',
        quantity: 6,
        condition: 'OPTIMAL',
        locationZone: 'Iron Arena',
        lastMaintainedAt: addDays(now, -20),
        nextMaintenanceAt: addDays(now, 40)
      },
      {
        assetCode: 'EQ-CRD-04',
        nameAr: 'جهاز تجديف مائي Concept2 RowErg',
        nameEn: 'Concept2 RowErg PM5',
        category: 'CARDIO',
        brand: 'Concept2',
        quantity: 8,
        condition: 'MAINTENANCE',
        locationZone: 'Turf Box',
        lastMaintainedAt: addDays(now, -65),
        nextMaintenanceAt: addDays(now, 2),
        notes: 'جهاز رقم 4 يحتاج معايرة شاشة PM5'
      },
      {
        assetCode: 'EQ-STR-05',
        nameAr: 'جهاز هاك سكوات احترافي Hammer Strength',
        nameEn: 'Hammer Strength Plate-Loaded Hack Squat',
        category: 'STRENGTH',
        brand: 'Hammer Strength',
        quantity: 2,
        condition: 'OPTIMAL',
        locationZone: 'Leg Zone',
        lastMaintainedAt: addDays(now, -8),
        nextMaintenanceAt: addDays(now, 52)
      }
    ]
  });

  // 13. Create Sample Contact Inquiry
  await prisma.contactInquiry.create({
    data: {
      fullName: 'طارق حسام الدين',
      email: 'tarek.hossam@example.com',
      phone: '01066554433',
      branch: 'New Cairo - Fifth Settlement',
      subject: 'استفسار عن اشتراك الشركات (Corporate Package)',
      message: 'نرغب في الاشتراك لعدد 15 موظفاً في فرع التجمع الخامس، برجاء التواصل لعرض الأسعار.',
      status: 'NEW'
    }
  });

  console.log('✅ Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
