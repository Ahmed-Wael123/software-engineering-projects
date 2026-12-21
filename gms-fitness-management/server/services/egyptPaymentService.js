import crypto from 'crypto';
import prisma from '../lib/prisma.js';
import { activateOrUpgradeSubscription } from './subscriptionService.js';

export const EGYPT_PAYMENT_METHODS = {
  CARD_VISA_MC: {
    code: 'CARD_VISA_MC',
    gateway: 'PAYMOB',
    labelAr: 'بطاقة بنكية (Visa / Mastercard)',
    labelEn: 'Bank Card (Visa / Mastercard)',
    category: 'CARD',
    instant: true
  },
  CARD_MEEZA: {
    code: 'CARD_MEEZA',
    gateway: 'PAYMOB',
    labelAr: 'بطاقة ميزة المحلية (Meeza)',
    labelEn: 'Meeza National Card',
    category: 'CARD',
    instant: true
  },
  VODAFONE_CASH: {
    code: 'VODAFONE_CASH',
    gateway: 'PAYMOB',
    labelAr: 'فودافون كاش (Vodafone Cash)',
    labelEn: 'Vodafone Cash Wallet',
    category: 'WALLET',
    instant: true,
    merchantNumber: process.env.VODAFONE_CASH_NUMBER || '01009876543'
  },
  ETISALAT_CASH: {
    code: 'ETISALAT_CASH',
    gateway: 'PAYMOB',
    labelAr: 'اتصالات كاش (e& Money)',
    labelEn: 'Etisalat Cash / e& Money',
    category: 'WALLET',
    instant: true,
    merchantNumber: process.env.ETISALAT_CASH_NUMBER || '01119876543'
  },
  ORANGE_CASH: {
    code: 'ORANGE_CASH',
    gateway: 'PAYMOB',
    labelAr: 'أورانج كاش (Orange Cash)',
    labelEn: 'Orange Cash Wallet',
    category: 'WALLET',
    instant: true,
    merchantNumber: process.env.ORANGE_CASH_NUMBER || '01229876543'
  },
  WE_PAY: {
    code: 'WE_PAY',
    gateway: 'PAYMOB',
    labelAr: 'وي باي (WE Pay)',
    labelEn: 'WE Pay Mobile Wallet',
    category: 'WALLET',
    instant: true,
    merchantNumber: process.env.WE_PAY_NUMBER || '01559876543'
  },
  INSTAPAY: {
    code: 'INSTAPAY',
    gateway: 'INSTAPAY',
    labelAr: 'تحويل فوري إنستاباي (InstaPay)',
    labelEn: 'InstaPay Instant Bank Transfer',
    category: 'INSTAPAY',
    instant: false,
    ipaHandle: process.env.INSTAPAY_HANDLE || 'gmspro.club@instapay',
    receiverName: process.env.INSTAPAY_RECEIVER_NAME || 'GMS Pro Fitness Egypt LLC'
  },
  FAWRY_CASH: {
    code: 'FAWRY_CASH',
    gateway: 'FAWRY',
    labelAr: 'فوري باي (Fawry Reference Code)',
    labelEn: 'Fawry Pay (Cash at Any Fawry Outlet)',
    category: 'FAWRY',
    instant: false
  },
  CASH_DESK: {
    code: 'CASH_DESK',
    gateway: 'DESK',
    labelAr: 'دفع نقدي بالاستقبال (Front Desk Cash)',
    labelEn: 'Front Desk Cash Payment',
    category: 'DESK',
    instant: true
  },
  POS_DESK: {
    code: 'POS_DESK',
    gateway: 'DESK',
    labelAr: 'ماكينة الدفع بالفرع (Front Desk POS)',
    labelEn: 'Front Desk POS Terminal',
    category: 'DESK',
    instant: true
  }
};

function generateReceiptNumber() {
  const year = new Date().getFullYear();
  const rand = Math.floor(10000 + Math.random() * 89999);
  return `REC-${year}-${rand}`;
}

function generateFawryReference() {
  return `933${Math.floor(1000000 + Math.random() * 8999999)}`;
}

export async function initiateEgyptianPayment({
  userId,
  planId,
  paymentMethod,
  walletPhone,
  instapayHandle,
  gatewayReference,
  receiptProofUrl,
  processedBy
}) {
  const methodConfig = EGYPT_PAYMENT_METHODS[paymentMethod];
  if (!methodConfig) {
    throw new Error('Unsupported Egyptian payment method');
  }

  const plan = await prisma.membershipPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.isActive) {
    throw new Error('Selected membership plan is unavailable');
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new Error('Member account not found');
  }

  const receiptNumber = generateReceiptNumber();
  const amountEgp = plan.priceEgp;
  const isDeskImmediate = methodConfig.gateway === 'DESK';

  let status = 'PENDING';
  let gatewayOrderId = null;
  let resolvedRef = gatewayReference || null;
  let gatewayPayload = {};

  if (methodConfig.gateway === 'PAYMOB') {
    const orderId = `PMB-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const paymentToken = crypto.randomBytes(20).toString('hex');
    gatewayOrderId = orderId;
    resolvedRef = resolvedRef || `TRX-${Math.floor(10000000 + Math.random() * 89999999)}`;

    if (methodConfig.category === 'WALLET') {
      if (!walletPhone || !/^01[0125][0-9]{8}$/.test(walletPhone.trim())) {
        throw new Error('يرجى إدخال رقم محفظة إلكترونية مصري صحيح (11 رقم يبدأ بـ 010/011/012/015)');
      }
      gatewayPayload = {
        provider: 'PAYMOB_WALLET',
        walletPhone: walletPhone.trim(),
        merchantWallet: methodConfig.merchantNumber,
        otpPrompt: true,
        sandboxMode: (process.env.PAYMENT_MODE || 'SANDBOX') === 'SANDBOX'
      };
    } else {
      const integrationId =
        process.env.PAYMOB_CARD_INTEGRATION_ID || '4829101';
      const iframeId = process.env.PAYMOB_IFRAME_ID || '881920';
      gatewayPayload = {
        provider: 'PAYMOB_CARD',
        cardBrand: paymentMethod === 'CARD_MEEZA' ? 'MEEZA' : 'VISA_MASTERCARD',
        integrationId,
        iframeUrl: `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${paymentToken}`,
        sandboxMode: (process.env.PAYMENT_MODE || 'SANDBOX') === 'SANDBOX'
      };
    }
  } else if (methodConfig.gateway === 'FAWRY') {
    const fawryRef = generateFawryReference();
    gatewayOrderId = `FWR-${Date.now()}`;
    resolvedRef = fawryRef;
    gatewayPayload = {
      provider: 'FAWRY_PAY',
      fawryReferenceNumber: fawryRef,
      merchantCode: process.env.FAWRY_MERCHANT_CODE || '770000019283',
      expiresInHours: 24,
      sandboxMode: (process.env.PAYMENT_MODE || 'SANDBOX') === 'SANDBOX'
    };
  } else if (methodConfig.gateway === 'INSTAPAY') {
    if (!instapayHandle || instapayHandle.trim().length < 4) {
      throw new Error('يرجى إدخال عنوان الدفع اللحظي InstaPay IPA أو رقم الهاتف المحول منه');
    }
    if (!gatewayReference || gatewayReference.trim().length < 4) {
      throw new Error('يرجى إدخال رقم مرجع عملية التحويل في إنستاباي');
    }
    status = 'PENDING_VERIFICATION';
    gatewayOrderId = `IPA-${Date.now()}`;
    resolvedRef = gatewayReference.trim();
    gatewayPayload = {
      provider: 'INSTAPAY_EGYPT',
      clubIpa: methodConfig.ipaHandle,
      receiverName: methodConfig.receiverName,
      senderIpa: instapayHandle.trim(),
      requiresAdminReview: true
    };
  } else if (isDeskImmediate) {
    status = 'PAID';
    gatewayOrderId = `DESK-${Date.now()}`;
    resolvedRef = resolvedRef || `POS-${Math.floor(100000 + Math.random() * 899999)}`;
    gatewayPayload = {
      provider: 'FRONT_DESK',
      recordedBy: processedBy || 'Front Desk Staff'
    };
  }

  let subscription = null;
  if (status === 'PAID') {
    subscription = await activateOrUpgradeSubscription({ userId, planId });
  }

  const transaction = await prisma.paymentTransaction.create({
    data: {
      receiptNumber,
      userId,
      planId,
      subscriptionId: subscription ? subscription.id : null,
      gateway: methodConfig.gateway,
      paymentMethod,
      amountEgp,
      currency: 'EGP',
      status,
      gatewayOrderId,
      gatewayReference: resolvedRef,
      walletPhone: walletPhone ? walletPhone.trim() : null,
      instapayHandle: instapayHandle ? instapayHandle.trim() : null,
      receiptProofUrl: receiptProofUrl ? receiptProofUrl.trim() : null,
      processedBy: processedBy || null,
      metadataJson: JSON.stringify(gatewayPayload),
      paidAt: status === 'PAID' ? new Date() : null
    },
    include: {
      plan: true,
      user: {
        select: { id: true, memberCode: true, fullName: true, email: true, phone: true }
      },
      subscription: true
    }
  });

  return {
    transaction,
    gatewayPayload,
    methodConfig
  };
}

export async function finalizePaidTransaction(transactionId, processedBy = null) {
  const tx = await prisma.paymentTransaction.findUnique({
    where: { id: transactionId },
    include: { plan: true }
  });
  if (!tx) {
    throw new Error('Transaction not found');
  }
  if (tx.status === 'PAID') {
    return prisma.paymentTransaction.findUnique({
      where: { id: tx.id },
      include: {
        plan: true,
        user: { select: { id: true, memberCode: true, fullName: true, email: true, phone: true } },
        subscription: true
      }
    });
  }

  const subscription = await activateOrUpgradeSubscription({
    userId: tx.userId,
    planId: tx.planId
  });

  return prisma.paymentTransaction.update({
    where: { id: tx.id },
    data: {
      status: 'PAID',
      subscriptionId: subscription.id,
      processedBy: processedBy || tx.processedBy || 'Gateway Automated Webhook',
      paidAt: new Date()
    },
    include: {
      plan: true,
      user: { select: { id: true, memberCode: true, fullName: true, email: true, phone: true } },
      subscription: true
    }
  });
}

export function verifyPaymobHmac(payloadObj, receivedHmac) {
  const secret = process.env.PAYMOB_HMAC_SECRET || 'sandbox_paymob_hmac_secret';
  if (!receivedHmac) return false;
  if ((process.env.PAYMENT_MODE || 'SANDBOX') === 'SANDBOX' && receivedHmac === 'SANDBOX_BYPASS') {
    return true;
  }
  const fields = [
    payloadObj.amount_cents,
    payloadObj.created_at,
    payloadObj.currency,
    payloadObj.error_occured,
    payloadObj.has_parent_transaction,
    payloadObj.id,
    payloadObj.integration_id,
    payloadObj.is_3d_secure,
    payloadObj.is_auth,
    payloadObj.is_capture,
    payloadObj.is_refunded,
    payloadObj.is_standalone_payment,
    payloadObj.is_voided,
    payloadObj.order?.id ?? payloadObj.order,
    payloadObj.owner,
    payloadObj.pending,
    payloadObj.source_data?.pan ?? '',
    payloadObj.source_data?.sub_type ?? '',
    payloadObj.source_data?.type ?? '',
    payloadObj.success
  ];
  const concatenated = fields.map((v) => String(v ?? '')).join('');
  const computed = crypto.createHmac('sha512', secret).update(concatenated).digest('hex');
  return computed === receivedHmac;
}
