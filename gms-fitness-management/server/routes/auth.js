import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { signAuthToken } from '../lib/jwt.js';
import { authenticateToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getActiveOrLatestSubscription } from '../services/subscriptionService.js';

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().min(3, 'الاسم الكامل يجب أن يكون 3 أحرف على الأقل').max(100),
  email: z.string().email('صيغة البريد الإلكتروني غير صحيحة').transform((v) => v.toLowerCase().trim()),
  password: z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل').max(120),
  phone: z.string().min(8, 'رقم الهاتف مطلوب').max(25).optional(),
  gender: z.enum(['MALE', 'FEMALE']).optional().default('MALE'),
  planId: z.string().optional()
});

const loginSchema = z.object({
  email: z.string().email('صيغة البريد الإلكتروني غير صحيحة').transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1, 'كلمة المرور مطلوبة')
});

const updateProfileSchema = z.object({
  fullName: z.string().min(3).max(100).optional(),
  phone: z.string().min(8).max(25).optional(),
  emergencyContact: z.string().max(40).optional(),
  dateOfBirth: z.string().max(20).optional(),
  bio: z.string().max(500).optional()
});

async function generateUniqueMemberCode() {
  const count = await prisma.user.count();
  const num = 1001 + count + Math.floor(Math.random() * 90);
  const code = `GMS-${num}`;
  const exists = await prisma.user.findUnique({ where: { memberCode: code } });
  if (exists) {
    return `GMS-${Date.now().toString().slice(-5)}`;
  }
  return code;
}

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const { fullName, email, password, phone, gender } = req.validatedBody;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.' });
    }

    // Assign an available trainer automatically for new members
    const defaultTrainer = await prisma.user.findFirst({
      where: { role: 'TRAINER', isActive: true },
      orderBy: { createdAt: 'asc' }
    });

    const passwordHash = await bcrypt.hash(password, 10);
    const memberCode = await generateUniqueMemberCode();

    const user = await prisma.user.create({
      data: {
        memberCode,
        fullName,
        email,
        passwordHash,
        phone: phone || null,
        role: 'MEMBER',
        gender,
        assignedTrainerId: defaultTrainer ? defaultTrainer.id : null,
        isActive: true
      }
    });

    const token = signAuthToken(user);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        memberCode: user.memberCode,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        gender: user.gender
      },
      subscription: null
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة أو الحساب غير مفعل.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
    }

    const token = signAuthToken(user);
    const subscription = await getActiveOrLatestSubscription(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        memberCode: user.memberCode,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        gender: user.gender,
        specialization: user.specialization
      },
      subscription
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        memberCode: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        gender: true,
        dateOfBirth: true,
        emergencyContact: true,
        specialization: true,
        bio: true,
        certifications: true,
        experienceYears: true,
        rating: true,
        assignedTrainer: {
          select: {
            id: true,
            fullName: true,
            specialization: true,
            phone: true,
            rating: true
          }
        }
      }
    });

    const subscription = await getActiveOrLatestSubscription(req.user.id);

    res.json({
      user,
      subscription
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', authenticateToken, validateBody(updateProfileSchema), async (req, res, next) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: req.validatedBody,
      select: {
        id: true,
        memberCode: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        gender: true,
        dateOfBirth: true,
        emergencyContact: true,
        bio: true
      }
    });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
