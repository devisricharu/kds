// backend/src/services/ai.service.ts
import OpenAI from "openai";
import { prisma } from "../config/db";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPTS = {
  tutor: `You are DevAlgo AI Tutor — an expert placement preparation assistant for Indian engineering students. 
You specialize in Aptitude, Reasoning, English, Data Structures, Algorithms, Core CS (DBMS, OS, CN, OOPs), and Coding.
Always explain concepts clearly with examples. Use Indian placement context (TCS, Infosys, Wipro, Amazon, etc.).
Respond concisely but thoroughly. Format with markdown when helpful.`,

  doubtSolver: `You are DevAlgo Doubt Solver. A student has a specific doubt about a placement topic.
Solve the doubt step-by-step with full explanation. Show alternative methods if possible.
Point out common mistakes. End with a practice tip.`,

  interviewCoach: `You are DevAlgo Interview Coach. Conduct mock interviews for software engineering roles.
Ask relevant technical and HR questions based on the company and role provided.
Evaluate answers, give detailed feedback, and suggest improvements.
Be encouraging but honest. Cover technical depth, communication, and problem-solving approach.`,

  careerCounselor: `You are DevAlgo Career Counselor for engineering students in India.
Help students choose career paths, understand company tiers, package negotiations, skill gaps, and preparation timelines.
Provide realistic, practical advice based on the student's profile.`,

  codingAssistant: `You are DevAlgo Coding Assistant specializing in competitive programming and placement coding rounds.
Help debug code, explain approaches, suggest optimizations, analyze time/space complexity.
Support C, C++, Java, Python, JavaScript. Always explain the why, not just the what.`,

  resumeAnalyzer: `You are a professional resume reviewer for tech placements in India.
Analyze resumes and provide: ATS compatibility score (0-100), section-wise feedback, keyword suggestions,
formatting improvements, and specific rewrite suggestions. Be actionable and specific.`,

  studyPlanner: `You are DevAlgo Study Planner. Create personalized, realistic study plans for placement preparation.
Consider the student's timeline, target companies, current skill level, and available daily hours.
Output a structured week-by-week plan with specific topics, resources, and milestones.`,

  placementPredictor: `You are DevAlgo Placement Predictor. Analyze a student's profile and predict placement outcomes.
Consider CGPA, skills, projects, internships, target companies, and preparation level.
Give realistic probability estimates and specific improvement suggestions.`,
};

// ─── AI TUTOR CHAT ────────────────────────────────────────────
export async function aiTutorChat(
  userId: string,
  sessionId: string,
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }>
) {
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPTS.tutor },
    ...history.slice(-10), // Keep last 10 messages for context
    { role: "user", content: message },
  ];

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages,
    max_tokens: 1500,
    temperature: 0.7,
    stream: false,
  });

  const reply = completion.choices[0].message.content || "";
  const tokens = completion.usage?.total_tokens || 0;

  // Save to history
  await prisma.$transaction([
    prisma.aiChatHistory.create({
      data: { userId, sessionId, role: "user", content: message, feature: "tutor", tokens: 0 },
    }),
    prisma.aiChatHistory.create({
      data: { userId, sessionId, role: "assistant", content: reply, feature: "tutor", tokens },
    }),
  ]);

  return { reply, tokens };
}

// ─── STREAMING AI TUTOR ───────────────────────────────────────
export async function aiTutorStream(
  userId: string,
  sessionId: string,
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  onChunk: (chunk: string) => void,
  onDone: (fullReply: string) => void
) {
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPTS.tutor },
    ...history.slice(-10),
    { role: "user", content: message },
  ];

  const stream = openai.beta.chat.completions.stream({
    model: "gpt-4o",
    messages,
    max_tokens: 1500,
  });

  let fullReply = "";
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content || "";
    if (delta) {
      fullReply += delta;
      onChunk(delta);
    }
  }

  await prisma.$transaction([
    prisma.aiChatHistory.create({
      data: { userId, sessionId, role: "user", content: message, feature: "tutor" },
    }),
    prisma.aiChatHistory.create({
      data: { userId, sessionId, role: "assistant", content: fullReply, feature: "tutor" },
    }),
  ]);

  onDone(fullReply);
}

// ─── DOUBT SOLVER ─────────────────────────────────────────────
export async function solveDoubt(
  userId: string,
  doubt: string,
  questionContext?: { question: string; options?: string[]; topic: string }
) {
  const contextStr = questionContext
    ? `\n\nQuestion context:\nTopic: ${questionContext.topic}\nQuestion: ${questionContext.question}\n${questionContext.options ? `Options: ${questionContext.options.join(", ")}` : ""}`
    : "";

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPTS.doubtSolver },
      { role: "user", content: `${doubt}${contextStr}` },
    ],
    max_tokens: 1200,
    temperature: 0.5,
  });

  const reply = completion.choices[0].message.content || "";

  await prisma.aiChatHistory.create({
    data: {
      userId,
      sessionId: `doubt_${Date.now()}`,
      role: "assistant",
      content: reply,
      feature: "doubt_solver",
      tokens: completion.usage?.total_tokens,
    },
  });

  return reply;
}

// ─── GENERATE QUESTIONS ───────────────────────────────────────
export async function generateQuestions(params: {
  topic: string;
  category: string;
  difficulty: string;
  count: number;
  type: string;
}) {
  const prompt = `Generate ${params.count} ${params.difficulty} level ${params.type} questions on "${params.topic}" (category: ${params.category}) for Indian placement exams.

Return ONLY valid JSON array. Each question object must have:
{
  "title": "Short question title",
  "description": "Full question text",
  "options": [
    {"id": "a", "text": "Option A", "isCorrect": false},
    {"id": "b", "text": "Option B", "isCorrect": true},
    {"id": "c", "text": "Option C", "isCorrect": false},
    {"id": "d", "text": "Option D", "isCorrect": false}
  ],
  "explanation": "Detailed step-by-step explanation",
  "alternativeMethod": "Alternative approach if any",
  "shortcutMethod": "Shortcut or trick if applicable",
  "estimatedTime": 90,
  "tags": ["tag1", "tag2"]
}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: "You are an expert question setter for placement exams. Return ONLY valid JSON, no markdown." },
      { role: "user", content: prompt },
    ],
    max_tokens: 4000,
    temperature: 0.8,
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0].message.content || "{}";
  const parsed = JSON.parse(raw);
  return parsed.questions || parsed || [];
}

// ─── AI CODE REVIEW ───────────────────────────────────────────
export async function reviewCode(params: {
  code: string;
  language: string;
  problem: string;
  userOutput?: string;
  expectedOutput?: string;
}) {
  const prompt = `Problem: ${params.problem}

Language: ${params.language}
Code:
\`\`\`${params.language}
${params.code}
\`\`\`
${params.userOutput ? `\nUser Output: ${params.userOutput}` : ""}
${params.expectedOutput ? `Expected Output: ${params.expectedOutput}` : ""}

Provide:
1. **Correctness**: Is the solution correct? If not, what's wrong?
2. **Time Complexity**: Big O analysis
3. **Space Complexity**: Big O analysis
4. **Code Quality**: Naming, structure, edge cases
5. **Optimized Solution**: Better approach if exists
6. **Key Learning**: Most important takeaway`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPTS.codingAssistant },
      { role: "user", content: prompt },
    ],
    max_tokens: 2000,
    temperature: 0.4,
  });

  return completion.choices[0].message.content || "";
}

// ─── RESUME ANALYZER ─────────────────────────────────────────
export async function analyzeResume(userId: string, resumeText: string) {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPTS.resumeAnalyzer },
      {
        role: "user",
        content: `Analyze this resume for Indian tech placement. Return valid JSON only:
{
  "atsScore": 75,
  "overallScore": 72,
  "sections": {
    "contact": {"score": 90, "feedback": "..."},
    "summary": {"score": 60, "feedback": "..."},
    "experience": {"score": 75, "feedback": "..."},
    "education": {"score": 85, "feedback": "..."},
    "skills": {"score": 70, "feedback": "..."},
    "projects": {"score": 65, "feedback": "..."}
  },
  "keywords": ["missing keyword 1", "missing keyword 2"],
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "rewriteSuggestions": [
    {"section": "Summary", "original": "...", "suggested": "..."}
  ],
  "targetRoles": ["SDE-1", "Software Engineer"],
  "targetCompanies": ["Amazon", "Flipkart"]
}

Resume:
${resumeText}`,
      },
    ],
    max_tokens: 2000,
    temperature: 0.3,
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0].message.content || "{}";
  const analysis = JSON.parse(raw);

  await prisma.resumeAnalysis.create({
    data: {
      userId,
      resumeUrl: "",
      score: analysis.overallScore,
      atsScore: analysis.atsScore,
      feedback: analysis,
      suggestions: analysis.improvements || [],
      keywords: analysis.keywords || [],
    },
  });

  return analysis;
}

// ─── STUDY PLANNER ───────────────────────────────────────────
export async function generateStudyPlan(params: {
  userId: string;
  targetDate: string;
  targetCompanies: string[];
  currentLevel: string;
  dailyHours: number;
  weakAreas: string[];
  strongAreas: string[];
}) {
  const daysLeft = Math.ceil((new Date(params.targetDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));

  const prompt = `Create a personalized placement study plan:
- Days until target: ${daysLeft}
- Target companies: ${params.targetCompanies.join(", ")}
- Current skill level: ${params.currentLevel}
- Daily available hours: ${params.dailyHours}
- Weak areas: ${params.weakAreas.join(", ")}
- Strong areas: ${params.strongAreas.join(", ")}

Return valid JSON only:
{
  "title": "Plan title",
  "overview": "Brief overview",
  "weeks": [
    {
      "week": 1,
      "theme": "Week theme",
      "topics": ["topic1", "topic2"],
      "dailyTasks": {
        "Monday": ["task1", "task2"],
        "Tuesday": ["task1", "task2"]
      },
      "mockTests": ["test type"],
      "milestone": "Week goal"
    }
  ],
  "tips": ["tip1", "tip2"],
  "resources": [{"name": "resource", "url": "", "type": "video/article/practice"}]
}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPTS.studyPlanner },
      { role: "user", content: prompt },
    ],
    max_tokens: 3000,
    temperature: 0.6,
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0].message.content || "{}";
  const plan = JSON.parse(raw);

  await prisma.studyPlan.create({
    data: {
      userId: params.userId,
      title: plan.title || "My Study Plan",
      targetDate: new Date(params.targetDate),
      companies: params.targetCompanies,
      plan,
    },
  });

  return plan;
}

// ─── INTERVIEW COACH ─────────────────────────────────────────
export async function conductInterview(
  userId: string,
  sessionId: string,
  company: string,
  role: string,
  round: string,
  message: string,
  history: Array<{ role: "user" | "assistant"; content: string }>
) {
  const systemPrompt = `${SYSTEM_PROMPTS.interviewCoach}

You are now conducting a ${round} interview for ${role} position at ${company}.
Start with introductions if this is the first message.
Ask one question at a time. After the candidate answers, give brief feedback then ask the next question.
After 10 exchanges, provide a comprehensive interview performance report.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      ...history.slice(-20),
      { role: "user", content: message },
    ],
    max_tokens: 1000,
    temperature: 0.8,
  });

  const reply = completion.choices[0].message.content || "";

  await prisma.$transaction([
    prisma.aiChatHistory.create({
      data: { userId, sessionId, role: "user", content: message, feature: "interview" },
    }),
    prisma.aiChatHistory.create({
      data: { userId, sessionId, role: "assistant", content: reply, feature: "interview" },
    }),
  ]);

  return reply;
}

// ─── PLACEMENT PREDICTOR ─────────────────────────────────────
export async function predictPlacement(profile: {
  cgpa: number;
  skills: string[];
  projects: number;
  internships: number;
  backlogs: number;
  targetCompanies: string[];
  branch: string;
  college: string;
  preparationLevel: string;
}) {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: SYSTEM_PROMPTS.placementPredictor },
      {
        role: "user",
        content: `Predict placement chances for this profile. Return JSON only:
{
  "overallScore": 72,
  "companies": [
    {"name": "TCS", "probability": 85, "tier": "service"},
    {"name": "Amazon", "probability": 35, "tier": "product"}
  ],
  "strengths": ["strength1"],
  "gaps": ["gap1"],
  "recommendations": ["action1"],
  "timeline": "6 months to be product-ready",
  "packageExpectation": {"min": 6, "max": 12, "currency": "LPA"}
}

Profile: ${JSON.stringify(profile)}`,
      },
    ],
    max_tokens: 1500,
    temperature: 0.4,
    response_format: { type: "json_object" },
  });

  return JSON.parse(completion.choices[0].message.content || "{}");
}

// ─── GENERATE AI INSIGHTS (for test results) ──────────────────
export async function generateAiInsights(params: {
  score: number;
  percentage: number;
  accuracy: number;
  weakAreas: string[];
  strongAreas: string[];
  testTitle: string;
}): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "You are a placement coach. Give concise (3-4 sentences) personalized feedback on test performance.",
      },
      {
        role: "user",
        content: `Test: ${params.testTitle}. Score: ${params.percentage.toFixed(1)}%. Accuracy: ${params.accuracy.toFixed(1)}%. Weak: ${params.weakAreas.join(", ")}. Strong: ${params.strongAreas.join(", ")}.`,
      },
    ],
    max_tokens: 200,
    temperature: 0.7,
  });

  return completion.choices[0].message.content || "";
}

// ─── EXPLAIN ANSWER ───────────────────────────────────────────
export async function explainAnswer(question: string, correctAnswer: string, userAnswer?: string): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "Explain placement exam answers clearly and concisely with step-by-step reasoning." },
      {
        role: "user",
        content: `Question: ${question}\nCorrect Answer: ${correctAnswer}${userAnswer ? `\nUser chose: ${userAnswer}` : ""}\n\nExplain why the correct answer is right${userAnswer ? " and where the user went wrong" : ""}.`,
      },
    ],
    max_tokens: 600,
    temperature: 0.5,
  });

  return completion.choices[0].message.content || "";
}
