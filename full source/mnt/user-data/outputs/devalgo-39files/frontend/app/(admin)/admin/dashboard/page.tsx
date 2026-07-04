"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users, BookOpen, Trophy, DollarSign, TrendingUp, Activity,
  AlertCircle, CheckCircle, Search, MoreHorizontal, Ban,
  UserCheck, Download, RefreshCw, BarChart3, Eye
} from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { api } from "@/lib/api";

interface AdminStats {
  totalUsers: number; activeUsers: number; newToday: number;
  totalTests: number; testsTakenToday: number;
  totalRevenue: number; revenueToday: number;
  premiumUsers: number; placementRate: number;
  growth: { users: number; revenue: number };
}

interface UserRow {
  id: string; email: string; firstName: string; lastName: string;
  role: string; plan: string; xpPoints: number; testsTaken: number;
  isActive: boolean; createdAt: string; college?: string;
}

function StatCard({ icon: Icon, label, value, sub, change, color }: {
  icon: React.ElementType; label: string; value: string | number;
  sub?: string; change?: number; color: string;
}) {
  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-slate-400 text-sm">{label}</span>
          <div className={`w-9 h-9 rounded-xl ${color} flex items-center justify-center`}>
            <Icon className="h-4 w-4 text-white" />
          </div>
        </div>
        <div className="text-3xl font-black text-white mb-1">{value}</div>
        <div className="flex items-center gap-2">
          {sub && <span className="text-slate-500 text-xs">{sub}</span>}
          {change !== undefined && (
            <Badge className={change >= 0 ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"} style={{ fontSize: "10px" }}>
              {change >= 0 ? "↑" : "↓"} {Math.abs(change)}%
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [revenueData, setRevenueData] = useState<Array<{ date: string; revenue: number; users: number }>>([]);
  const [activityData, setActivityData] = useState<Array<{ hour: string; tests: number; questions: number }>>([]);

  useEffect(() => {
    Promise.all([
      api.get("/admin/stats"),
      api.get("/admin/users?limit=10"),
      api.get("/admin/analytics/revenue?days=30"),
      api.get("/admin/analytics/activity?hours=24"),
    ]).then(([statsRes, usersRes, revenueRes, activityRes]) => {
      setStats(statsRes.data.data);
      setUsers(usersRes.data.data.users);
      setRevenueData(revenueRes.data.data);
      setActivityData(activityRes.data.data);
      setLoading(false);
    });
  }, []);

  const banUser = async (userId: string) => {
    await api.post(`/admin/users/${userId}/ban`);
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, isActive: false } : u));
  };

  const unbanUser = async (userId: string) => {
    await api.post(`/admin/users/${userId}/unban`);
    setUsers((prev) => prev.map((u) => u.id === userId ? { ...u, isActive: true } : u));
  };

  const filteredUsers = users.filter((u) =>
    u.email.includes(search) || `${u.firstName} ${u.lastName}`.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020817] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-white">Admin Dashboard</h1>
            <p className="text-slate-400 text-sm">Platform overview and management</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="border-slate-700 text-slate-300">
              <Download className="h-4 w-4 mr-2" /> Export
            </Button>
            <Button variant="outline" className="border-slate-700 text-slate-300" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4 mr-2" /> Refresh
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={Users} label="Total Users" value={stats!.totalUsers.toLocaleString()} sub={`+${stats!.newToday} today`} change={stats!.growth.users} color="bg-indigo-500/20" />
          <StatCard icon={Activity} label="Active Users" value={stats!.activeUsers.toLocaleString()} sub="last 30 days" color="bg-green-500/20" />
          <StatCard icon={DollarSign} label="Total Revenue" value={`₹${(stats!.totalRevenue / 100000).toFixed(1)}L`} sub={`₹${stats!.revenueToday.toLocaleString()} today`} change={stats!.growth.revenue} color="bg-amber-500/20" />
          <StatCard icon={Trophy} label="Tests Taken" value={stats!.testsTakenToday.toLocaleString()} sub="today" color="bg-purple-500/20" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={UserCheck} label="Premium Users" value={stats!.premiumUsers.toLocaleString()} color="bg-pink-500/20" />
          <StatCard icon={TrendingUp} label="Placement Rate" value={`${stats!.placementRate}%`} sub="this year" color="bg-emerald-500/20" />
          <StatCard icon={BookOpen} label="Tests Published" value={stats!.totalTests.toLocaleString()} color="bg-blue-500/20" />
          <StatCard icon={BarChart3} label="Conversion Rate" value={`${((stats!.premiumUsers / stats!.totalUsers) * 100).toFixed(1)}%`} sub="free to paid" color="bg-orange-500/20" />
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader><CardTitle className="text-white text-base">Revenue & Users (30 days)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={revenueData}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="usrGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", color: "#fff" }} />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" stroke="#f59e0b" fill="url(#revGrad)" strokeWidth={2} name="Revenue (₹)" />
                  <Area type="monotone" dataKey="users" stroke="#6366f1" fill="url(#usrGrad)" strokeWidth={2} name="New Users" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader><CardTitle className="text-white text-base">Platform Activity (24h)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={activityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="hour" tick={{ fill: "#64748b", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", color: "#fff" }} />
                  <Legend />
                  <Bar dataKey="tests" fill="#6366f1" name="Tests" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="questions" fill="#22c55e" name="Questions" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* User Management */}
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-white text-base">User Management</CardTitle>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <Input
                  placeholder="Search users..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 bg-slate-800 border-slate-700 text-white w-64 h-8 text-sm"
                />
              </div>
              <Button asChild variant="outline" size="sm" className="border-slate-700 text-slate-300 h-8">
                <a href="/admin/users">View All</a>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    {["User", "Role", "Plan", "XP", "Tests", "Status", "Joined", "Actions"].map((h) => (
                      <th key={h} className="text-left text-slate-400 font-medium pb-3 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 pr-4">
                        <div>
                          <div className="text-white font-medium">{user.firstName} {user.lastName}</div>
                          <div className="text-slate-500 text-xs">{user.email}</div>
                          {user.college && <div className="text-slate-600 text-xs">{user.college}</div>}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className="text-xs capitalize" variant="outline">{user.role.toLowerCase()}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className={`text-xs ${user.plan !== "FREE" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-slate-800 text-slate-400 border-slate-700"}`}>
                          {user.plan}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-slate-300">{user.xpPoints.toLocaleString()}</td>
                      <td className="py-3 pr-4 text-slate-300">{user.testsTaken}</td>
                      <td className="py-3 pr-4">
                        {user.isActive
                          ? <span className="flex items-center gap-1 text-green-400 text-xs"><CheckCircle className="h-3 w-3" /> Active</span>
                          : <span className="flex items-center gap-1 text-red-400 text-xs"><AlertCircle className="h-3 w-3" /> Banned</span>}
                      </td>
                      <td className="py-3 pr-4 text-slate-500 text-xs">
                        {new Date(user.createdAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-white">
                            <Eye className="h-3 w-3" />
                          </Button>
                          {user.isActive ? (
                            <Button
                              variant="ghost" size="icon"
                              className="h-7 w-7 text-slate-400 hover:text-red-400"
                              onClick={() => banUser(user.id)}
                            >
                              <Ban className="h-3 w-3" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost" size="icon"
                              className="h-7 w-7 text-slate-400 hover:text-green-400"
                              onClick={() => unbanUser(user.id)}
                            >
                              <CheckCircle className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
