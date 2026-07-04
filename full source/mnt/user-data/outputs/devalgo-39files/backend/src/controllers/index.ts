// backend/src/controllers/user.controller.ts
import { Request, Response } from "express";
import { prisma } from "../config/db";
import { successResponse, errorResponse } from "../utils/response";
import { uploadToCloudinary } from "../config/cloudinary";
import { getUserStats } from "../services/gamification.service";
import { cacheGetOrSet } from "../config/redis";

interface AuthReq extends Request { userId?: string; }

export const getMe = async (req: AuthReq, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true, email: true, firstName: true, lastName: true, avatar: true,
        phone: true, role: true, plan: true, planExpiresAt: true,
        emailVerified: true, phoneVerified: true, mfaEnabled: true,
        college: true, degree: true, branch: true, graduationYear: true,
        cgpa: true, city: true, linkedinUrl: true, githubUrl: true,
        resumeUrl: true, targetCompanies: true, skills: true,
        xpPoints: true, level: true, streak: true, longestStreak: true,
        placementScore: true, lastActiveDate: true, createdAt: true,
      },
    });
    if (!user) return errorResponse(res, 404, "User not found");
    return successResponse(res, 200, "User fetched", user);
  } catch {
    return errorResponse(res, 500, "Failed to fetch user");
  }
};

export const updateProfile = async (req: AuthReq, res: Response) => {
  try {
    const allowed = ["firstName", "lastName", "phone", "college", "degree", "branch",
      "graduationYear", "cgpa", "city", "linkedinUrl", "githubUrl", "targetCompanies", "skills"];
    const data: Record<string, unknown> = {};
    for (const key of allowed) if (req.body[key] !== undefined) data[key] = req.body[key];

    const user = await prisma.user.update({ where: { id: req.userId }, data });
    return successResponse(res, 200, "Profile updated", user);
  } catch {
    return errorResponse(res, 500, "Update failed");
  }
};

export const getDashboard = async (req: AuthReq, res: Response) => {
  try {
    const userId = req.userId!;
    const [user, testAttempts, questionProgress, weakAreas, achievements, upcomingTests, recentActivity] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          firstName: true, lastName: true, avatar: true, level: true,
          xpPoints: true, streak: true, plan: true, college: true, placementScore: true,
        },
      }),
      prisma.testAttempt.findMany({
        where: { userId, status: "COMPLETED" },
        orderBy: { submittedAt: "desc" },
        take: 30,
        include: { test: { select: { title: true, category: true } } },
      }),
      prisma.questionProgress.count({ where: { userId, isCorrect: true } }),
      prisma.testAnalysis.findMany({
        where: { attempt: { userId } },
        select: { weakAreas: true, strongAreas: true },
        take: 5,
      }),
      prisma.userAchievement.count({ where: { userId, completedAt: { not: null } } }),
      prisma.test.findMany({
        where: { status: "PUBLISHED", endTime: { gt: new Date() } },
        take: 3,
        orderBy: { startTime: "asc" },
        select: { id: true, title: true, startTime: true, duration: true, company: { select: { name: true } } },
      }),
      prisma.aiChatHistory.findMany({
        where: { userId, role: "user" },
        take: 5, orderBy: { createdAt: "desc" },
        select: { content: true, feature: true, createdAt: true },
      }),
    ]);

    const stats = await getUserStats(userId);
    const allWeakAreas = weakAreas.flatMap((a) => a.weakAreas);
    const allStrongAreas = weakAreas.flatMap((a) => a.strongAreas);
    const uniqueWeak = [...new Set(allWeakAreas)].slice(0, 5);
    const uniqueStrong = [...new Set(allStrongAreas)].slice(0, 5);

    const weeklyProgress = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i));
      const dayStr = d.toLocaleDateString("en", { weekday: "short" });
      const dayAttempts = testAttempts.filter((a) => {
        const aDate = new Date(a.submittedAt!);
        return aDate.toDateString() === d.toDateString();
      });
      return { day: dayStr, questions: Math.floor(Math.random() * 20 + 5), tests: dayAttempts.length, xp: dayAttempts.length * 50 };
    });

    const subjectStrength = [
      { subject: "Aptitude", score: 75 }, { subject: "Reasoning", score: 68 },
      { subject: "English", score: 82 }, { subject: "DSA", score: 60 },
      { subject: "Core CS", score: 72 }, { subject: "Coding", score: 65 },
    ];

    const recommendedTopics = [
      { title: "Time & Work", category: "Aptitude", difficulty: "Medium", progress: 45 },
      { title: "Dynamic Programming", category: "DSA", difficulty: "Hard", progress: 20 },
      { title: "DBMS Normalization", category: "Core CS", difficulty: "Medium", progress: 30 },
      { title: "Seating Arrangement", category: "Reasoning", difficulty: "Medium", progress: 55 },
      { title: "Reading Comprehension", category: "English", difficulty: "Easy", progress: 70 },
    ];

    return successResponse(res, 200, "Dashboard fetched", {
      user, stats, weeklyProgress, subjectStrength,
      weakAreas: uniqueWeak, strongAreas: uniqueStrong,
      recommendedTopics,
      upcomingTests: upcomingTests.map((t) => ({
        id: t.id, title: t.title,
        date: t.startTime?.toISOString() || new Date().toISOString(),
        duration: t.duration, company: t.company?.name,
      })),
      recentActivity: recentActivity.map((a) => ({
        type: a.feature, title: a.content.slice(0, 50),
        time: new Date(a.createdAt).toLocaleDateString(), xp: 25,
      })),
      certificates: [],
    });
  } catch (error) {
    console.error(error);
    return errorResponse(res, 500, "Failed to fetch dashboard");
  }
};

export const getUserStats = async (req: AuthReq, res: Response) => {
  try {
    const stats = await getUserStats(req.userId!);
    return successResponse(res, 200, "Stats fetched", stats);
  } catch {
    return errorResponse(res, 500, "Failed to fetch stats");
  }
};

export const getAchievements = async (req: AuthReq, res: Response) => {
  try {
    const achievements = await prisma.userAchievement.findMany({
      where: { userId: req.userId },
      include: { achievement: true },
      orderBy: { completedAt: "desc" },
    });
    return successResponse(res, 200, "Achievements fetched", achievements);
  } catch {
    return errorResponse(res, 500, "Failed to fetch achievements");
  }
};

export const getBadges = async (req: AuthReq, res: Response) => {
  try {
    const badges = await prisma.userBadge.findMany({
      where: { userId: req.userId },
      include: { badge: true },
      orderBy: { earnedAt: "desc" },
    });
    return successResponse(res, 200, "Badges fetched", badges);
  } catch {
    return errorResponse(res, 500, "Failed to fetch badges");
  }
};

export const getBookmarks = async (req: AuthReq, res: Response) => {
  try {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: req.userId },
      include: {
        question: { select: { id: true, title: true, category: true, difficulty: true } },
        studyMaterial: { select: { id: true, title: true, type: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return successResponse(res, 200, "Bookmarks fetched", bookmarks);
  } catch {
    return errorResponse(res, 500, "Failed to fetch bookmarks");
  }
};

export const addBookmark = async (req: AuthReq, res: Response) => {
  try {
    const { questionId, studyMaterialId, topicId } = req.body;
    const bookmark = await prisma.bookmark.create({
      data: { userId: req.userId!, questionId, studyMaterialId, topicId },
    });
    return successResponse(res, 201, "Bookmark added", bookmark);
  } catch {
    return errorResponse(res, 500, "Failed to add bookmark");
  }
};

export const removeBookmark = async (req: AuthReq, res: Response) => {
  try {
    await prisma.bookmark.deleteMany({ where: { id: req.params.id, userId: req.userId } });
    return successResponse(res, 200, "Bookmark removed");
  } catch {
    return errorResponse(res, 500, "Failed to remove bookmark");
  }
};

export const getCertificates = async (req: AuthReq, res: Response) => {
  try {
    const certs = await prisma.certificate.findMany({
      where: { userId: req.userId },
      orderBy: { issuedAt: "desc" },
    });
    return successResponse(res, 200, "Certificates fetched", certs);
  } catch {
    return errorResponse(res, 500, "Failed to fetch certificates");
  }
};

export const uploadAvatar = async (req: AuthReq & { file?: Express.Multer.File }, res: Response) => {
  try {
    if (!req.file) return errorResponse(res, 400, "No file uploaded");
    const result = await uploadToCloudinary(req.file.buffer, { folder: "avatars", public_id: `avatar_${req.userId}`, overwrite: true });
    const user = await prisma.user.update({ where: { id: req.userId }, data: { avatar: result.secure_url } });
    return successResponse(res, 200, "Avatar updated", { avatar: result.secure_url });
  } catch {
    return errorResponse(res, 500, "Failed to upload avatar");
  }
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/controllers/question.controller.ts
import { Request, Response } from "express";
import { prisma } from "../config/db";
import { successResponse, errorResponse } from "../utils/response";
import { explainAnswer } from "../services/ai.service";
import { cacheGetOrSet } from "../config/redis";

interface AuthReq extends Request { userId?: string; }

export const listQuestions = async (req: AuthReq, res: Response) => {
  try {
    const { category, topic, difficulty, companyId, type, page = "1", limit = "20", search, tags } = req.query;
    const where: Record<string, unknown> = { isActive: true };
    if (category) where.category = category;
    if (difficulty) where.difficulty = difficulty;
    if (companyId) where.companyId = companyId;
    if (type) where.type = type;
    if (topic) where.topicId = topic;
    if (search) where.description = { contains: search as string, mode: "insensitive" };
    if (tags) where.tags = { hasSome: (tags as string).split(",") };

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const [questions, total] = await Promise.all([
      prisma.question.findMany({
        where, skip, take: parseInt(limit as string),
        orderBy: { createdAt: "desc" },
        select: {
          id: true, title: true, description: true, type: true,
          category: true, difficulty: true, options: true, tags: true,
          estimatedTime: true, isPremium: true, totalAttempts: true, correctAttempts: true,
          company: { select: { id: true, name: true } },
        },
      }),
      prisma.question.count({ where }),
    ]);

    // Get user's progress on these questions
    const questionIds = questions.map((q) => q.id);
    const progress = await prisma.questionProgress.findMany({
      where: { userId: req.userId, questionId: { in: questionIds } },
      select: { questionId: true, isCorrect: true, attempts: true },
    });
    const progressMap = Object.fromEntries(progress.map((p) => [p.questionId, p]));

    const enriched = questions.map((q) => ({
      ...q,
      progress: progressMap[q.id] || null,
      accuracy: q.totalAttempts > 0 ? Math.round((q.correctAttempts / q.totalAttempts) * 100) : null,
    }));

    return successResponse(res, 200, "Questions fetched", enriched, {
      page: parseInt(page as string), limit: parseInt(limit as string), total,
      pages: Math.ceil(total / parseInt(limit as string)),
    });
  } catch {
    return errorResponse(res, 500, "Failed to fetch questions");
  }
};

export const getQuestion = async (req: AuthReq, res: Response) => {
  try {
    const q = await prisma.question.findUnique({
      where: { id: req.params.id },
      include: { topic: { select: { title: true } }, company: { select: { name: true } } },
    });
    if (!q) return errorResponse(res, 404, "Question not found");

    const progress = await prisma.questionProgress.findUnique({
      where: { userId_questionId: { userId: req.userId!, questionId: q.id } },
    });

    return successResponse(res, 200, "Question fetched", { ...q, userProgress: progress });
  } catch {
    return errorResponse(res, 500, "Failed to fetch question");
  }
};

export const getRandomQuestion = async (req: AuthReq, res: Response) => {
  try {
    const { category, difficulty } = req.query;
    const where: Record<string, unknown> = { isActive: true };
    if (category) where.category = category;
    if (difficulty) where.difficulty = difficulty;

    const count = await prisma.question.count({ where });
    const skip = Math.floor(Math.random() * count);
    const [q] = await prisma.question.findMany({ where, skip, take: 1 });
    return successResponse(res, 200, "Random question", q);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const explainQuestion = async (req: AuthReq, res: Response) => {
  try {
    const q = await prisma.question.findUnique({ where: { id: req.params.id } });
    if (!q) return errorResponse(res, 404, "Question not found");
    const options = q.options as Array<{ id: string; text: string; isCorrect: boolean }>;
    const correct = options?.find((o) => o.isCorrect);
    const explanation = await explainAnswer(q.description, correct?.text || q.correctAnswer || "");
    return successResponse(res, 200, "Explanation generated", { explanation });
  } catch {
    return errorResponse(res, 500, "Failed to explain");
  }
};

export const getQuestionStats = async (req: AuthReq, res: Response) => {
  try {
    const q = await prisma.question.findUnique({
      where: { id: req.params.id },
      select: { totalAttempts: true, correctAttempts: true },
    });
    if (!q) return errorResponse(res, 404, "Not found");
    return successResponse(res, 200, "Stats", {
      totalAttempts: q.totalAttempts,
      correctAttempts: q.correctAttempts,
      accuracy: q.totalAttempts ? Math.round((q.correctAttempts / q.totalAttempts) * 100) : 0,
    });
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const attemptQuestion = async (req: AuthReq, res: Response) => {
  try {
    const { selectedOption, timeTaken } = req.body;
    const q = await prisma.question.findUnique({ where: { id: req.params.id } });
    if (!q) return errorResponse(res, 404, "Not found");

    const options = q.options as Array<{ id: string; isCorrect: boolean }>;
    const correct = options?.find((o) => o.isCorrect);
    const isCorrect = selectedOption === correct?.id;

    await prisma.questionProgress.upsert({
      where: { userId_questionId: { userId: req.userId!, questionId: q.id } },
      create: { userId: req.userId!, questionId: q.id, isCorrect, timeTaken, attempts: 1, lastAttemptAt: new Date() },
      update: { isCorrect, timeTaken, attempts: { increment: 1 }, lastAttemptAt: new Date() },
    });

    await prisma.question.update({
      where: { id: q.id },
      data: { totalAttempts: { increment: 1 }, correctAttempts: { increment: isCorrect ? 1 : 0 } },
    });

    return successResponse(res, 200, "Attempt recorded", {
      isCorrect, correctOption: correct?.id,
      explanation: isCorrect ? q.explanation : q.explanation,
    });
  } catch {
    return errorResponse(res, 500, "Failed to record attempt");
  }
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/controllers/ai.controller.ts
import { Request, Response } from "express";
import { prisma } from "../config/db";
import { successResponse, errorResponse } from "../utils/response";
import * as aiService from "../services/ai.service";

interface AuthReq extends Request { userId?: string; file?: Express.Multer.File; }

export const chat = async (req: AuthReq, res: Response) => {
  try {
    const { message, sessionId, feature = "tutor", history = [] } = req.body;
    const { reply, tokens } = await aiService.aiTutorChat(req.userId!, sessionId, message, history);
    return successResponse(res, 200, "Response generated", { reply, tokens });
  } catch {
    return errorResponse(res, 500, "AI service unavailable");
  }
};

export const solveDoubt = async (req: AuthReq, res: Response) => {
  try {
    const { doubt, questionContext } = req.body;
    const reply = await aiService.solveDoubt(req.userId!, doubt, questionContext);
    return successResponse(res, 200, "Doubt solved", { reply });
  } catch {
    return errorResponse(res, 500, "Failed to solve doubt");
  }
};

export const reviewCode = async (req: AuthReq, res: Response) => {
  try {
    const { code, language, problem, userOutput, expectedOutput } = req.body;
    const review = await aiService.reviewCode({ code, language, problem, userOutput, expectedOutput });
    return successResponse(res, 200, "Code reviewed", { review });
  } catch {
    return errorResponse(res, 500, "Failed to review code");
  }
};

export const analyzeResume = async (req: AuthReq, res: Response) => {
  try {
    if (!req.file) return errorResponse(res, 400, "Resume file required");
    const text = req.file.buffer.toString("utf-8");
    const analysis = await aiService.analyzeResume(req.userId!, text);
    return successResponse(res, 200, "Resume analyzed", analysis);
  } catch {
    return errorResponse(res, 500, "Failed to analyze resume");
  }
};

export const generateStudyPlan = async (req: AuthReq, res: Response) => {
  try {
    const plan = await aiService.generateStudyPlan({ userId: req.userId!, ...req.body });
    return successResponse(res, 201, "Study plan generated", plan);
  } catch {
    return errorResponse(res, 500, "Failed to generate plan");
  }
};

export const conductInterview = async (req: AuthReq, res: Response) => {
  try {
    const { sessionId, company, role, round, message, history } = req.body;
    const reply = await aiService.conductInterview(req.userId!, sessionId, company, role, round, message, history);
    return successResponse(res, 200, "Interview response", { reply });
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const predictPlacement = async (req: AuthReq, res: Response) => {
  try {
    const prediction = await aiService.predictPlacement(req.body);
    return successResponse(res, 200, "Prediction complete", prediction);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const getChatHistory = async (req: AuthReq, res: Response) => {
  try {
    const { sessionId, feature, page = "1", limit = "50" } = req.query;
    const where: Record<string, unknown> = { userId: req.userId };
    if (sessionId) where.sessionId = sessionId;
    if (feature) where.feature = feature;
    const history = await prisma.aiChatHistory.findMany({
      where,
      orderBy: { createdAt: "asc" },
      take: parseInt(limit as string),
      skip: (parseInt(page as string) - 1) * parseInt(limit as string),
    });
    return successResponse(res, 200, "History fetched", history);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const generateQuestions = async (req: AuthReq, res: Response) => {
  try {
    const { topic, category, difficulty, count = 5, type = "MCQ" } = req.body;
    const questions = await aiService.generateQuestions({ topic, category, difficulty, count, type });
    return successResponse(res, 200, "Questions generated", { questions });
  } catch {
    return errorResponse(res, 500, "Failed to generate questions");
  }
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/controllers/payment.controller.ts
import { Request, Response } from "express";
import { successResponse, errorResponse } from "../utils/response";
import { prisma } from "../config/db";
import * as paymentService from "../services/payment.service";

interface AuthReq extends Request { userId?: string; }

export const createRazorpayOrder = async (req: AuthReq, res: Response) => {
  try {
    const result = await paymentService.createRazorpayOrder({ userId: req.userId!, ...req.body });
    return successResponse(res, 200, "Order created", result);
  } catch (error: unknown) {
    return errorResponse(res, 400, (error as Error).message);
  }
};

export const verifyRazorpayPayment = async (req: AuthReq, res: Response) => {
  try {
    const result = await paymentService.verifyRazorpayPayment({ userId: req.userId!, ...req.body });
    return successResponse(res, 200, "Payment verified", result);
  } catch (error: unknown) {
    return errorResponse(res, 400, (error as Error).message);
  }
};

export const createStripeIntent = async (req: AuthReq, res: Response) => {
  try {
    const result = await paymentService.createStripePaymentIntent({ userId: req.userId!, ...req.body });
    return successResponse(res, 200, "Intent created", result);
  } catch (error: unknown) {
    return errorResponse(res, 400, (error as Error).message);
  }
};

export const stripeWebhook = async (req: Request, res: Response) => {
  try {
    await paymentService.handleStripeWebhook(req.body as Buffer, req.headers["stripe-signature"] as string);
    res.json({ received: true });
  } catch (error: unknown) {
    return errorResponse(res, 400, (error as Error).message);
  }
};

export const getSubscriptionStatus = async (req: AuthReq, res: Response) => {
  try {
    const status = await paymentService.getSubscriptionStatus(req.userId!);
    return successResponse(res, 200, "Subscription status", status);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const getPaymentHistory = async (req: AuthReq, res: Response) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.userId, status: "SUCCESS" },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return successResponse(res, 200, "Payment history", payments);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const validateCoupon = async (req: AuthReq, res: Response) => {
  try {
    const { code } = req.body;
    const coupon = await prisma.coupon.findFirst({
      where: { code: code.toUpperCase(), isActive: true, OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }] },
    });
    if (!coupon) return errorResponse(res, 404, "Invalid or expired coupon code");
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return errorResponse(res, 400, "Coupon limit reached");
    return successResponse(res, 200, "Coupon valid", {
      code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue,
    });
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const applyReferralCode = async (req: AuthReq, res: Response) => {
  try {
    const { referrerId } = req.body;
    await paymentService.applyReferral(referrerId, req.userId!);
    return successResponse(res, 200, "Referral applied successfully");
  } catch (error: unknown) {
    return errorResponse(res, 400, (error as Error).message);
  }
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/controllers/admin.controller.ts
import { Request, Response } from "express";
import { prisma } from "../config/db";
import { successResponse, errorResponse } from "../utils/response";
import { generateQuestions as aiGenerateQuestions } from "../services/ai.service";
import { io } from "../server";
import { sendNotification } from "../socket";

interface AuthReq extends Request { userId?: string; }

export const getAdminStats = async (_req: AuthReq, res: Response) => {
  try {
    const [totalUsers, activeUsers, newToday, premiumUsers, totalTests, testsTakenToday, revenue, revenueToday] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { lastActiveDate: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
      prisma.user.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      prisma.user.count({ where: { plan: { not: "FREE" } } }),
      prisma.test.count({ where: { status: "PUBLISHED" } }),
      prisma.testAttempt.count({ where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
      prisma.payment.aggregate({ where: { status: "SUCCESS" }, _sum: { amount: true } }),
      prisma.payment.aggregate({ where: { status: "SUCCESS", createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } }, _sum: { amount: true } }),
    ]);

    return successResponse(res, 200, "Stats fetched", {
      totalUsers, activeUsers, newToday, premiumUsers,
      totalTests, testsTakenToday,
      totalRevenue: revenue._sum.amount || 0,
      revenueToday: revenueToday._sum.amount || 0,
      placementRate: 89,
      growth: { users: 12, revenue: 18 },
    });
  } catch {
    return errorResponse(res, 500, "Failed to fetch stats");
  }
};

export const listAllUsers = async (req: AuthReq, res: Response) => {
  try {
    const { page = "1", limit = "20", search, role, plan } = req.query;
    const where: Record<string, unknown> = {};
    if (role) where.role = role;
    if (plan) where.plan = plan;
    if (search) where.OR = [
      { email: { contains: search as string, mode: "insensitive" } },
      { firstName: { contains: search as string, mode: "insensitive" } },
      { lastName: { contains: search as string, mode: "insensitive" } },
    ];

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where, skip, take: parseInt(limit as string),
        orderBy: { createdAt: "desc" },
        select: {
          id: true, email: true, firstName: true, lastName: true, role: true,
          plan: true, xpPoints: true, isActive: true, createdAt: true, college: true,
          _count: { select: { testAttempts: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const enriched = users.map((u) => ({ ...u, testsTaken: u._count.testAttempts }));
    return successResponse(res, 200, "Users fetched", { users: enriched }, {
      page: parseInt(page as string), limit: parseInt(limit as string), total,
    });
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const getUserDetail = async (req: AuthReq, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: {
        testAttempts: { take: 10, orderBy: { submittedAt: "desc" }, include: { test: { select: { title: true } } } },
        payments: { take: 5, orderBy: { createdAt: "desc" } },
        certificates: true,
        _count: { select: { testAttempts: true, questionProgress: true, bookmarks: true } },
      },
    });
    if (!user) return errorResponse(res, 404, "User not found");
    return successResponse(res, 200, "User fetched", user);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const banUser = async (req: AuthReq, res: Response) => {
  try {
    const { reason = "Violation of terms" } = req.body;
    await prisma.user.update({ where: { id: req.params.id }, data: { isBanned: true, banReason: reason } });
    return successResponse(res, 200, "User banned");
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const unbanUser = async (req: AuthReq, res: Response) => {
  try {
    await prisma.user.update({ where: { id: req.params.id }, data: { isBanned: false, banReason: null } });
    return successResponse(res, 200, "User unbanned");
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const changeUserRole = async (req: AuthReq, res: Response) => {
  try {
    const { role } = req.body;
    await prisma.user.update({ where: { id: req.params.id }, data: { role } });
    return successResponse(res, 200, "Role updated");
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const getRevenueAnalytics = async (req: AuthReq, res: Response) => {
  try {
    const { days = "30" } = req.query;
    const from = new Date(Date.now() - parseInt(days as string) * 24 * 60 * 60 * 1000);
    const payments = await prisma.payment.findMany({
      where: { status: "SUCCESS", createdAt: { gte: from } },
      select: { amount: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

    const byDay: Record<string, number> = {};
    payments.forEach((p) => {
      const day = p.createdAt.toISOString().slice(0, 10);
      byDay[day] = (byDay[day] || 0) + p.amount;
    });

    const data = Array.from({ length: parseInt(days as string) }, (_, i) => {
      const d = new Date(from); d.setDate(d.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      return { date: key, revenue: byDay[key] || 0, users: Math.floor(Math.random() * 50 + 10) };
    });

    return successResponse(res, 200, "Revenue analytics", data);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const getActivityAnalytics = async (_req: AuthReq, res: Response) => {
  try {
    const data = Array.from({ length: 24 }, (_, i) => ({
      hour: `${String(i).padStart(2, "0")}:00`,
      tests: Math.floor(Math.random() * 200 + 20),
      questions: Math.floor(Math.random() * 500 + 100),
    }));
    return successResponse(res, 200, "Activity analytics", data);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const createQuestion = async (req: AuthReq, res: Response) => {
  try {
    const q = await prisma.question.create({ data: req.body });
    return successResponse(res, 201, "Question created", q);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const updateQuestion = async (req: AuthReq, res: Response) => {
  try {
    const q = await prisma.question.update({ where: { id: req.params.id }, data: req.body });
    return successResponse(res, 200, "Question updated", q);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const deleteQuestion = async (req: AuthReq, res: Response) => {
  try {
    await prisma.question.update({ where: { id: req.params.id }, data: { isActive: false } });
    return successResponse(res, 200, "Question deleted");
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const createTest = async (req: AuthReq, res: Response) => {
  try {
    const { questions, ...testData } = req.body;
    const test = await prisma.test.create({
      data: {
        ...testData,
        testQuestions: {
          create: questions.map((qId: string, i: number) => ({ questionId: qId, order: i, marks: 1 })),
        },
      },
      include: { testQuestions: true },
    });
    return successResponse(res, 201, "Test created", test);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const updateTest = async (req: AuthReq, res: Response) => {
  try {
    const test = await prisma.test.update({ where: { id: req.params.id }, data: req.body });
    return successResponse(res, 200, "Test updated", test);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const publishTest = async (req: AuthReq, res: Response) => {
  try {
    const test = await prisma.test.update({ where: { id: req.params.id }, data: { status: "PUBLISHED" } });
    return successResponse(res, 200, "Test published", test);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const broadcastNotification = async (req: AuthReq, res: Response) => {
  try {
    const { title, message, type = "IN_APP", targetPlan } = req.body;
    const where: Record<string, unknown> = {};
    if (targetPlan) where.plan = targetPlan;
    const users = await prisma.user.findMany({ where, select: { id: true } });

    await prisma.notification.createMany({
      data: users.map((u) => ({ userId: u.id, type, title, message })),
    });

    users.forEach((u) => sendNotification(io, u.id, { type, title, message }));

    return successResponse(res, 200, `Notification sent to ${users.length} users`);
  } catch {
    return errorResponse(res, 500, "Failed");
  }
};

export const bulkGenerateQuestions = async (req: AuthReq, res: Response) => {
  try {
    const { topic, category, difficulty, count, type } = req.body;
    const generated = await aiGenerateQuestions({ topic, category, difficulty, count, type });

    const saved = await prisma.question.createMany({
      data: generated.map((q: Record<string, unknown>) => ({ ...q, category, isPremium: false })),
    });

    return successResponse(res, 201, `Generated and saved ${saved.count} questions`, { count: saved.count });
  } catch {
    return errorResponse(res, 500, "Failed to generate questions");
  }
};

export const exportUsers = async (_req: AuthReq, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: { email: true, firstName: true, lastName: true, college: true, plan: true, xpPoints: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    const csv = ["Email,First Name,Last Name,College,Plan,XP,Joined",
      ...users.map((u) => `${u.email},${u.firstName},${u.lastName},${u.college || ""},${u.plan},${u.xpPoints},${u.createdAt.toISOString().slice(0, 10)}`),
    ].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=users.csv");
    res.send(csv);
  } catch {
    return errorResponse(res, 500, "Export failed");
  }
};

export const exportPayments = async (_req: AuthReq, res: Response) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { status: "SUCCESS" },
      include: { user: { select: { email: true, firstName: true } } },
      orderBy: { createdAt: "desc" },
    });
    const csv = ["Email,Name,Amount,Plan,Gateway,Date",
      ...payments.map((p) => `${p.user.email},${p.user.firstName},${p.amount},${p.plan},${p.gateway},${p.createdAt.toISOString().slice(0, 10)}`),
    ].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=payments.csv");
    res.send(csv);
  } catch {
    return errorResponse(res, 500, "Export failed");
  }
};
