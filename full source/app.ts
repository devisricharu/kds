// backend/src/app.ts
import express, { Application, Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import compression from "compression";

// Routes
import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import questionRoutes from "./routes/question.routes";
import testRoutes from "./routes/test.routes";
import courseRoutes from "./routes/course.routes";
import companyRoutes from "./routes/company.routes";
import aiRoutes from "./routes/ai.routes";
import paymentRoutes from "./routes/payment.routes";
import certificateRoutes from "./routes/certificate.routes";
import leaderboardRoutes from "./routes/leaderboard.routes";
import notificationRoutes from "./routes/notification.routes";
import adminRoutes from "./routes/admin.routes";
import studyMaterialRoutes from "./routes/studyMaterial.routes";

// Middleware
import { auditMiddleware } from "./middleware/audit.middleware";
import { errorHandler } from "./middleware/error.middleware";

const app: Application = express();

// ─── Security ───────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
}));

// ─── Rate Limiting ───────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: { success: false, message: "Too many requests. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: "Too many auth attempts. Please try again later." },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, message: "AI request limit reached. Please wait." },
});

app.use(globalLimiter);
app.use(compression());
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
app.use(auditMiddleware);

// ─── Health Check ────────────────────────────────────────────
app.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    version: process.env.APP_VERSION || "1.0.0",
  });
});

// ─── API Routes ──────────────────────────────────────────────
app.use("/api/v1/auth", authLimiter, authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/questions", questionRoutes);
app.use("/api/v1/tests", testRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/companies", companyRoutes);
app.use("/api/v1/ai", aiLimiter, aiRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/certificates", certificateRoutes);
app.use("/api/v1/leaderboard", leaderboardRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/materials", studyMaterialRoutes);

// ─── 404 Handler ─────────────────────────────────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// ─── Global Error Handler ────────────────────────────────────
app.use(errorHandler);

export default app;
