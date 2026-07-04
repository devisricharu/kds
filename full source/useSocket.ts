// frontend/hooks/useSocket.ts
import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

let globalSocket: Socket | null = null;

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) return;

    if (!globalSocket || !globalSocket.connected) {
      globalSocket = io(process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000", {
        auth: { token },
        transports: ["websocket"],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });
    }

    setSocket(globalSocket);

    return () => {
      // Don't disconnect on unmount — keep global connection
    };
  }, []);

  return socket;
}

// ─── LEADERBOARD HOOK ─────────────────────────────────────────
// frontend/hooks/useLeaderboard.ts
import { useEffect, useState } from "react";
import { useSocket } from "./useSocket";

interface LeaderboardEntry {
  rank: number;
  userId: string;
  score: number;
  xpPoints: number;
  accuracy: number;
  user: {
    firstName: string; lastName: string; avatar: string; level: number; college: string;
  };
}

export function useLeaderboard(type: "global" | "weekly" | "monthly" = "global") {
  const socket = useSocket();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!socket) return;

    socket.emit("leaderboard:subscribe", type);

    socket.on("leaderboard:data", (data: LeaderboardEntry[]) => {
      setEntries(data);
      setLoading(false);
    });

    socket.on("leaderboard:update", (data: LeaderboardEntry[]) => {
      setEntries(data);
    });

    return () => {
      socket.emit("leaderboard:unsubscribe", type);
      socket.off("leaderboard:data");
      socket.off("leaderboard:update");
    };
  }, [socket, type]);

  return { entries, loading };
}

// ─── AUTH STORE ───────────────────────────────────────────────
// frontend/store/authStore.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "@/lib/api";

interface User {
  id: string; email: string; firstName: string; lastName: string;
  avatar: string; role: string; plan: string; xpPoints: number;
  level: number; streak: number; emailVerified: boolean;
}

interface AuthStore {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isLoading: false,

      setUser: (user) => set({ user }),
      setToken: (accessToken) => {
        set({ accessToken });
        if (accessToken) localStorage.setItem("accessToken", accessToken);
        else localStorage.removeItem("accessToken");
      },

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const res = await api.post("/auth/login", { email, password });
          const { user, accessToken } = res.data.data;
          set({ user, accessToken, isLoading: false });
          localStorage.setItem("accessToken", accessToken);
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        try {
          await api.post("/auth/logout");
        } finally {
          set({ user: null, accessToken: null });
          localStorage.removeItem("accessToken");
          window.location.href = "/sign-in";
        }
      },

      refreshUser: async () => {
        try {
          const res = await api.get("/users/me");
          set({ user: res.data.data });
        } catch { /* ignore */ }
      },
    }),
    {
      name: "devalgo-auth",
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken }),
    }
  )
);

export const useAuth = () => {
  const store = useAuthStore();
  return {
    user: store.user,
    isAuthenticated: !!store.user,
    isLoading: store.isLoading,
    login: store.login,
    logout: store.logout,
    refreshUser: store.refreshUser,
  };
};

// ─── NOTIFICATION STORE ───────────────────────────────────────
// frontend/store/notificationStore.ts
import { create } from "zustand";
import { useSocket } from "@/hooks/useSocket";
import { useEffect } from "react";

interface Notification {
  id: string; type: string; title: string; message: string;
  data?: Record<string, unknown>; isRead: boolean; createdAt: string;
}

interface NotificationStore {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (n: Notification) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  setNotifications: (ns: Notification[]) => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  notifications: [],
  unreadCount: 0,

  addNotification: (n) =>
    set((state) => ({
      notifications: [n, ...state.notifications],
      unreadCount: state.unreadCount + 1,
    })),

  markRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) => n.id === id ? { ...n, isRead: true } : n),
      unreadCount: Math.max(0, state.unreadCount - 1),
    })),

  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    })),

  setNotifications: (ns) =>
    set({ notifications: ns, unreadCount: ns.filter((n) => !n.isRead).length }),
}));

export function useNotifications() {
  const socket = useSocket();
  const store = useNotificationStore();

  useEffect(() => {
    if (!socket) return;

    socket.on("notification:new", (notification: Notification) => {
      store.addNotification(notification);
      // Show toast for important notifications
      const { toast } = require("sonner");
      toast(notification.title, { description: notification.message });
    });

    return () => { socket.off("notification:new"); };
  }, [socket]);

  return store;
}
