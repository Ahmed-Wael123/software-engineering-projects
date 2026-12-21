import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  EGYPT_PAYMENT_METHODS,
  initiateEgyptianPayment,
  finalizePaidTransaction,
  verifyPaymobHmac
} from '../services/egyptPaymentService.js';

const router = express.Router();

const initiateSchema = z.object({
  planId: z.string().min(1, 'يرجى اختيار الباقة'),
  paymentMethod: z.enum([
    'CARD_VISA_MC',
    'CARD_MEEZA',
    'VODAFONE_CASH',
    'ETISALAT_CASH',
    'ORANGE_CASH',
    'WE_PAY',
    'INSTAPAY',
    'FAWRY_CASH',
    'CASH_DESK',
    'POS_DESK'
  ]),
  walletPhone: z.string().optional().nullable(),
  instapayHandle: z.string().optional().nullable(),
  gatewayReference: z.string().optional().nullable(),
  receiptProofUrl: z.string().optional().nullable(),
  targetUserId: z.string().optional().nullable() // Allowed for Admin/Receptionist recording desk payment
});

router.get('/methods', (_req, res) => {
  res.json({
    currency: 'EGP',
    methods: Object.values(EGYPT_PAYMENT_METHODS),
    instapayInfo: {
      ipaHandle: process.env.INSTAPAY_HANDLE || 'gmspro.club@instapay',
      receiverName: process.env.INSTAPAY_RECEIVER_NAME || 'GMS Pro Fitness Egypt LLC'
    }
  });
});

router.post('/initiate', authenticateToken, validateBody(initiateSchema), async (req, res, next) => {
  try {
    const data = req.validatedBody;
    const isStaff = ['ADMIN', 'RECEPTIONIST'].includes(req.user.role);

    if ((data.paymentMethod === 'CASH_DESK' || data.paymentMethod === 'POS_DESK') && !isStaff) {
      return res.status(403).json({
        error: 'الدفع النقدي أو عبر ماكينة POS يسجل من خلال موظف الاستقبال أو الإدارة بالفرع.'
      });
    }

    const beneficiaryUserId = isStaff && data.targetUserId ? data.targetUserId : req.user.id;

    const result = await initiateEgyptianPayment({
      userId: beneficiaryUserId,
      planId: data.planId,
      paymentMethod: data.paymentMethod,
      walletPhone: data.walletPhone,
      instapayHandle: data.instapayHandle,
      gatewayReference: data.gatewayReference,
      receiptProofUrl: data.receiptProofUrl,
      processedBy: isStaff ? req.user.fullName : null
    });

    res.status(201).json({
      message:
        result.transaction.status === 'PAID'
          ? 'تم الدفع وتفعيل الاشتراك بنجاح!'
          : result.transaction.status === 'PENDING_VERIFICATION'
          ? 'تم إرسال بيانات تحويل InstaPay بنجاح! سيتم تفعيل اشتراكك فور مراجعة الإدارة.'
          : 'تم إنشاء طلب الدفع بنجاح.',
      ...result
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Sandbox instant completion endpoint for Paymob Cards / Meeza / Wallets / Fawry testing
router.post('/:transactionId/confirm-sandbox', authenticateToken, async (req, res, next) => {
  try {
    if ((process.env.PAYMENT_MODE || 'SANDBOX') !== 'SANDBOX') {
      return res.status(403).json({ error: 'Sandbox confirmation disabled in LIVE mode.' });
    }

    const tx = await prisma.paymentTransaction.findUnique({
      where: { id: req.params.transactionId }
    });
    if (!tx) {
      return res.status(404).json({ error: 'المعاملة غير موجودة.' });
    }
    if (req.user.role === 'MEMBER' && tx.userId !== req.user.id) {
      return res.status(403).json({ error: 'غير مصرح.' });
    }

    const updated = await finalizePaidTransaction(tx.id, 'Paymob / Fawry Gateway (Verified)');
    res.json({
      message: 'تم تأكيد عملية الدفع وتفعيل اشتراكك فوراً!',
      transaction: updated
    });
  } catch (err) {
    next(err);
  }
});

// Admin/Receptionist approval or rejection for InstaPay & pending receipts
router.post('/:transactionId/review', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req, res, next) => {
  try {
    const { action } = req.body; // APPROVE | REJECT
    const tx = await prisma.paymentTransaction.findUnique({
      where: { id: req.params.transactionId }
    });
    if (!tx) {
      return res.status(404).json({ error: 'المعاملة غير موجودة.' });
    }

    if (action === 'APPROVE') {
      const updated = await finalizePaidTransaction(tx.id, req.user.fullName);
      return res.json({
        message: 'تم اعتماد الدفع وتفعيل اشتراك العضو بنجاح!',
        transaction: updated
      });
    }

    if (action === 'REJECT') {
      const updated = await prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: {
          status: 'FAILED',
          processedBy: req.user.fullName
        }
      });
      return res.json({
        message: 'تم رفض المعاملة.',
        transaction: updated
      });
    }

    res.status(400).json({ error: 'Invalid review action' });
  } catch (err) {
    next(err);
  }
});

// Paymob Production / Staging Webhook Endpoint
router.post('/webhooks/paymob', async (req, res, next) => {
  try {
    const hmac = req.query.hmac || req.headers['x-paymob-hmac'];
    const obj = req.body?.obj || req.body;

    if (!verifyPaymobHmac(obj, hmac)) {
      return res.status(401).json({ error: 'Invalid Paymob HMAC signature' });
    }

    const merchantOrderId = obj?.order?.merchant_order_id || obj?.merchant_order_id;
    const isSuccess = obj?.success === true || obj?.success === 'true';

    if (merchantOrderId && isSuccess) {
      const tx = await prisma.paymentTransaction.findFirst({
        where: {
          OR: [{ gatewayOrderId: String(merchantOrderId) }, { receiptNumber: String(merchantOrderId) }]
        }
      });
      if (tx) {
        await finalizePaidTransaction(tx.id, 'Paymob Webhook');
      }
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
});

// Fawry Production / Staging Webhook Endpoint
router.post('/webhooks/fawry', async (req, res, next) => {
  try {
    const { fawryRefNumber, orderStatus } = req.body || {};
    if (fawryRefNumber && String(orderStatus).toUpperCase() === 'PAID') {
      const tx = await prisma.paymentTransaction.findFirst({
        where: { gatewayReference: String(fawryRefNumber) }
      });
      if (tx) {
        await finalizePaidTransaction(tx.id, 'Fawry Callback');
      }
    }
    res.json({ status: 'OK' });
  } catch (err) {
    next(err);
  }
});

// Retrieve Digital Receipt
router.get('/receipt/:receiptNumber', authenticateToken, async (req, res, next) => {
  try {
    const tx = await prisma.paymentTransaction.findUnique({
      where: { receiptNumber: req.params.receiptNumber },
      include: {
        user: { select: { id: true, memberCode: true, fullName: true, email: true, phone: true } },
        plan: true,
        subscription: true
      }
    });

    if (!tx) {
      return res.status(404).json({ error: 'الإيصال غير موجود.' });
    }

    const isStaff = ['ADMIN', 'RECEPTIONIST'].includes(req.user.role);
    if (!isStaff && tx.userId !== req.user.id) {
      return res.status(403).json({ error: 'غير مصرح بعرض هذا الإيصال.' });
    }

    res.json({
      receipt: {
        ...tx,
        methodDetails: EGYPT_PAYMENT_METHODS[tx.paymentMethod] || { labelAr: tx.paymentMethod, labelEn: tx.paymentMethod },
        clubInfo: {
          legalName: 'GMS Pro Fitness & Wellness Egypt LLC',
          taxRegNumber: '719-482-910',
          branch: 'New Cairo Flagship — North 90th St',
          hotline: '19842'
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
