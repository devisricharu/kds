// backend/src/controllers/test.controller.ts
import { Request, Response } from "express";
import { prisma } from "../config/db";
import { successResponse, errorResponse } from "../utils/response";
import { generateAiInsights } from "../services/ai.service";
import { awardXp, checkAchievements } from "../services/gamification.service";
import { updateLeaderboard } from "../services/leaderboard.service";

// ─── LIST TESTS ───────────────────────────────────────────────
export const listTests = async (req: Request, res: Response) => {
  try {
    const {
      category, difficulty, companyId, isPremium,
      isFullLength, page = "1", limit = "20",
    } = req.query;

    const where: Record<string, unknown> = { status: "PUBLISHED" };
    if (category) where.category = category;
    if (difficulty) where.difficulty = difficulty;
    if (companyId) where.companyId = companyId;
    if (isPremium !== undefined) where.isPremium = isPremium === "true";
    if (isFullLength !== undefined) where.isFullLength = isFullLength === "true";

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const [tests, total] = await Promise.all([
      prisma.test.findMany({
        where,
        skip,
        take: parseInt(limit as string),
        orderBy: { createdAt: "desc" },
        include: {
          company: { select: { id: true, name: true, logo: true } },
          _count: { select: { attempts: true, testQuestions: true } },
        },
      }),
      prisma.test.count({ where }),
    ]);

    return successResponse(res, 200, "Tests fetched", {
      tests,
      pagination: {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        total,
        pages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    return errorResponse(res, 500, "Failed to fetch tests");
  }
};

// ─── GET TEST DETAILS ─────────────────────────────────────────
export const getTest = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as Request & { userId?: string }).userId;

    const test = await prisma.test.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, logo: true } },
        _count: { select: { attempts: true, testQuestions: true } },
      },
    });

    if (!test) return errorResponse(res, 404, "Test not found");

    // Check if user has an in-progress attempt
    const inProgressAttempt = userId
      ? await prisma.testAttempt.findFirst({
          where: { testId: id, userId, status: "IN_PROGRESS" },
          select: { id: true, startedAt: true, timeSpent: true },
        })
      : null;

    // User's best attempt
    const bestAttempt = userId
      ? await prisma.testAttempt.findFirst({
          where: { testId: id, userId, status: "COMPLETED" },
          orderBy: { score: "desc" },
          select: { score: true, percentage: true, rank: true, percentile: true, submittedAt: true },
        })
      : null;

    return successResponse(res, 200, "Test fetched", {
      test, inProgressAttempt, bestAttempt,
    });
  } catch (error) {
    return errorResponse(res, 500, "Failed to fetch test");
  }
};

// ─── START TEST ───────────────────────────────────────────────
export const startTest = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as Request & { userId?: string }).userId!;

    const test = await prisma.test.findUnique({
      where: { id },
      include: {
        testQuestions: {
          include: {
            question: {
              select: {
                id: true, title: true, description: true, type: true,
                options: true, difficulty: true, estimatedTime: true,
                starterCode: true, constraints: true, examples: true,
              },
            },
          },
          orderBy: { order: "asc" },
        },
      },
    });

    if (!test) return errorResponse(res, 404, "Test not found");
    if (test.status !== "PUBLISHED") return errorResponse(res, 400, "Test not available");

    // Check premium access
    const user = await prisma.user.findUnique({
      where: { id: userId }, select: { plan: true, planExpiresAt: true },
    });
    if (test.isPremium && user?.plan === "FREE") {
      return errorResponse(res, 403, "Premium subscription required");
    }

    // Resume existing attempt
    const existingAttempt = await prisma.testAttempt.findFirst({
      where: { testId: id, userId, status: "IN_PROGRESS" },
    });
    if (existingAttempt) {
      return successResponse(res, 200, "Resuming existing attempt", {
        attemptId: existingAttempt.id,
        answers: existingAttempt.answers,
        timeSpent: existingAttempt.timeSpent,
        questions: shuffleIfRequired(test.testQuestions, test.shuffleQuestions),
      });
    }

    // Create new attempt
    const attempt = await prisma.testAttempt.create({
      data: { userId, testId: id, ipAddress: req.ip },
    });

    await prisma.test.update({
      where: { id },
      data: { totalAttempts: { increment: 1 } },
    });

    const questions = shuffleIfRequired(test.testQuestions, test.shuffleQuestions).map((tq) => ({
      ...tq,
      question: test.shuffleOptions && tq.question.options
        ? { ...tq.question, options: shuffleArray(tq.question.options as unknown[]) }
        : tq.question,
    }));

    return successResponse(res, 201, "Test started", {
      attemptId: attempt.id,
      duration: test.duration,
      totalMarks: test.totalMarks,
      negativeMarking: test.negativeMarking,
      questions,
    });
  } catch (error) {
    return errorResponse(res, 500, "Failed to start test");
  }
};

// ─── SUBMIT TEST ──────────────────────────────────────────────
export const submitTest = async (req: Request, res: Response) => {
  try {
    const { attemptId } = req.params;
    const userId = (req as Request & { userId?: string }).userId!;

    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: {
        test: {
          include: {
            testQuestions: { include: { question: true } },
          },
        },
      },
    });

    if (!attempt) return errorResponse(res, 404, "Attempt not found");
    if (attempt.userId !== userId) return errorResponse(res, 403, "Unauthorized");
    if (attempt.status === "COMPLETED") {
      return errorResponse(res, 400, "Test already submitted");
    }

    const answers = (attempt.answers as Record<string, { selectedOption: string; timeTaken: number }>) || {};
    let score = 0;
    let correct = 0;
    let wrong = 0;
    let unattempted = 0;
    const topicBreakdown: Record<string, { correct: number; total: number; name: string }> = {};
    const questionResults: Record<string, { isCorrect: boolean; correctOption: string }> = {};

    for (const tq of attempt.test.testQuestions) {
      const q = tq.question;
      const userAnswer = answers[q.id];
      const options = q.options as Array<{ id: string; text: string; isCorrect: boolean }>;
      const correctOption = options?.find((o) => o.isCorrect);

      const topicId = q.topicId || "general";
      if (!topicBreakdown[topicId]) {
        topicBreakdown[topicId] = { correct: 0, total: 0, name: topicId };
      }
      topicBreakdown[topicId].total++;

      if (!userAnswer?.selectedOption) {
        unattempted++;
      } else if (userAnswer.selectedOption === correctOption?.id) {
        score += tq.marks;
        correct++;
        topicBreakdown[topicId].correct++;
      } else {
        score -= attempt.test.negativeMarking * tq.marks;
        wrong++;
      }

      questionResults[q.id] = {
        isCorrect: userAnswer?.selectedOption === correctOption?.id,
        correctOption: correctOption?.id || "",
      };

      // Update question stats
      await prisma.question.update({
        where: { id: q.id },
        data: {
          totalAttempts: { increment: 1 },
          correctAttempts: { increment: userAnswer?.selectedOption === correctOption?.id ? 1 : 0 },
        },
      });
    }

    const totalQuestions = attempt.test.testQuestions.length;
    const accuracy = totalQuestions > 0 ? (correct / (correct + wrong || 1)) * 100 : 0;
    const percentage = Math.max(0, (score / attempt.test.totalMarks) * 100);
    const timeSpent = Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000);

    // Get rank among all completed attempts
    const betterCount = await prisma.testAttempt.count({
      where: { testId: attempt.testId, status: "COMPLETED", score: { gt: score } },
    });
    const totalCompleted = await prisma.testAttempt.count({
      where: { testId: attempt.testId, status: "COMPLETED" },
    });
    const rank = betterCount + 1;
    const percentile = Math.round(((totalCompleted - betterCount) / (totalCompleted + 1)) * 100);

    // Compute weak/strong areas
    const weakAreas = Object.entries(topicBreakdown)
      .filter(([, v]) => v.total > 0 && v.correct / v.total < 0.5)
      .map(([k]) => k);
    const strongAreas = Object.entries(topicBreakdown)
      .filter(([, v]) => v.total > 0 && v.correct / v.total >= 0.8)
      .map(([k]) => k);

    const suggestions = buildSuggestions(accuracy, score, attempt.test.passingMarks || 0, weakAreas);

    // AI Insights (async, non-blocking)
    let aiInsights = "";
    try {
      aiInsights = await generateAiInsights({
        score, percentage, accuracy, weakAreas, strongAreas, testTitle: attempt.test.title,
      });
    } catch { /* non-critical */ }

    // Save all results in transaction
    await prisma.$transaction([
      prisma.testAttempt.update({
        where: { id: attemptId },
        data: {
          status: "COMPLETED",
          submittedAt: new Date(),
          score: Math.max(0, score),
          totalMarks: attempt.test.totalMarks,
          percentage,
          accuracy,
          rank,
          percentile,
          timeSpent,
        },
      }),
      prisma.testAnalysis.create({
        data: {
          attemptId,
          weakAreas,
          strongAreas,
          suggestions,
          topicBreakdown,
          aiInsights,
          timeAnalysis: { total: timeSpent, perQuestion: answers },
        },
      }),
    ]);

    // XP & Gamification (non-blocking)
    const xpEarned = Math.floor(Math.max(0, score) * 2 + correct * 5 + (percentage >= 80 ? 100 : 0));
    awardXp(userId, xpEarned, "test_completion").catch(console.error);
    checkAchievements(userId).catch(console.error);
    updateLeaderboard(userId, xpEarned).catch(console.error);

    return successResponse(res, 200, "Test submitted successfully", {
      score: Math.max(0, score),
      totalMarks: attempt.test.totalMarks,
      percentage,
      accuracy,
      rank,
      percentile,
      correct,
      wrong,
      unattempted,
      timeSpent,
      xpEarned,
      weakAreas,
      strongAreas,
      suggestions,
      aiInsights,
      questionResults,
      topicBreakdown,
      passed: score >= (attempt.test.passingMarks || 0),
    });
  } catch (error) {
    console.error("Submit test error:", error);
    return errorResponse(res, 500, "Failed to submit test");
  }
};

// ─── GET TEST RESULT ──────────────────────────────────────────
export const getTestResult = async (req: Request, res: Response) => {
  try {
    const { attemptId } = req.params;
    const userId = (req as Request & { userId?: string }).userId!;

    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: {
        test: { select: { id: true, title: true, totalMarks: true, duration: true } },
        analysis: true,
      },
    });

    if (!attempt) return errorResponse(res, 404, "Attempt not found");
    if (attempt.userId !== userId) return errorResponse(res, 403, "Unauthorized");

    return successResponse(res, 200, "Result fetched", { attempt });
  } catch (error) {
    return errorResponse(res, 500, "Failed to fetch result");
  }
};

// ─── MY ATTEMPTS ──────────────────────────────────────────────
export const myAttempts = async (req: Request, res: Response) => {
  try {
    const userId = (req as Request & { userId?: string }).userId!;
    const { page = "1", limit = "10" } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const [attempts, total] = await Promise.all([
      prisma.testAttempt.findMany({
        where: { userId, status: "COMPLETED" },
        skip, take: parseInt(limit as string),
        orderBy: { submittedAt: "desc" },
        include: {
          test: { select: { id: true, title: true, category: true, totalMarks: true } },
        },
      }),
      prisma.testAttempt.count({ where: { userId, status: "COMPLETED" } }),
    ]);

    return successResponse(res, 200, "Attempts fetched", {
      attempts,
      pagination: { page: parseInt(page as string), limit: parseInt(limit as string), total },
    });
  } catch (error) {
    return errorResponse(res, 500, "Failed to fetch attempts");
  }
};

// ─── LIVE LEADERBOARD FOR TEST ────────────────────────────────
export const testLeaderboard = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const top = await prisma.testAttempt.findMany({
      where: { testId: id, status: "COMPLETED" },
      orderBy: { score: "desc" },
      take: 50,
      include: {
        user: { select: { id: true, firstName: true, lastName: true, avatar: true, college: true } },
      },
    });

    const ranked = top.map((a, i) => ({ ...a, rank: i + 1 }));
    return successResponse(res, 200, "Leaderboard fetched", { leaderboard: ranked });
  } catch (error) {
    return errorResponse(res, 500, "Failed to fetch leaderboard");
  }
};

// ─── HELPERS ──────────────────────────────────────────────────
function shuffleIfRequired<T>(arr: T[], shuffle: boolean): T[] {
  if (!shuffle) return arr;
  return shuffleArray(arr);
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildSuggestions(accuracy: number, score: number, passingMarks: number, weakAreas: string[]): string[] {
  const s: string[] = [];
  if (score < passingMarks) s.push("You did not clear the cutoff this time. Keep practicing!");
  if (accuracy < 40) s.push("Work on accuracy — attempt fewer but more confident answers.");
  if (accuracy >= 40 && accuracy < 70) s.push("Good effort! Target above 80% accuracy consistently.");
  if (accuracy >= 70) s.push("Great accuracy! Focus on speed to improve your rank.");
  if (weakAreas.length > 0) s.push(`Revise these topics: ${weakAreas.slice(0, 3).join(", ")}`);
  s.push("Take 2-3 topic-wise tests before your next full-length mock.");
  return s;
}
