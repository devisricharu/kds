# DevAlgo AI Placement Ecosystem — Complete Project Architecture

## Directory Structure

```
devalgo/
├── frontend/                          # Next.js 15 App
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── sign-in/page.tsx
│   │   │   ├── sign-up/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   └── verify-email/page.tsx
│   │   ├── (public)/
│   │   │   ├── page.tsx               # Landing page
│   │   │   ├── about/page.tsx
│   │   │   ├── pricing/page.tsx
│   │   │   └── contact/page.tsx
│   │   ├── (student)/
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── aptitude/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [topic]/page.tsx
│   │   │   ├── reasoning/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [topic]/page.tsx
│   │   │   ├── english/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [topic]/page.tsx
│   │   │   ├── programming/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [language]/page.tsx
│   │   │   ├── dsa/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [topic]/page.tsx
│   │   │   ├── core-cs/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [subject]/page.tsx
│   │   │   ├── companies/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [slug]/page.tsx
│   │   │   ├── mock-tests/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── [testId]/page.tsx
│   │   │   │   └── [testId]/result/page.tsx
│   │   │   ├── question-bank/page.tsx
│   │   │   ├── ai-tutor/page.tsx
│   │   │   ├── study-planner/page.tsx
│   │   │   ├── live-classes/page.tsx
│   │   │   ├── leaderboard/page.tsx
│   │   │   ├── certificates/page.tsx
│   │   │   ├── profile/page.tsx
│   │   │   └── settings/page.tsx
│   │   ├── (admin)/
│   │   │   ├── admin/
│   │   │   │   ├── dashboard/page.tsx
│   │   │   │   ├── users/page.tsx
│   │   │   │   ├── questions/page.tsx
│   │   │   │   ├── tests/page.tsx
│   │   │   │   ├── courses/page.tsx
│   │   │   │   ├── payments/page.tsx
│   │   │   │   ├── analytics/page.tsx
│   │   │   │   └── notifications/page.tsx
│   │   ├── api/
│   │   │   └── [...all routes proxied to backend]
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                        # ShadCN components
│   │   ├── layout/
│   │   │   ├── Navbar.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── Footer.tsx
│   │   ├── home/
│   │   │   ├── HeroSection.tsx
│   │   │   ├── StatsCounter.tsx
│   │   │   ├── FeaturedCourses.tsx
│   │   │   ├── Testimonials.tsx
│   │   │   ├── CompanyLogos.tsx
│   │   │   ├── LiveLeaderboard.tsx
│   │   │   └── AiTutorPreview.tsx
│   │   ├── dashboard/
│   │   │   ├── PlacementScore.tsx
│   │   │   ├── ProgressCharts.tsx
│   │   │   ├── WeakAreas.tsx
│   │   │   ├── StreakCalendar.tsx
│   │   │   └── RecommendedTopics.tsx
│   │   ├── test/
│   │   │   ├── TestEngine.tsx
│   │   │   ├── Timer.tsx
│   │   │   ├── QuestionPanel.tsx
│   │   │   ├── NavigationPanel.tsx
│   │   │   └── ResultCard.tsx
│   │   ├── coding/
│   │   │   ├── CodeEditor.tsx
│   │   │   └── TestCasePanel.tsx
│   │   └── ai/
│   │       ├── AiChat.tsx
│   │       ├── AiDoubtSolver.tsx
│   │       └── AiInterviewCoach.tsx
│   ├── lib/
│   │   ├── api.ts
│   │   ├── auth.ts
│   │   ├── socket.ts
│   │   └── utils.ts
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useSocket.ts
│   │   ├── useTimer.ts
│   │   └── useLeaderboard.ts
│   ├── store/
│   │   ├── authStore.ts
│   │   ├── testStore.ts
│   │   └── notificationStore.ts
│   ├── types/
│   │   └── index.ts
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   └── package.json
│
├── backend/                           # Node.js + Express
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── server.ts                  # Entry point
│   │   ├── app.ts                     # Express setup
│   │   ├── socket.ts                  # Socket.io setup
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── user.routes.ts
│   │   │   ├── question.routes.ts
│   │   │   ├── test.routes.ts
│   │   │   ├── course.routes.ts
│   │   │   ├── company.routes.ts
│   │   │   ├── ai.routes.ts
│   │   │   ├── payment.routes.ts
│   │   │   ├── certificate.routes.ts
│   │   │   ├── leaderboard.routes.ts
│   │   │   ├── notification.routes.ts
│   │   │   └── admin.routes.ts
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts
│   │   │   ├── user.controller.ts
│   │   │   ├── question.controller.ts
│   │   │   ├── test.controller.ts
│   │   │   ├── ai.controller.ts
│   │   │   ├── payment.controller.ts
│   │   │   └── admin.controller.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts
│   │   │   ├── role.middleware.ts
│   │   │   ├── rateLimit.middleware.ts
│   │   │   ├── validate.middleware.ts
│   │   │   └── audit.middleware.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── ai.service.ts
│   │   │   ├── payment.service.ts
│   │   │   ├── certificate.service.ts
│   │   │   ├── email.service.ts
│   │   │   ├── sms.service.ts
│   │   │   ├── gamification.service.ts
│   │   │   ├── leaderboard.service.ts
│   │   │   └── analytics.service.ts
│   │   ├── utils/
│   │   │   ├── jwt.ts
│   │   │   ├── encryption.ts
│   │   │   ├── otp.ts
│   │   │   └── response.ts
│   │   └── config/
│   │       ├── db.ts
│   │       ├── redis.ts
│   │       ├── cloudinary.ts
│   │       └── env.ts
│   ├── package.json
│   └── tsconfig.json
│
└── docs/
    ├── API.md
    ├── DEPLOYMENT.md
    └── ARCHITECTURE.md
```
