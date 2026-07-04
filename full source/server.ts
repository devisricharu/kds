// backend/src/server.ts
import http from "http";
import { Server as SocketServer } from "socket.io";
import app from "./app";
import { registerSocketHandlers } from "./socket";
import { prisma } from "./config/db";

const PORT = process.env.PORT || 5000;

const httpServer = http.createServer(app);

// ─── Socket.io ───────────────────────────────────────────────
export const io = new SocketServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

registerSocketHandlers(io);

// ─── Startup ─────────────────────────────────────────────────
async function bootstrap() {
  try {
    await prisma.$connect();
    console.log("✅ Database connected");

    httpServer.listen(PORT, () => {
      console.log(`🚀 DevAlgo server running on port ${PORT}`);
      console.log(`📡 Socket.io ready`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received. Shutting down gracefully...");
  await prisma.$disconnect();
  httpServer.close(() => process.exit(0));
});

bootstrap();
