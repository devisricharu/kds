// backend/src/utils/jwt.ts
import jwt from "jsonwebtoken";

export function generateTokens(userId: string, role: string) {
  const accessToken = jwt.sign(
    { userId, role },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || "15m" }
  );
  const refreshToken = jwt.sign(
    { userId, role },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || "7d" }
  );
  return { accessToken, refreshToken };
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; role: string };
}

export function verifyRefreshToken(token: string) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; role: string };
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/utils/otp.ts
import bcrypt from "bcryptjs";
import crypto from "crypto";

export function generateOtp(length = 6): string {
  return Array.from({ length }, () => Math.floor(Math.random() * 10)).join("");
}

export async function hashOtp(otp: string): Promise<string> {
  return bcrypt.hash(otp, 10);
}

export async function verifyOtp(otp: string, hash: string): Promise<boolean> {
  return bcrypt.compare(otp, hash);
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/utils/response.ts
import { Response } from "express";

export function successResponse(
  res: Response,
  statusCode: number,
  message: string,
  data?: unknown,
  pagination?: unknown
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data: data ?? null,
    ...(pagination && { pagination }),
  });
}

export function errorResponse(res: Response, statusCode: number, message: string, errors?: unknown) {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/utils/encryption.ts
import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY = Buffer.from(process.env.ENCRYPTION_KEY || "0".repeat(64), "hex");

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decrypt(encryptedText: string): string {
  const [ivHex, tagHex, dataHex] = encryptedText.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const data = Buffer.from(dataHex, "hex");
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/config/db.ts
import { PrismaClient } from "@prisma/client";

declare global {
  var __prisma: PrismaClient | undefined;
}

export const prisma = global.__prisma || new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
});

if (process.env.NODE_ENV !== "production") global.__prisma = prisma;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/config/cloudinary.ts
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export async function uploadToCloudinary(
  buffer: Buffer,
  options: Record<string, unknown> = {}
): Promise<{ secure_url: string; public_id: string }> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "auto", ...options },
      (error, result) => {
        if (error) reject(error);
        else resolve(result as { secure_url: string; public_id: string });
      }
    );
    stream.end(buffer);
  });
}

export async function deleteFromCloudinary(publicId: string) {
  return cloudinary.uploader.destroy(publicId);
}

export { cloudinary };

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/config/redis.ts
import { Redis } from "ioredis";

export const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
  retryStrategy: (times) => Math.min(times * 100, 3000),
});

redis.on("connect", () => console.log("✅ Redis connected"));
redis.on("error", (err) => console.error("Redis error:", err));

export async function cacheGet<T>(key: string): Promise<T | null> {
  const val = await redis.get(key);
  return val ? JSON.parse(val) : null;
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 300) {
  await redis.setex(key, ttlSeconds, JSON.stringify(value));
}

export async function cacheDel(key: string) {
  await redis.del(key);
}

export async function cacheGetOrSet<T>(key: string, fn: () => Promise<T>, ttl = 300): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return cached;
  const result = await fn();
  await cacheSet(key, result, ttl);
  return result;
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/services/email.service.ts
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: process.env.SMTP_SECURE === "true",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const TEMPLATES: Record<string, (data: Record<string, unknown>) => string> = {
  "email-verify": (d) => `
    <div style="font-family:sans-serif;max-width:500px;margin:auto">
      <h2 style="color:#4f46e5">Verify your DevAlgo account</h2>
      <p>Hi ${d.firstName},</p>
      <p>Your verification OTP is:</p>
      <div style="font-size:36px;font-weight:bold;color:#4f46e5;letter-spacing:8px;text-align:center;padding:20px;background:#f0f0ff;border-radius:8px">${d.otp}</div>
      <p style="color:#666">This OTP expires in 10 minutes.</p>
    </div>`,
  "otp": (d) => `
    <div style="font-family:sans-serif;max-width:500px;margin:auto">
      <h2 style="color:#4f46e5">Your DevAlgo OTP</h2>
      <p>Hi ${d.firstName},</p>
      <div style="font-size:36px;font-weight:bold;color:#4f46e5;letter-spacing:8px;text-align:center;padding:20px;background:#f0f0ff;border-radius:8px">${d.otp}</div>
      <p style="color:#666">This OTP expires in 5 minutes. Don't share it with anyone.</p>
    </div>`,
  "reset-password": (d) => `
    <div style="font-family:sans-serif;max-width:500px;margin:auto">
      <h2 style="color:#4f46e5">Reset your password</h2>
      <p>Hi ${d.firstName},</p>
      <p>Click the button below to reset your DevAlgo password:</p>
      <a href="${d.resetUrl}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold">Reset Password</a>
      <p style="color:#666">This link expires in 30 minutes. If you didn't request this, ignore this email.</p>
    </div>`,
  "payment-success": (d) => `
    <div style="font-family:sans-serif;max-width:500px;margin:auto">
      <h2 style="color:#22c55e">Payment Successful! 🎉</h2>
      <p>Hi ${d.firstName}, your <strong>${d.plan}</strong> subscription is now active.</p>
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:8px;border-bottom:1px solid #eee">Amount Paid</td><td style="padding:8px;border-bottom:1px solid #eee">₹${d.amount}</td></tr>
        <tr><td style="padding:8px;border-bottom:1px solid #eee">Valid Until</td><td style="padding:8px;border-bottom:1px solid #eee">${d.expiresAt}</td></tr>
      </table>
      ${d.invoiceUrl ? `<p><a href="${d.invoiceUrl}">Download Invoice</a></p>` : ""}
    </div>`,
  "password-changed": () => `
    <div style="font-family:sans-serif;max-width:500px;margin:auto">
      <h2 style="color:#4f46e5">Password Changed</h2>
      <p>Your DevAlgo password was changed successfully. If you didn't do this, contact support immediately.</p>
    </div>`,
};

export async function sendEmail(params: {
  to: string; subject: string; template: string; data: Record<string, unknown>;
}) {
  const html = TEMPLATES[params.template]?.(params.data) || `<p>${JSON.stringify(params.data)}</p>`;
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || "DevAlgo <noreply@devalgo.com>",
    to: params.to,
    subject: params.subject,
    html,
  });
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/services/sms.service.ts
import twilio from "twilio";

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

export async function sendSms(to: string, message: string) {
  if (!process.env.TWILIO_ACCOUNT_SID) {
    console.log(`[SMS Mock] To: ${to} | Message: ${message}`);
    return;
  }
  await client.messages.create({
    body: message,
    from: process.env.TWILIO_PHONE_NUMBER,
    to,
  });
}

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/services/leaderboard.service.ts
import { prisma } from "../config/db";
import { cacheSet } from "../config/redis";

export async function updateLeaderboard(userId: string, xpEarned: number) {
  const leaderboards = await prisma.leaderboard.findMany({ where: { isActive: true } });

  for (const lb of leaderboards) {
    await prisma.leaderboardEntry.upsert({
      where: { leaderboardId_userId: { leaderboardId: lb.id, userId } },
      create: {
        leaderboardId: lb.id,
        userId,
        score: xpEarned,
        xpPoints: xpEarned,
      },
      update: {
        score: { increment: xpEarned },
        xpPoints: { increment: xpEarned },
      },
    });
  }

  // Invalidate cached leaderboards
  await cacheSet("leaderboard:global", null, 1);
}

export async function recalculateRanks(leaderboardType: string) {
  const lb = await prisma.leaderboard.findFirst({ where: { type: leaderboardType } });
  if (!lb) return;

  const entries = await prisma.leaderboardEntry.findMany({
    where: { leaderboardId: lb.id },
    orderBy: { score: "desc" },
  });

  await Promise.all(
    entries.map((e, i) =>
      prisma.leaderboardEntry.update({ where: { id: e.id }, data: { rank: i + 1 } })
    )
  );
}
