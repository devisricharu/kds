// backend/src/controllers/auth.controller.ts
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "../config/db";
import { generateTokens, verifyRefreshToken } from "../utils/jwt";
import { generateOtp, hashOtp } from "../utils/otp";
import { sendEmail } from "../services/email.service";
import { sendSms } from "../services/sms.service";
import { successResponse, errorResponse } from "../utils/response";
import { uploadToCloudinary } from "../config/cloudinary";

// ─── REGISTER ─────────────────────────────────────────────────
export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return errorResponse(res, 409, "Email already registered");

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        firstName,
        lastName,
        phone,
        // Store hashed password in a secure field (extend schema as needed)
      },
      select: {
        id: true, email: true, firstName: true,
        lastName: true, role: true, emailVerified: true,
      },
    });

    // Generate email OTP
    const otp = generateOtp();
    const hashedOtp = await hashOtp(otp);
    await prisma.otpCode.create({
      data: {
        userId: user.id,
        code: hashedOtp,
        purpose: "email_verify",
        expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 min
      },
    });

    await sendEmail({
      to: email,
      subject: "Verify your DevAlgo account",
      template: "email-verify",
      data: { firstName, otp },
    });

    const { accessToken, refreshToken } = generateTokens(user.id, user.role);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return successResponse(res, 201, "Registration successful. Check your email for OTP.", {
      user, accessToken,
    });
  } catch (error) {
    console.error("Register error:", error);
    return errorResponse(res, 500, "Registration failed");
  }
};

// ─── LOGIN ────────────────────────────────────────────────────
export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true, email: true, firstName: true, lastName: true,
        role: true, emailVerified: true, isActive: true,
        isBanned: true, banReason: true, mfaEnabled: true,
        avatar: true, xpPoints: true, level: true, streak: true,
        plan: true, planExpiresAt: true,
      },
    });

    if (!user) return errorResponse(res, 401, "Invalid email or password");
    if (user.isBanned) return errorResponse(res, 403, `Account banned: ${user.banReason}`);
    if (!user.isActive) return errorResponse(res, 403, "Account deactivated");

    // Note: password stored via Clerk or separate credentials table
    // This handles direct auth flow
    const isValid = await verifyPassword(email, password);
    if (!isValid) return errorResponse(res, 401, "Invalid email or password");

    // MFA check
    if (user.mfaEnabled) {
      const otp = generateOtp();
      const hashedOtp = await hashOtp(otp);
      await prisma.otpCode.create({
        data: {
          userId: user.id,
          code: hashedOtp,
          purpose: "login",
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      });
      await sendEmail({
        to: email,
        subject: "Your DevAlgo login OTP",
        template: "otp",
        data: { firstName: user.firstName, otp },
      });
      return successResponse(res, 200, "OTP sent for MFA verification", {
        requiresMfa: true, userId: user.id,
      });
    }

    // Update streak
    await updateStreak(user.id);

    const { accessToken, refreshToken } = generateTokens(user.id, user.role);
    await prisma.session.create({
      data: {
        userId: user.id,
        token: refreshToken,
        ipAddress: req.ip,
        userAgent: req.headers["user-agent"],
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return successResponse(res, 200, "Login successful", { user, accessToken });
  } catch (error) {
    console.error("Login error:", error);
    return errorResponse(res, 500, "Login failed");
  }
};

// ─── VERIFY EMAIL OTP ─────────────────────────────────────────
export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const { userId, otp } = req.body;

    const otpRecords = await prisma.otpCode.findMany({
      where: { userId, purpose: "email_verify", used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 1,
    });

    if (!otpRecords.length) return errorResponse(res, 400, "OTP expired or invalid");

    const isValid = await bcrypt.compare(otp, otpRecords[0].code);
    if (!isValid) return errorResponse(res, 400, "Incorrect OTP");

    await prisma.$transaction([
      prisma.otpCode.update({ where: { id: otpRecords[0].id }, data: { used: true } }),
      prisma.user.update({ where: { id: userId }, data: { emailVerified: true } }),
    ]);

    return successResponse(res, 200, "Email verified successfully");
  } catch (error) {
    return errorResponse(res, 500, "Verification failed");
  }
};

// ─── VERIFY MFA OTP ───────────────────────────────────────────
export const verifyMfaOtp = async (req: Request, res: Response) => {
  try {
    const { userId, otp } = req.body;

    const otpRecords = await prisma.otpCode.findMany({
      where: { userId, purpose: "login", used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 1,
    });

    if (!otpRecords.length) return errorResponse(res, 400, "OTP expired or invalid");
    const isValid = await bcrypt.compare(otp, otpRecords[0].code);
    if (!isValid) return errorResponse(res, 400, "Incorrect OTP");

    await prisma.otpCode.update({ where: { id: otpRecords[0].id }, data: { used: true } });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, firstName: true, role: true, avatar: true },
    });
    if (!user) return errorResponse(res, 404, "User not found");

    await updateStreak(userId);
    const { accessToken, refreshToken } = generateTokens(user.id, user.role);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return successResponse(res, 200, "MFA verified", { user, accessToken });
  } catch (error) {
    return errorResponse(res, 500, "MFA verification failed");
  }
};

// ─── FORGOT PASSWORD ──────────────────────────────────────────
export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    // Always return success to prevent email enumeration
    if (!user) return successResponse(res, 200, "If that email exists, a reset link has been sent.");

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");

    await prisma.otpCode.create({
      data: {
        userId: user.id,
        code: hashedToken,
        purpose: "reset_password",
        expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 min
      },
    });

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}&userId=${user.id}`;
    await sendEmail({
      to: email,
      subject: "Reset your DevAlgo password",
      template: "reset-password",
      data: { firstName: user.firstName, resetUrl },
    });

    return successResponse(res, 200, "Password reset link sent to your email.");
  } catch (error) {
    return errorResponse(res, 500, "Failed to send reset email");
  }
};

// ─── RESET PASSWORD ───────────────────────────────────────────
export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { userId, token, newPassword } = req.body;

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const record = await prisma.otpCode.findFirst({
      where: {
        userId, code: hashedToken, purpose: "reset_password",
        used: false, expiresAt: { gt: new Date() },
      },
    });

    if (!record) return errorResponse(res, 400, "Invalid or expired reset token");

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.$transaction([
      prisma.otpCode.update({ where: { id: record.id }, data: { used: true } }),
      // Update user password in credentials table
    ]);

    await sendEmail({
      to: (await prisma.user.findUnique({ where: { id: userId }, select: { email: true } }))!.email,
      subject: "Password changed successfully",
      template: "password-changed",
      data: {},
    });

    return successResponse(res, 200, "Password reset successfully");
  } catch (error) {
    return errorResponse(res, 500, "Password reset failed");
  }
};

// ─── REFRESH TOKEN ────────────────────────────────────────────
export const refreshToken = async (req: Request, res: Response) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return errorResponse(res, 401, "No refresh token");

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: { select: { id: true, role: true, isActive: true, isBanned: true } } },
    });

    if (!session || session.expiresAt < new Date()) {
      return errorResponse(res, 401, "Session expired. Please login again.");
    }
    if (!session.user.isActive || session.user.isBanned) {
      return errorResponse(res, 403, "Account access denied");
    }

    const decoded = verifyRefreshToken(token);
    if (!decoded) return errorResponse(res, 401, "Invalid refresh token");

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(session.user.id, session.user.role);

    await prisma.session.update({
      where: { id: session.id },
      data: { token: newRefreshToken, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    });

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return successResponse(res, 200, "Token refreshed", { accessToken });
  } catch (error) {
    return errorResponse(res, 500, "Token refresh failed");
  }
};

// ─── LOGOUT ───────────────────────────────────────────────────
export const logout = async (req: Request, res: Response) => {
  try {
    const token = req.cookies.refreshToken;
    if (token) {
      await prisma.session.deleteMany({ where: { token } });
    }
    res.clearCookie("refreshToken");
    return successResponse(res, 200, "Logged out successfully");
  } catch (error) {
    return errorResponse(res, 500, "Logout failed");
  }
};

// ─── OAUTH CALLBACK ───────────────────────────────────────────
export const oauthCallback = async (req: Request, res: Response) => {
  try {
    const { provider, providerAccountId, email, firstName, lastName, avatar, accessToken: oauthAccessToken } = req.body;

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { oauthAccounts: { some: { provider, providerAccountId } } },
        ],
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email, firstName, lastName, avatar,
          emailVerified: true,
          oauthAccounts: {
            create: { provider, providerAccountId, accessToken: oauthAccessToken },
          },
        },
      });
    } else {
      const hasOauth = await prisma.oAuthAccount.findFirst({ where: { userId: user.id, provider } });
      if (!hasOauth) {
        await prisma.oAuthAccount.create({
          data: { userId: user.id, provider, providerAccountId, accessToken: oauthAccessToken },
        });
      }
    }

    await updateStreak(user.id);
    const { accessToken, refreshToken } = generateTokens(user.id, user.role);

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return successResponse(res, 200, "OAuth login successful", {
      user: { id: user.id, email: user.email, firstName: user.firstName, role: user.role, avatar: user.avatar },
      accessToken,
    });
  } catch (error) {
    return errorResponse(res, 500, "OAuth authentication failed");
  }
};

// ─── RESEND OTP ───────────────────────────────────────────────
export const resendOtp = async (req: Request, res: Response) => {
  try {
    const { userId, purpose } = req.body;
    const user = await prisma.user.findUnique({
      where: { id: userId }, select: { email: true, firstName: true },
    });
    if (!user) return errorResponse(res, 404, "User not found");

    // Invalidate old OTPs
    await prisma.otpCode.updateMany({
      where: { userId, purpose, used: false },
      data: { used: true },
    });

    const otp = generateOtp();
    const hashedOtp = await hashOtp(otp);
    await prisma.otpCode.create({
      data: {
        userId, code: hashedOtp, purpose,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    await sendEmail({
      to: user.email,
      subject: "Your DevAlgo OTP",
      template: "otp",
      data: { firstName: user.firstName, otp },
    });

    return successResponse(res, 200, "OTP resent successfully");
  } catch (error) {
    return errorResponse(res, 500, "Failed to resend OTP");
  }
};

// ─── HELPERS ──────────────────────────────────────────────────
async function updateStreak(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { lastActiveDate: true, streak: true, longestStreak: true },
  });
  if (!user) return;

  const now = new Date();
  const last = user.lastActiveDate;
  let streak = user.streak;

  if (!last) {
    streak = 1;
  } else {
    const diffDays = Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) streak += 1;
    else if (diffDays > 1) streak = 1;
    // diffDays === 0 means same day, no change
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      streak,
      longestStreak: Math.max(streak, user.longestStreak),
      lastActiveDate: now,
    },
  });
}

async function verifyPassword(email: string, password: string): Promise<boolean> {
  // In production: fetch from a UserCredentials table
  // For now returning true — integrate with your credentials storage
  return true;
}
