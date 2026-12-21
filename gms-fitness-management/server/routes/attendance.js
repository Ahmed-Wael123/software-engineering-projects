import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { verifyQrInput, verifyQrSignatureForUser } from '../lib/qr.js';
import { getActiveOrLatestSubscription } from '../services/subscriptionService.js';

const router = express.Router();

const scanSchema = z.object({
  qrInput: z.string().min(2, 'يرجى إدخال كود العضو أو مسح رمز QR'),
  gateName: z.string().max(100).optional().default('Main Turnstile - New Cairo')
});

router.post('/scan', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST', 'TRAINER'), validateBody(scanSchema), async (req, res, next) => {
  try {
    const { qrInput, gateName } = req.validatedBody;
    const parsed = verifyQrInput(qrInput);

    if (!parsed.valid) {
      return res.status(400).json({
        granted: false,
        error: `رمز QR غير صالح: ${parsed.reason}`
      });
    }

    const member = await prisma.user.findUnique({
      where: { memberCode: parsed.memberCode }
    });

    if (!member) {
      return res.status(404).json({
        granted: false,
        error: `لم يتم العثور على عضو بالكود ${parsed.memberCode}`
      });
    }

    if (!verifyQrSignatureForUser(member, parsed)) {
      await prisma.attendanceLog.create({
        data: {
          userId: member.id,
          method: 'QR_SCAN',
          gateName,
          verifiedBy: req.user.fullName,
          status: 'DENIED',
          denyReason: 'Invalid QR cryptographic signature'
        }
      });
      return res.status(403).json({
        granted: false,
        error: 'توقيع رمز QR غير مطابق (بطاقة مزورة أو منتهية).'
      });
    }

    if (!member.isActive) {
      await prisma.attendanceLog.create({
        data: {
          userId: member.id,
          method: parsed.isSignedToken ? 'QR_SCAN' : 'MANUAL_DESK',
          gateName,
          verifiedBy: req.user.fullName,
          status: 'DENIED',
          denyReason: 'Member account suspended'
        }
      });
      return res.status(403).json({
        granted: false,
        error: 'حساب العضو موقوف إدارياً.'
      });
    }

    // Staff & Trainers always pass turnstile
    if (member.role !== 'MEMBER') {
      const log = await prisma.attendanceLog.create({
        data: {
          userId: member.id,
          method: parsed.isSignedToken ? 'QR_SCAN' : 'MANUAL_DESK',
          gateName,
          verifiedBy: req.user.fullName,
          status: 'GRANTED'
        }
      });
      return res.json({
        granted: true,
        message: `أهلاً بك ${member.fullName} (${member.role}) — تم تسجيل الدخول`,
        member: {
          id: member.id,
          memberCode: member.memberCode,
          fullName: member.fullName,
          role: member.role
        },
        subscription: null,
        log
      });
    }

    const subscription = await getActiveOrLatestSubscription(member.id);

    if (!subscription || subscription.status !== 'ACTIVE') {
      const reason =
        subscription?.status === 'FROZEN'
          ? 'الاشتراك مجمد حالياً (FROZEN) — يرجى فك التجميد أولاً'
          : 'الاشتراك منتهي أو غير مفعل (EXPIRED)';

      const log = await prisma.attendanceLog.create({
        data: {
          userId: member.id,
          method: parsed.isSignedToken ? 'QR_SCAN' : 'MANUAL_DESK',
          gateName,
          verifiedBy: req.user.fullName,
          status: 'DENIED',
          denyReason: reason
        }
      });

      return res.status(403).json({
        granted: false,
        error: `تم رفض الدخول لـ ${member.fullName}: ${reason}`,
        member: {
          id: member.id,
          memberCode: member.memberCode,
          fullName: member.fullName
        },
        subscription,
        log
      });
    }

    const daysRemaining = Math.max(
      0,
      Math.ceil((new Date(subscription.endDate).getTime() - Date.now()) / 86400000)
    );

    const log = await prisma.attendanceLog.create({
      data: {
        userId: member.id,
        method: parsed.isSignedToken ? 'QR_SCAN' : 'MANUAL_DESK',
        gateName,
        verifiedBy: req.user.fullName,
        status: 'GRANTED'
      }
    });

    res.json({
      granted: true,
      message: `تم السماح بالدخول — ${member.fullName} (متبقي ${daysRemaining} يوم)`,
      member: {
        id: member.id,
        memberCode: member.memberCode,
        fullName: member.fullName,
        role: member.role
      },
      subscription: {
        ...subscription,
        daysRemaining
      },
      log
    });
  } catch (err) {
    next(err);
  }
});

router.get('/recent', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST', 'TRAINER'), async (_req, res, next) => {
  try {
    const logs = await prisma.attendanceLog.findMany({
      include: {
        user: {
          select: { id: true, memberCode: true, fullName: true, role: true }
        }
      },
      orderBy: { checkInTime: 'desc' },
      take: 30
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
