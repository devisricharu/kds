// backend/prisma/seed.ts
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding DevAlgo database...");

  // ─── ACHIEVEMENTS ──────────────────────────────────────────
  const achievements = [
    { name: "First Steps", description: "Complete your first test", icon: "🎯", category: "tests", xpReward: 100, condition: { type: "tests_taken", threshold: 1 } },
    { name: "Test Enthusiast", description: "Complete 10 tests", icon: "📝", category: "tests", xpReward: 250, condition: { type: "tests_taken", threshold: 10 } },
    { name: "Test Master", description: "Complete 50 tests", icon: "🏆", category: "tests", xpReward: 500, condition: { type: "tests_taken", threshold: 50 } },
    { name: "Century Club", description: "Complete 100 tests", icon: "💯", category: "tests", xpReward: 1000, condition: { type: "tests_taken", threshold: 100 } },
    { name: "Week Warrior", description: "Maintain a 7-day streak", icon: "🔥", category: "streak", xpReward: 200, condition: { type: "streak", threshold: 7 } },
    { name: "Streak Master", description: "Maintain a 30-day streak", icon: "⚡", category: "streak", xpReward: 750, condition: { type: "streak", threshold: 30 } },
    { name: "Iron Streak", description: "Maintain a 100-day streak", icon: "💎", category: "streak", xpReward: 2000, condition: { type: "streak", threshold: 100 } },
    { name: "Point Collector", description: "Earn 1000 XP", icon: "⭐", category: "xp", xpReward: 50, condition: { type: "xp_points", threshold: 1000 } },
    { name: "XP Hunter", description: "Earn 10,000 XP", icon: "🌟", category: "xp", xpReward: 500, condition: { type: "xp_points", threshold: 10000 } },
    { name: "Perfect Score", description: "Get 100% in a test", icon: "🎖️", category: "performance", xpReward: 300, condition: { type: "perfect_score", threshold: 1 } },
    { name: "Accuracy King", description: "Maintain 90% accuracy across 20 tests", icon: "🎯", category: "performance", xpReward: 500, condition: { type: "accuracy", threshold: 90 } },
    { name: "Rising Star", description: "Reach Level 5", icon: "🚀", category: "level", xpReward: 200, condition: { type: "level", threshold: 5 } },
    { name: "Expert", description: "Reach Level 10", icon: "🏅", category: "level", xpReward: 500, condition: { type: "level", threshold: 10 } },
    { name: "Legend", description: "Reach Level 20", icon: "👑", category: "level", xpReward: 2000, condition: { type: "level", threshold: 20 } },
  ];

  for (const a of achievements) {
    await prisma.achievement.upsert({
      where: { name: a.name },
      create: a,
      update: a,
    });
  }
  console.log(`✅ Seeded ${achievements.length} achievements`);

  // ─── BADGES ───────────────────────────────────────────────
  const badges = [
    { name: "Newcomer", description: "Welcome to DevAlgo!", icon: "👋", color: "#6366f1", xpReward: 50, condition: { type: "first_test", threshold: 1 } },
    { name: "Consistent", description: "7-day streak achieved", icon: "🔥", color: "#f97316", xpReward: 100, condition: { type: "streak", threshold: 7 } },
    { name: "Dedicated", description: "30-day streak achieved", icon: "⚡", color: "#eab308", xpReward: 300, condition: { type: "streak", threshold: 30 } },
    { name: "Scholar", description: "Reached 5000 XP", icon: "📚", color: "#22c55e", xpReward: 100, condition: { type: "xp", threshold: 5000 } },
    { name: "Champion", description: "Reached 25000 XP", icon: "🏆", color: "#f59e0b", xpReward: 500, condition: { type: "xp", threshold: 25000 } },
    { name: "Level 5", description: "Reached Level 5", icon: "⭐", color: "#8b5cf6", xpReward: 150, condition: { type: "level", threshold: 5 } },
    { name: "Level 10", description: "Reached Level 10", icon: "🌟", color: "#6366f1", xpReward: 400, condition: { type: "level", threshold: 10 } },
  ];

  for (const b of badges) {
    await prisma.badge.upsert({
      where: { name: b.name },
      create: b,
      update: b,
    });
  }
  console.log(`✅ Seeded ${badges.length} badges`);

  // ─── COMPANIES ────────────────────────────────────────────
  const companies = [
    {
      name: "TCS", slug: "tcs", description: "Tata Consultancy Services",
      website: "https://www.tcs.com",
      hiringProcess: "TCS conducts NQT (National Qualifier Test) for hiring freshers. The process includes Cognitive Assessment, Programming Test, and HR Interview.",
      examPattern: {
        sections: ["Numerical Ability", "Verbal Ability", "Reasoning", "Programming Logic"],
        duration: 120, totalQuestions: 100, negativeMarking: false,
      },
      packages: { min: 3.36, max: 7, currency: "LPA" },
      locations: ["Bangalore", "Hyderabad", "Chennai", "Mumbai", "Pune"],
    },
    {
      name: "Infosys", slug: "infosys", description: "Infosys Limited",
      website: "https://www.infosys.com",
      hiringProcess: "Infosys conducts InfyTQ or campus drives. Process: Aptitude Test → Verbal Test → Puzzle Test → HR Interview.",
      examPattern: {
        sections: ["Quantitative Aptitude", "Logical Reasoning", "Verbal English", "Puzzles"],
        duration: 95, totalQuestions: 80, negativeMarking: false,
      },
      packages: { min: 3.6, max: 8, currency: "LPA" },
      locations: ["Bangalore", "Pune", "Hyderabad", "Chennai"],
    },
    {
      name: "Wipro", slug: "wipro", description: "Wipro Limited",
      website: "https://www.wipro.com",
      hiringProcess: "Wipro Elite NTH (National Talent Hunt). Process: Online Test → Technical Interview → HR Interview.",
      examPattern: {
        sections: ["Aptitude", "Written Communication", "Online Programming Test"],
        duration: 120, totalQuestions: 95, negativeMarking: false,
      },
      packages: { min: 3.5, max: 6.5, currency: "LPA" },
      locations: ["Bangalore", "Hyderabad", "Chennai", "Pune"],
    },
    {
      name: "Amazon", slug: "amazon", description: "Amazon India",
      website: "https://www.amazon.jobs",
      hiringProcess: "Amazon campus hiring: Online Assessment → Technical Interviews (2-3 rounds) → Bar Raiser → HR.",
      examPattern: {
        sections: ["Coding (2 problems)", "Work Simulation", "Leadership Principles"],
        duration: 105, totalQuestions: null, negativeMarking: false,
      },
      packages: { min: 24, max: 45, currency: "LPA" },
      locations: ["Bangalore", "Hyderabad", "Chennai"],
    },
    {
      name: "Microsoft", slug: "microsoft", description: "Microsoft India",
      website: "https://careers.microsoft.com",
      hiringProcess: "Microsoft: Resume Screening → Online Coding Test → 3-4 Technical Interviews → HR.",
      examPattern: {
        sections: ["DSA Problems", "System Design", "CS Fundamentals"],
        duration: 90, totalQuestions: null, negativeMarking: false,
      },
      packages: { min: 28, max: 50, currency: "LPA" },
      locations: ["Hyderabad", "Bangalore", "Noida"],
    },
    {
      name: "Google", slug: "google", description: "Google India",
      website: "https://careers.google.com",
      hiringProcess: "Google: Resume → Phone Screen → 4-5 Onsite Interviews (Coding + System Design + Behavioral).",
      examPattern: {
        sections: ["Algorithms & DS", "System Design", "Googleyness"],
        duration: 240, totalQuestions: null, negativeMarking: false,
      },
      packages: { min: 40, max: 80, currency: "LPA" },
      locations: ["Bangalore", "Hyderabad"],
    },
    {
      name: "Cognizant", slug: "cognizant", description: "Cognizant Technology Solutions",
      hiringProcess: "GenC/GenC Pro exam → Technical Interview → HR Interview.",
      examPattern: {
        sections: ["Quantitative Aptitude", "Reasoning", "Verbal", "Coding"],
        duration: 100, totalQuestions: 90, negativeMarking: false,
      },
      packages: { min: 4, max: 8, currency: "LPA" },
      locations: ["Bangalore", "Chennai", "Hyderabad", "Pune", "Kolkata"],
    },
    {
      name: "Accenture", slug: "accenture", description: "Accenture India",
      hiringProcess: "Accenture: Cognitive Assessment → Technical Assessment → Communication Test → Interview.",
      examPattern: {
        sections: ["Cognitive Ability", "Technical Assessment", "Communication"],
        duration: 90, totalQuestions: 75, negativeMarking: false,
      },
      packages: { min: 4.5, max: 9, currency: "LPA" },
      locations: ["Bangalore", "Hyderabad", "Pune", "Mumbai", "Chennai"],
    },
  ];

  for (const c of companies) {
    await prisma.company.upsert({
      where: { slug: c.slug },
      create: c,
      update: c,
    });
  }
  console.log(`✅ Seeded ${companies.length} companies`);

  // ─── LEADERBOARDS ─────────────────────────────────────────
  const leaderboards = [
    { name: "Global Leaderboard", type: "global" },
    { name: "Weekly Leaderboard", type: "weekly" },
    { name: "Monthly Leaderboard", type: "monthly" },
  ];

  for (const lb of leaderboards) {
    await prisma.leaderboard.upsert({
      where: { name: lb.name },
      create: lb,
      update: lb,
    });
  }
  console.log(`✅ Seeded ${leaderboards.length} leaderboards`);

  // ─── SAMPLE APTITUDE QUESTIONS ────────────────────────────
  const tcsCompany = await prisma.company.findFirst({ where: { slug: "tcs" } });

  const sampleQuestions = [
    {
      title: "Pipe filling problem",
      description: "Pipe A can fill a tank in 6 hours and Pipe B can fill it in 12 hours. If both pipes are opened together, in how many hours will the tank be filled?",
      type: "MCQ" as const,
      category: "APTITUDE" as const,
      difficulty: "EASY" as const,
      options: [
        { id: "a", text: "3 hours", isCorrect: false },
        { id: "b", text: "4 hours", isCorrect: true },
        { id: "c", text: "5 hours", isCorrect: false },
        { id: "d", text: "6 hours", isCorrect: false },
      ],
      explanation: "Combined rate = 1/6 + 1/12 = 2/12 + 1/12 = 3/12 = 1/4. So tank fills in 4 hours.",
      alternativeMethod: "LCM method: LCM(6,12) = 12. A fills 2 units/hr, B fills 1 unit/hr. Together = 3 units/hr. 12/3 = 4 hours.",
      shortcutMethod: "When two pipes fill in A and B hours: Time = AB/(A+B) = (6×12)/(6+12) = 72/18 = 4 hours",
      estimatedTime: 60,
      tags: ["pipes", "cisterns", "time-work"],
      companyId: tcsCompany?.id,
    },
    {
      title: "Profit and Loss",
      description: "A shopkeeper buys a TV for ₹15,000 and sells it for ₹18,000. What is the profit percentage?",
      type: "MCQ" as const,
      category: "APTITUDE" as const,
      difficulty: "EASY" as const,
      options: [
        { id: "a", text: "15%", isCorrect: false },
        { id: "b", text: "18%", isCorrect: false },
        { id: "c", text: "20%", isCorrect: true },
        { id: "d", text: "25%", isCorrect: false },
      ],
      explanation: "Profit = 18000 - 15000 = 3000. Profit% = (3000/15000) × 100 = 20%",
      shortcutMethod: "Profit% = (Profit/CP) × 100 = (3000/15000) × 100 = 20%",
      estimatedTime: 45,
      tags: ["profit", "loss", "percentage"],
    },
    {
      title: "Time Speed Distance",
      description: "A train travels 360 km in 4 hours. What is its average speed in m/s?",
      type: "MCQ" as const,
      category: "APTITUDE" as const,
      difficulty: "EASY" as const,
      options: [
        { id: "a", text: "20 m/s", isCorrect: false },
        { id: "b", text: "25 m/s", isCorrect: true },
        { id: "c", text: "30 m/s", isCorrect: false },
        { id: "d", text: "35 m/s", isCorrect: false },
      ],
      explanation: "Speed = 360/4 = 90 km/h. Convert to m/s: 90 × (5/18) = 25 m/s",
      shortcutMethod: "To convert km/h to m/s, multiply by 5/18. 90 × 5/18 = 25 m/s",
      estimatedTime: 60,
      tags: ["speed", "distance", "time"],
    },
  ];

  for (const q of sampleQuestions) {
    await prisma.question.create({ data: q });
  }
  console.log(`✅ Seeded ${sampleQuestions.length} sample questions`);

  // ─── DAILY CHALLENGE ──────────────────────────────────────
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  await prisma.dailyChallenge.upsert({
    where: { date: today },
    create: { date: today, xpReward: 75 },
    update: {},
  });
  console.log("✅ Seeded today's daily challenge");

  // ─── COUPON CODES ─────────────────────────────────────────
  const coupons = [
    { code: "WELCOME50", discountType: "percentage", discountValue: 50, maxUses: 1000, validUntil: new Date("2025-12-31") },
    { code: "STUDENT30", discountType: "percentage", discountValue: 30, maxUses: 500, validUntil: new Date("2025-12-31") },
    { code: "FLAT200", discountType: "flat", discountValue: 200, maxUses: 200, validUntil: new Date("2025-12-31") },
  ];

  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      create: c,
      update: c,
    });
  }
  console.log(`✅ Seeded ${coupons.length} coupon codes`);

  console.log("\n🎉 Seeding complete! DevAlgo is ready.\n");
}

main()
  .catch((e) => { console.error("Seed failed:", e); process.exit(1); })
  .finally(() => prisma.$disconnect());
