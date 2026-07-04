// backend/src/services/gamification.service.ts
import { prisma } from "../config/db";
import { sendNotification } from "../socket";
import { io } from "../server";

const XP_THRESHOLDS = [
  0, 100, 300, 600, 1000, 1500, 2200, 3000, 4000, 5000,
  6500, 8000, 10000, 12500, 15000, 18000, 21000, 25000, 30000, 40000,
];

// ─── AWARD XP ─────────────────────────────────────────────────
export async function awardXp(userId: string, xp: number, reason: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xpPoints: true, level: true },
  });
  if (!user) return;

  const newXp = user.xpPoints + xp;
  const newLevel = calculateLevel(newXp);
  const leveledUp = newLevel > user.level;

  await prisma.user.update({
    where: { id: userId },
    data: { xpPoints: newXp, level: newLevel },
  });

  // Notify user
  sendNotification(io, userId, {
    type: "xp_earned",
    title: `+${xp} XP`,
    message: `Earned for ${formatReason(reason)}`,
    xp,
    totalXp: newXp,
    level: newLevel,
  });

  if (leveledUp) {
    sendNotification(io, userId, {
      type: "level_up",
      title: "Level Up! 🎉",
      message: `You reached Level ${newLevel}!`,
      level: newLevel,
    });

    await prisma.notification.create({
      data: {
        userId,
        type: "IN_APP",
        title: "Level Up! 🎉",
        message: `Congratulations! You've reached Level ${newLevel}!`,
        data: { level: newLevel, xp: newXp },
      },
    });
  }

  return { newXp, newLevel, leveledUp, xpEarned: xp };
}

// ─── CHECK AND AWARD ACHIEVEMENTS ─────────────────────────────
export async function checkAchievements(userId: string) {
  const [user, allAchievements, userAchievements] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        xpPoints: true, level: true, streak: true, longestStreak: true,
        _count: { select: { testAttempts: true, certificates: true } },
      },
      include: {
        _count: { select: { testAttempts: true } },
        testAttempts: {
          where: { status: "COMPLETED" },
          select: { accuracy: true, score: true, percentage: true },
          take: 100,
        },
      } as never,
    }),
    prisma.achievement.findMany(),
    prisma.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true, completedAt: true },
    }),
  ]);

  if (!user) return;

  const completedIds = new Set(
    userAchievements.filter((a) => a.completedAt).map((a) => a.achievementId)
  );

  const totalTests = (user as Record<string, unknown> & { _count: { testAttempts: number } })._count.testAttempts;
  const attempts = (user as Record<string, unknown> & { testAttempts: Array<{ accuracy: number; percentage: number }> }).testAttempts || [];
  const avgAccuracy = attempts.length
    ? attempts.reduce((sum: number, a: { accuracy: number }) => sum + (a.accuracy || 0), 0) / attempts.length
    : 0;
  const perfectScores = attempts.filter((a: { percentage: number }) => a.percentage === 100).length;

  for (const achievement of allAchievements) {
    if (completedIds.has(achievement.id)) continue;

    const condition = achievement.condition as { type: string; threshold: number };
    let progress = 0;
    let completed = false;

    switch (condition.type) {
      case "tests_taken":
        progress = Math.min(100, (totalTests / condition.threshold) * 100);
        completed = totalTests >= condition.threshold;
        break;
      case "streak":
        progress = Math.min(100, ((user.streak || 0) / condition.threshold) * 100);
        completed = (user.streak || 0) >= condition.threshold;
        break;
      case "xp_points":
        progress = Math.min(100, (user.xpPoints / condition.threshold) * 100);
        completed = user.xpPoints >= condition.threshold;
        break;
      case "perfect_score":
        progress = Math.min(100, (perfectScores / condition.threshold) * 100);
        completed = perfectScores >= condition.threshold;
        break;
      case "accuracy":
        progress = Math.min(100, (avgAccuracy / condition.threshold) * 100);
        completed = avgAccuracy >= condition.threshold;
        break;
      case "level":
        progress = Math.min(100, (user.level / condition.threshold) * 100);
        completed = user.level >= condition.threshold;
        break;
    }

    const existing = userAchievements.find((ua) => ua.achievementId === achievement.id);
    if (existing) {
      if (completed && !existing.completedAt) {
        await prisma.userAchievement.updateMany({
          where: { userId, achievementId: achievement.id },
          data: { progress: 100, completedAt: new Date() },
        });
        await onAchievementUnlocked(userId, achievement);
      } else {
        await prisma.userAchievement.updateMany({
          where: { userId, achievementId: achievement.id },
          data: { progress },
        });
      }
    } else {
      await prisma.userAchievement.create({
        data: {
          userId,
          achievementId: achievement.id,
          progress,
          completedAt: completed ? new Date() : null,
        },
      });
      if (completed) await onAchievementUnlocked(userId, achievement);
    }
  }
}

// ─── CHECK AND AWARD BADGES ───────────────────────────────────
export async function checkBadges(userId: string) {
  const [allBadges, userBadges] = await Promise.all([
    prisma.badge.findMany(),
    prisma.userBadge.findMany({ where: { userId }, select: { badgeId: true } }),
  ]);

  const earnedBadgeIds = new Set(userBadges.map((b) => b.badgeId));
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xpPoints: true, level: true, streak: true },
    include: {
      _count: { select: { testAttempts: true, certificates: true } },
    } as never,
  });

  if (!user) return;

  for (const badge of allBadges) {
    if (earnedBadgeIds.has(badge.id)) continue;

    const condition = badge.condition as { type: string; threshold: number };
    let earned = false;

    switch (condition.type) {
      case "first_test": earned = (user as Record<string, unknown> & { _count: { testAttempts: number } })._count.testAttempts >= 1; break;
      case "streak": earned = (user.streak || 0) >= condition.threshold; break;
      case "xp": earned = user.xpPoints >= condition.threshold; break;
      case "level": earned = user.level >= condition.threshold; break;
    }

    if (earned) {
      await prisma.userBadge.create({ data: { userId, badgeId: badge.id } });
      if (badge.xpReward > 0) {
        await awardXp(userId, badge.xpReward, "badge_earned");
      }
      sendNotification(io, userId, {
        type: "badge_earned",
        title: "Badge Unlocked! 🏅",
        message: `You earned the "${badge.name}" badge!`,
        badge: { name: badge.name, icon: badge.icon, color: badge.color },
      });
    }
  }
}

// ─── UPDATE DAILY CHALLENGE ───────────────────────────────────
export async function completeDailyChallenge(userId: string, challengeId: string, isCorrect: boolean) {
  const challenge = await prisma.dailyChallenge.findUnique({ where: { id: challengeId } });
  if (!challenge) return;

  await prisma.dailyChallengeAttempt.upsert({
    where: { userId_challengeId: { userId, challengeId } },
    create: { userId, challengeId, isCorrect, completedAt: isCorrect ? new Date() : null },
    update: { isCorrect, completedAt: isCorrect ? new Date() : null },
  });

  if (isCorrect) {
    await prisma.dailyChallenge.update({
      where: { id: challengeId },
      data: { totalSolved: { increment: 1 } },
    });
    await awardXp(userId, challenge.xpReward, "daily_challenge");
    await checkAchievements(userId);
  }
}

// ─── GET USER STATS ───────────────────────────────────────────
export async function getUserStats(userId: string) {
  const [user, testAttempts, achievements, badges] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        xpPoints: true, level: true, streak: true, longestStreak: true, placementScore: true,
      },
    }),
    prisma.testAttempt.findMany({
      where: { userId, status: "COMPLETED" },
      select: { score: true, percentage: true, accuracy: true, submittedAt: true },
      orderBy: { submittedAt: "desc" },
      take: 30,
    }),
    prisma.userAchievement.count({ where: { userId, completedAt: { not: null } } }),
    prisma.userBadge.count({ where: { userId } }),
  ]);

  const avgAccuracy = testAttempts.length
    ? testAttempts.reduce((s, a) => s + (a.accuracy || 0), 0) / testAttempts.length
    : 0;
  const avgScore = testAttempts.length
    ? testAttempts.reduce((s, a) => s + (a.percentage || 0), 0) / testAttempts.length
    : 0;

  const xpForCurrentLevel = XP_THRESHOLDS[user?.level || 1] || 0;
  const xpForNextLevel = XP_THRESHOLDS[(user?.level || 1) + 1] || XP_THRESHOLDS[XP_THRESHOLDS.length - 1];
  const levelProgress = xpForNextLevel > xpForCurrentLevel
    ? (((user?.xpPoints || 0) - xpForCurrentLevel) / (xpForNextLevel - xpForCurrentLevel)) * 100
    : 100;

  return {
    xpPoints: user?.xpPoints || 0,
    level: user?.level || 1,
    levelProgress: Math.min(100, levelProgress),
    xpToNextLevel: Math.max(0, xpForNextLevel - (user?.xpPoints || 0)),
    streak: user?.streak || 0,
    longestStreak: user?.longestStreak || 0,
    placementScore: user?.placementScore || 0,
    testsTaken: testAttempts.length,
    avgAccuracy: Math.round(avgAccuracy),
    avgScore: Math.round(avgScore),
    achievementsUnlocked: achievements,
    badgesEarned: badges,
  };
}

// ─── HELPERS ──────────────────────────────────────────────────
function calculateLevel(xp: number): number {
  for (let i = XP_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= XP_THRESHOLDS[i]) return i + 1;
  }
  return 1;
}

function formatReason(reason: string): string {
  const map: Record<string, string> = {
    test_completion: "completing a test",
    daily_challenge: "daily challenge",
    badge_earned: "earning a badge",
    streak: "maintaining streak",
    course_completion: "completing a course",
  };
  return map[reason] || reason;
}

async function onAchievementUnlocked(userId: string, achievement: { name: string; icon: string; xpReward: number }) {
  if (achievement.xpReward > 0) {
    await awardXp(userId, achievement.xpReward, "achievement");
  }

  sendNotification(io, userId, {
    type: "achievement_unlocked",
    title: "Achievement Unlocked! 🏆",
    message: `You unlocked "${achievement.name}"!`,
    achievement: { name: achievement.name, icon: achievement.icon },
  });

  await prisma.notification.create({
    data: {
      userId,
      type: "IN_APP",
      title: "Achievement Unlocked! 🏆",
      message: `You unlocked "${achievement.name}"!`,
      data: { achievement: achievement.name },
    },
  });
}
