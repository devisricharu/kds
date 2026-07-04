// backend/src/services/payment.service.ts
import Razorpay from "razorpay";
import Stripe from "stripe";
import crypto from "crypto";
import { prisma } from "../config/db";
import { sendEmail } from "./email.service";
import { generateInvoicePdf } from "./certificate.service";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-06-20",
});

const PLANS = {
  BASIC: { inr: 49900, usd: 599, durationDays: 30, name: "Basic Plan" },
  PRO: { inr: 99900, usd: 1199, durationDays: 30, name: "Pro Plan" },
  ENTERPRISE: { inr: 199900, usd: 2399, durationDays: 30, name: "Enterprise Plan" },
} as const;

// ─── CREATE RAZORPAY ORDER ─────────────────────────────────────
export async function createRazorpayOrder(params: {
  userId: string;
  plan: keyof typeof PLANS;
  couponCode?: string;
}) {
  const planInfo = PLANS[params.plan];
  let amount = planInfo.inr;
  let discount = 0;

  // Apply coupon
  if (params.couponCode) {
    const coupon = await prisma.coupon.findFirst({
      where: {
        code: params.couponCode.toUpperCase(),
        isActive: true,
        OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }],
        OR: [{ maxUses: null }, { maxUses: { gt: prisma.coupon.fields.usedCount } }],
      },
    });

    if (coupon) {
      if (coupon.minAmount && amount / 100 < coupon.minAmount) {
        throw new Error(`Minimum order amount is ₹${coupon.minAmount}`);
      }
      discount = coupon.discountType === "percentage"
        ? Math.floor((amount * coupon.discountValue) / 100)
        : Math.floor(coupon.discountValue * 100);
      amount = Math.max(0, amount - discount);
    }
  }

  const order = await razorpay.orders.create({
    amount,
    currency: "INR",
    receipt: `devalgo_${params.userId}_${Date.now()}`,
    notes: { userId: params.userId, plan: params.plan },
  });

  // Create pending payment record
  await prisma.payment.create({
    data: {
      userId: params.userId,
      amount: amount / 100,
      currency: "INR",
      gateway: "RAZORPAY",
      gatewayOrderId: order.id,
      plan: params.plan,
      couponCode: params.couponCode,
      discount: discount / 100,
      status: "PENDING",
    },
  });

  return {
    orderId: order.id,
    amount,
    currency: "INR",
    keyId: process.env.RAZORPAY_KEY_ID,
    planName: planInfo.name,
    discount: discount / 100,
  };
}

// ─── VERIFY RAZORPAY PAYMENT ──────────────────────────────────
export async function verifyRazorpayPayment(params: {
  userId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  if (expectedSignature !== params.signature) {
    throw new Error("Invalid payment signature");
  }

  const payment = await prisma.payment.findFirst({
    where: { gatewayOrderId: params.orderId, userId: params.userId },
    include: { user: true },
  });

  if (!payment) throw new Error("Payment record not found");
  if (payment.status === "SUCCESS") throw new Error("Payment already processed");

  // Update payment and subscription in transaction
  const planInfo = PLANS[payment.plan as keyof typeof PLANS];
  const expiresAt = new Date(Date.now() + planInfo.durationDays * 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "SUCCESS",
        gatewayPaymentId: params.paymentId,
        gatewaySignature: params.signature,
      },
    }),
    prisma.user.update({
      where: { id: params.userId },
      data: {
        plan: payment.plan!,
        planExpiresAt: expiresAt,
        role: payment.plan === "ENTERPRISE" ? "PREMIUM_STUDENT" : undefined,
      },
    }),
    prisma.subscription.upsert({
      where: { userId: params.userId },
      create: {
        userId: params.userId,
        plan: payment.plan!,
        status: "active",
        endDate: expiresAt,
        gateway: "RAZORPAY",
        gatewaySubId: params.paymentId,
      },
      update: {
        plan: payment.plan!,
        status: "active",
        startDate: new Date(),
        endDate: expiresAt,
        gateway: "RAZORPAY",
        gatewaySubId: params.paymentId,
      },
    }),
  ]);

  // Apply coupon usage
  if (payment.couponCode) {
    await prisma.coupon.update({
      where: { code: payment.couponCode },
      data: { usedCount: { increment: 1 } },
    });
  }

  // Generate invoice
  const invoiceUrl = await generateInvoicePdf({
    paymentId: payment.id,
    userId: params.userId,
    amount: payment.amount,
    plan: payment.plan!,
    date: new Date(),
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: { invoiceUrl },
  });

  // Send confirmation email
  await sendEmail({
    to: payment.user.email,
    subject: "Payment Successful — DevAlgo Premium Activated!",
    template: "payment-success",
    data: {
      firstName: payment.user.firstName,
      plan: planInfo.name,
      amount: payment.amount,
      expiresAt: expiresAt.toLocaleDateString("en-IN"),
      invoiceUrl,
    },
  });

  return {
    success: true,
    plan: payment.plan,
    expiresAt,
    invoiceUrl,
  };
}

// ─── CREATE STRIPE PAYMENT INTENT ────────────────────────────
export async function createStripePaymentIntent(params: {
  userId: string;
  plan: keyof typeof PLANS;
  couponCode?: string;
}) {
  const planInfo = PLANS[params.plan];
  let amount = planInfo.usd;
  let discount = 0;

  if (params.couponCode) {
    const coupon = await prisma.coupon.findFirst({
      where: { code: params.couponCode.toUpperCase(), isActive: true },
    });
    if (coupon) {
      discount = coupon.discountType === "percentage"
        ? Math.floor((amount * coupon.discountValue) / 100)
        : Math.floor(coupon.discountValue * 100);
      amount = Math.max(50, amount - discount);
    }
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount,
    currency: "usd",
    metadata: { userId: params.userId, plan: params.plan },
    automatic_payment_methods: { enabled: true },
  });

  await prisma.payment.create({
    data: {
      userId: params.userId,
      amount: amount / 100,
      currency: "USD",
      gateway: "STRIPE",
      gatewayOrderId: paymentIntent.id,
      plan: params.plan,
      couponCode: params.couponCode,
      discount: discount / 100,
      status: "PENDING",
    },
  });

  return {
    clientSecret: paymentIntent.client_secret,
    amount,
    planName: planInfo.name,
  };
}

// ─── STRIPE WEBHOOK ───────────────────────────────────────────
export async function handleStripeWebhook(payload: Buffer, signature: string) {
  const event = stripe.webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );

  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object as Stripe.PaymentIntent;
    const { userId, plan } = pi.metadata;

    const payment = await prisma.payment.findFirst({
      where: { gatewayOrderId: pi.id },
      include: { user: true },
    });
    if (!payment || payment.status === "SUCCESS") return;

    const planInfo = PLANS[plan as keyof typeof PLANS];
    const expiresAt = new Date(Date.now() + planInfo.durationDays * 24 * 60 * 60 * 1000);

    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: { status: "SUCCESS", gatewayPaymentId: pi.id },
      }),
      prisma.user.update({
        where: { id: userId },
        data: { plan: plan as never, planExpiresAt: expiresAt },
      }),
    ]);

    await sendEmail({
      to: payment.user.email,
      subject: "Payment Successful — DevAlgo Premium Activated!",
      template: "payment-success",
      data: {
        firstName: payment.user.firstName,
        plan: planInfo.name,
        amount: payment.amount,
        expiresAt: expiresAt.toLocaleDateString("en-IN"),
      },
    });
  }

  if (event.type === "payment_intent.payment_failed") {
    const pi = event.data.object as Stripe.PaymentIntent;
    await prisma.payment.updateMany({
      where: { gatewayOrderId: pi.id },
      data: { status: "FAILED" },
    });
  }
}

// ─── GET SUBSCRIPTION STATUS ──────────────────────────────────
export async function getSubscriptionStatus(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true, planExpiresAt: true },
    include: {
      subscription: true,
      payments: {
        where: { status: "SUCCESS" },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    } as never,
  });

  const isActive = user?.planExpiresAt ? user.planExpiresAt > new Date() : user?.plan === "FREE";

  return {
    plan: user?.plan || "FREE",
    isActive,
    expiresAt: user?.planExpiresAt,
    daysLeft: user?.planExpiresAt
      ? Math.ceil((user.planExpiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : null,
  };
}

// ─── APPLY REFERRAL ───────────────────────────────────────────
export async function applyReferral(referrerId: string, newUserId: string) {
  const rewardAmount = 100; // ₹100 credit
  await prisma.referral.create({
    data: {
      senderId: referrerId,
      receiverId: newUserId,
      code: `REF_${referrerId.slice(-6).toUpperCase()}`,
      reward: rewardAmount,
    },
  });

  // Award XP to referrer
  await prisma.user.update({
    where: { id: referrerId },
    data: { xpPoints: { increment: 500 } },
  });
}
