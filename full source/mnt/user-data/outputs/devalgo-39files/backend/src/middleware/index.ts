// backend/src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db";
import { errorResponse } from "../utils/response";

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
  user?: { id: string; role: string; plan: string };
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(" ")[1] || req.cookies?.accessToken;
    if (!token) return errorResponse(res, 401, "Authentication required");

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; role: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true, plan: true, isActive: true, isBanned: true, planExpiresAt: true },
    });

    if (!user) return errorResponse(res, 401, "User not found");
    if (!user.isActive) return errorResponse(res, 403, "Account deactivated");
    if (user.isBanned) return errorResponse(res, 403, "Account banned");

    req.userId = user.id;
    req.userRole = user.role;
    req.user = { id: user.id, role: user.role, plan: user.plan };

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return errorResponse(res, 401, "Token expired");
    }
    return errorResponse(res, 401, "Invalid token");
  }
};

// Optional auth — doesn't fail if no token
export const optionalAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string; role: string };
      req.userId = decoded.userId;
      req.userRole = decoded.role;
    }
  } catch { /* ignore */ }
  next();
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/middleware/role.middleware.ts
import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth.middleware";
import { errorResponse } from "../utils/response";
import { prisma } from "../config/db";

const ROLE_HIERARCHY = { STUDENT: 1, PREMIUM_STUDENT: 2, MENTOR: 3, ADMIN: 4, SUPER_ADMIN: 5 };

export const requireRole = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.userRole) return errorResponse(res, 401, "Unauthorized");
    const userLevel = ROLE_HIERARCHY[req.userRole as keyof typeof ROLE_HIERARCHY] || 0;
    const requiredLevel = Math.min(...roles.map((r) => ROLE_HIERARCHY[r as keyof typeof ROLE_HIERARCHY] || 99));
    if (userLevel < requiredLevel) return errorResponse(res, 403, "Insufficient permissions");
    next();
  };
};

export const requirePremium = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { plan: true, planExpiresAt: true, role: true },
  });
  if (!user) return errorResponse(res, 401, "Unauthorized");

  const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const isPremium = user.plan !== "FREE" && (!user.planExpiresAt || user.planExpiresAt > new Date());

  if (!isAdmin && !isPremium) {
    return errorResponse(res, 403, "Premium subscription required. Upgrade to access this feature.");
  }
  next();
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/middleware/validate.middleware.ts
import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";
import { errorResponse } from "../utils/response";

export const validate = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse({ body: req.body, query: req.query, params: req.params });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.errors.map((e) => ({ field: e.path.join("."), message: e.message }));
        return res.status(422).json({ success: false, message: "Validation failed", errors });
      }
      next(error);
    }
  };
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/middleware/error.middleware.ts
import { Request, Response, NextFunction } from "express";

export const errorHandler = (err: Error & { statusCode?: number }, req: Request, res: Response, _next: NextFunction) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message);

  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === "production" && statusCode === 500
    ? "Internal server error"
    : err.message;

  res.status(statusCode).json({ success: false, message, stack: process.env.NODE_ENV === "development" ? err.stack : undefined });
};

// ─────────────────────────────────────────────────────────────────────────────

// backend/src/middleware/audit.middleware.ts
import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/db";

const AUDIT_METHODS = ["POST", "PUT", "PATCH", "DELETE"];
const SKIP_PATHS = ["/health", "/api/v1/auth/refresh"];

export const auditMiddleware = (req: Request & { userId?: string }, res: Response, next: NextFunction) => {
  if (!AUDIT_METHODS.includes(req.method) || SKIP_PATHS.some((p) => req.path.includes(p))) {
    return next();
  }

  const originalSend = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 400) {
      prisma.auditLog.create({
        data: {
          userId: req.userId,
          action: `${req.method}:${req.path}`,
          resource: req.path.split("/")[3] || "unknown",
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
          metadata: { statusCode: res.statusCode },
        },
      }).catch(() => {});
    }
    return originalSend(body);
  };
  next();
};
