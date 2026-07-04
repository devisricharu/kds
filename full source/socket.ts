// backend/src/socket.ts
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { prisma } from "./config/db";

interface AuthenticatedSocket extends Socket {
  userId?: string;
  role?: string;
}

export function registerSocketHandlers(io: Server) {
  // ─── Auth Middleware ───────────────────────────────────────
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(" ")[1];
      if (!token) return next(new Error("Authentication required"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; role: string };
      socket.userId = decoded.userId;
      socket.role = decoded.role;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    const userId = socket.userId!;
    console.log(`🔌 User connected: ${userId}`);

    // Join personal room
    socket.join(`user:${userId}`);

    // ─── Leaderboard ──────────────────────────────────────────
    socket.on("leaderboard:subscribe", async (type: string) => {
      socket.join(`leaderboard:${type}`);
      const entries = await getLeaderboardData(type);
      socket.emit("leaderboard:data", entries);
    });

    socket.on("leaderboard:unsubscribe", (type: string) => {
      socket.leave(`leaderboard:${type}`);
    });

    // ─── Mock Test ────────────────────────────────────────────
    socket.on("test:join", async ({ attemptId }: { attemptId: string }) => {
      socket.join(`test:${attemptId}`);
      
      // Get attempt data
      const attempt = await prisma.testAttempt.findUnique({
        where: { id: attemptId },
        include: { test: true }
      });

      if (attempt?.userId === userId) {
        socket.emit("test:state", {
          answers: attempt.answers,
          timeSpent: attempt.timeSpent,
          status: attempt.status,
        });
      }
    });

    socket.on("test:save_answer", async ({ attemptId, questionId, answer, timeTaken }: {
      attemptId: string;
      questionId: string;
      answer: string;
      timeTaken: number;
    }) => {
      try {
        const attempt = await prisma.testAttempt.findUnique({ where: { id: attemptId } });
        if (!attempt || attempt.userId !== userId) return;

        const currentAnswers = (attempt.answers as Record<string, unknown>) || {};
        currentAnswers[questionId] = { selectedOption: answer, timeTaken };

        await prisma.testAttempt.update({
          where: { id: attemptId },
          data: { answers: currentAnswers },
        });

        socket.emit("test:answer_saved", { questionId, success: true });
      } catch (error) {
        socket.emit("test:error", { message: "Failed to save answer" });
      }
    });

    socket.on("test:tab_switch", async ({ attemptId }: { attemptId: string }) => {
      await prisma.testAttempt.update({
        where: { id: attemptId },
        data: { tabSwitches: { increment: 1 } },
      });
    });

    socket.on("test:submit", async ({ attemptId }: { attemptId: string }) => {
      try {
        const result = await submitTest(attemptId, userId);
        socket.emit("test:result", result);

        // Update leaderboard for all subscribers
        const updatedLeaderboard = await getLeaderboardData("global");
        io.to("leaderboard:global").emit("leaderboard:update", updatedLeaderboard);
      } catch (error) {
        socket.emit("test:error", { message: "Failed to submit test" });
      }
    });

    // ─── Notifications ────────────────────────────────────────
    socket.on("notifications:mark_read", async ({ notificationId }: { notificationId: string }) => {
      await prisma.notification.updateMany({
        where: { id: notificationId, userId },
        data: { isRead: true, readAt: new Date() },
      });
      socket.emit("notifications:updated", { notificationId });
    });

    socket.on("notifications:mark_all_read", async () => {
      await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      socket.emit("notifications:all_read");
    });

    // ─── Live Class ───────────────────────────────────────────
    socket.on("class:join", ({ classId }: { classId: string }) => {
      socket.join(`class:${classId}`);
      io.to(`class:${classId}`).emit("class:user_joined", { userId });
    });

    socket.on("class:leave", ({ classId }: { classId: string }) => {
      socket.leave(`class:${classId}`);
      io.to(`class:${classId}`).emit("class:user_left", { userId });
    });

    socket.on("class:message", ({ classId, message }: { classId: string; message: string }) => {
      io.to(`class:${classId}`).emit("class:new_message", {
        userId,
        message,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("class:poll_response", ({ classId, pollId, answer }: {
      classId: string; pollId: string; answer: string;
    }) => {
      io.to(`class:${classId}`).emit("class:poll_update", { pollId, userId, answer });
    });

    // ─── Disconnect ───────────────────────────────────────────
    socket.on("disconnect", () => {
      console.log(`🔌 User disconnected: ${userId}`);
    });
  });
}

// ─── Helpers ──────────────────────────────────────────────────

async function getLeaderboardData(type: string) {
  const leaderboard = await prisma.leaderboard.findFirst({
    where: { type, isActive: true },
    include: {
      entries: {
        orderBy: { score: "desc" },
        take: 100,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              avatar: true,
              college: true,
              xpPoints: true,
              level: true,
            },
          },
        },
      },
    },
  });

  return leaderboard?.entries.map((e, i) => ({ ...e, rank: i + 1 })) || [];
}

async function submitTest(attemptId: string, userId: string) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      test: {
        include: {
          testQuestions: {
            include: { question: true },
          },
        },
      },
    },
  });

  if (!attempt || attempt.userId !== userId) throw new Error("Unauthorized");
  if (attempt.status === "COMPLETED") throw new Error("Already submitted");

  const answers = (attempt.answers as Record<string, { selectedOption: string; timeTaken: number }>) || {};
  let score = 0;
  let correct = 0;
  let wrong = 0;
  const topicBreakdown: Record<string, { correct: number; total: number }> = {};

  for (const tq of attempt.test.testQuestions) {
    const q = tq.question;
    const userAnswer = answers[q.id];
    const options = q.options as Array<{ id: string; isCorrect: boolean }>;
    const correctOption = options?.find((o) => o.isCorrect);

    const topicId = q.topicId || "general";
    if (!topicBreakdown[topicId]) topicBreakdown[topicId] = { correct: 0, total: 0 };
    topicBreakdown[topicId].total++;

    if (userAnswer?.selectedOption === correctOption?.id) {
      score += tq.marks;
      correct++;
      topicBreakdown[topicId].correct++;
    } else if (userAnswer?.selectedOption) {
      score -= attempt.test.negativeMarking * tq.marks;
      wrong++;
    }
  }

  const totalQuestions = attempt.test.testQuestions.length;
  const accuracy = totalQuestions > 0 ? (correct / totalQuestions) * 100 : 0;
  const percentage = (score / attempt.test.totalMarks) * 100;

  // Get rank
  const betterAttempts = await prisma.testAttempt.count({
    where: {
      testId: attempt.testId,
      status: "COMPLETED",
      score: { gt: score },
    },
  });
  const rank = betterAttempts + 1;

  const totalAttempts = await prisma.testAttempt.count({
    where: { testId: attempt.testId, status: "COMPLETED" },
  });
  const percentile = ((totalAttempts - rank + 1) / (totalAttempts + 1)) * 100;

  // Update attempt
  const updatedAttempt = await prisma.testAttempt.update({
    where: { id: attemptId },
    data: {
      status: "COMPLETED",
      submittedAt: new Date(),
      score,
      percentage,
      accuracy,
      rank,
      percentile,
    },
  });

  // Award XP
  const xpEarned = Math.floor(score * 2 + correct * 5);
  await prisma.user.update({
    where: { id: userId },
    data: { xpPoints: { increment: xpEarned } },
  });

  // Create analysis
  const weakTopics = Object.entries(topicBreakdown)
    .filter(([, v]) => v.correct / v.total < 0.5)
    .map(([k]) => k);
  const strongTopics = Object.entries(topicBreakdown)
    .filter(([, v]) => v.correct / v.total >= 0.8)
    .map(([k]) => k);

  await prisma.testAnalysis.create({
    data: {
      attemptId,
      weakAreas: weakTopics,
      strongAreas: strongTopics,
      suggestions: generateSuggestions(weakTopics, accuracy),
      topicBreakdown,
    },
  });

  return {
    score,
    percentage,
    accuracy,
    rank,
    percentile,
    correct,
    wrong,
    xpEarned,
    weakAreas: weakTopics,
    strongAreas: strongTopics,
  };
}

function generateSuggestions(weakTopics: string[], accuracy: number): string[] {
  const suggestions: string[] = [];
  if (accuracy < 50) suggestions.push("Focus on fundamentals before attempting more tests.");
  if (accuracy < 70) suggestions.push("Review your weak topics with detailed notes.");
  if (weakTopics.length > 0) suggestions.push(`Prioritize practice on: ${weakTopics.join(", ")}`);
  suggestions.push("Attempt daily challenges to improve consistency.");
  return suggestions;
}

// Export function to send notifications via socket
export function sendNotification(io: Server, userId: string, notification: Record<string, unknown>) {
  io.to(`user:${userId}`).emit("notification:new", notification);
}
