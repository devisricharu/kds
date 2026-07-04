// backend/src/routes/auth.routes.ts
import { Router } from "express";
import {
  register, login, logout, refreshToken,
  verifyEmail, verifyMfaOtp, forgotPassword,
  resetPassword, resendOtp, oauthCallback,
} from "../controllers/auth.controller";
import { validate } from "../middleware/validate.middleware";
import { z } from "zod";

const router = Router();

const registerSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    firstName: z.string().min(1, "First name required"),
    lastName: z.string().min(1, "Last name required"),
    phone: z.string().optional(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1, "Password required"),
  }),
});

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/logout", logout);
router.post("/refresh", refreshToken);
router.post("/verify-email", verifyEmail);
router.post("/verify-mfa", verifyMfaOtp);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/resend-otp", resendOtp);
router.post("/oauth", oauthCallback);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/user.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
  getMe, updateProfile, getDashboard, getUserStats,
  getAchievements, getBadges, getBookmarks, addBookmark,
  removeBookmark, getCertificates, uploadAvatar,
} from "../controllers/user.controller";
import multer from "multer";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const router = Router();

router.use(authenticate);

router.get("/me", getMe);
router.patch("/me", updateProfile);
router.get("/dashboard", getDashboard);
router.get("/stats", getUserStats);
router.get("/achievements", getAchievements);
router.get("/badges", getBadges);
router.get("/bookmarks", getBookmarks);
router.post("/bookmarks", addBookmark);
router.delete("/bookmarks/:id", removeBookmark);
router.get("/certificates", getCertificates);
router.post("/avatar", upload.single("avatar"), uploadAvatar);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/question.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  listQuestions, getQuestion, attemptQuestion,
  getRandomQuestion, explainQuestion, getQuestionStats,
} from "../controllers/question.controller";

const router = Router();
router.use(authenticate);

router.get("/", listQuestions);
router.get("/random", getRandomQuestion);
router.get("/:id", getQuestion);
router.get("/:id/explain", explainQuestion);
router.get("/:id/stats", getQuestionStats);
router.post("/:id/attempt", attemptQuestion);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/test.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  listTests, getTest, startTest, submitTest,
  getTestResult, myAttempts, testLeaderboard,
} from "../controllers/test.controller";

const router = Router();
router.use(authenticate);

router.get("/", listTests);
router.get("/my-attempts", myAttempts);
router.get("/:id", getTest);
router.post("/:id/start", startTest);
router.post("/attempts/:attemptId/submit", submitTest);
router.get("/attempts/:attemptId/result", getTestResult);
router.get("/:id/leaderboard", testLeaderboard);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/ai.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requirePremium } from "../middleware/role.middleware";
import {
  chat, solveDoubt, reviewCode, analyzeResume,
  generateStudyPlan, conductInterview, predictPlacement,
  getChatHistory, generateQuestions,
} from "../controllers/ai.controller";
import multer from "multer";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const router = Router();
router.use(authenticate);

router.post("/chat", chat);
router.post("/doubt", solveDoubt);
router.post("/review-code", reviewCode);
router.post("/resume", upload.single("resume"), requirePremium, analyzeResume);
router.post("/study-plan", requirePremium, generateStudyPlan);
router.post("/interview", requirePremium, conductInterview);
router.post("/predict", requirePremium, predictPlacement);
router.get("/history", getChatHistory);
router.post("/generate-questions", generateQuestions);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/payment.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  createRazorpayOrder, verifyRazorpayPayment,
  createStripeIntent, stripeWebhook,
  getSubscriptionStatus, getPaymentHistory,
  validateCoupon, applyReferralCode,
} from "../controllers/payment.controller";
import express from "express";

const router = Router();

// Stripe webhook needs raw body
router.post("/stripe/webhook", express.raw({ type: "application/json" }), stripeWebhook);

router.use(authenticate);
router.post("/razorpay/order", createRazorpayOrder);
router.post("/razorpay/verify", verifyRazorpayPayment);
router.post("/stripe/intent", createStripeIntent);
router.get("/subscription", getSubscriptionStatus);
router.get("/history", getPaymentHistory);
router.post("/coupon/validate", validateCoupon);
router.post("/referral/apply", applyReferralCode);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/company.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import {
  listCompanies, getCompany, getCompanyQuestions,
  getCompanyTests, getInterviewExperiences, submitExperience,
} from "../controllers/company.controller";

const router = Router();
router.use(authenticate);

router.get("/", listCompanies);
router.get("/:slug", getCompany);
router.get("/:slug/questions", getCompanyQuestions);
router.get("/:slug/tests", getCompanyTests);
router.get("/:slug/experiences", getInterviewExperiences);
router.post("/:slug/experiences", submitExperience);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/leaderboard.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { getGlobalLeaderboard, getWeeklyLeaderboard, getMonthlyLeaderboard, getMyRank } from "../controllers/leaderboard.controller";

const router = Router();
router.use(authenticate);

router.get("/global", getGlobalLeaderboard);
router.get("/weekly", getWeeklyLeaderboard);
router.get("/monthly", getMonthlyLeaderboard);
router.get("/me", getMyRank);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/certificate.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { generateCert, verifyCert, downloadCert } from "../controllers/certificate.controller";

const router = Router();

router.get("/verify/:certId", verifyCert); // Public
router.use(authenticate);
router.post("/generate", generateCert);
router.get("/download/:certId", downloadCert);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/notification.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { getNotifications, markRead, markAllRead, deleteNotification } from "../controllers/notification.controller";

const router = Router();
router.use(authenticate);

router.get("/", getNotifications);
router.patch("/:id/read", markRead);
router.patch("/read-all", markAllRead);
router.delete("/:id", deleteNotification);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/studyMaterial.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { listMaterials, getMaterial, downloadMaterial } from "../controllers/studyMaterial.controller";

const router = Router();
router.use(authenticate);

router.get("/", listMaterials);
router.get("/:id", getMaterial);
router.get("/:id/download", downloadMaterial);

export default router;

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/routes/admin.routes.ts
import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware";
import { requireRole } from "../middleware/role.middleware";
import {
  getAdminStats, listAllUsers, getUserDetail,
  banUser, unbanUser, changeUserRole,
  getRevenueAnalytics, getActivityAnalytics,
  createQuestion, updateQuestion, deleteQuestion,
  createTest, updateTest, publishTest,
  broadcastNotification, bulkGenerateQuestions,
  exportUsers, exportPayments,
} from "../controllers/admin.controller";

const router = Router();
router.use(authenticate, requireRole("ADMIN", "SUPER_ADMIN"));

router.get("/stats", getAdminStats);
router.get("/users", listAllUsers);
router.get("/users/:id", getUserDetail);
router.post("/users/:id/ban", banUser);
router.post("/users/:id/unban", unbanUser);
router.patch("/users/:id/role", changeUserRole);
router.get("/analytics/revenue", getRevenueAnalytics);
router.get("/analytics/activity", getActivityAnalytics);
router.post("/questions", createQuestion);
router.put("/questions/:id", updateQuestion);
router.delete("/questions/:id", deleteQuestion);
router.post("/tests", createTest);
router.put("/tests/:id", updateTest);
router.post("/tests/:id/publish", publishTest);
router.post("/notifications/broadcast", broadcastNotification);
router.post("/ai/generate-bulk", bulkGenerateQuestions);
router.get("/export/users", exportUsers);
router.get("/export/payments", exportPayments);

export default router;
