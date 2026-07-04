"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Trophy, Zap, Flame, Target, TrendingUp, BookOpen, Clock,
  Award, Star, ArrowRight, Brain, Code2, BarChart3, Calendar,
  CheckCircle, AlertCircle, Play, ChevronRight
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar
} from "recharts";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

// ─── TYPES ────────────────────────────────────────────────────
interface DashboardData {
  user: {
    firstName: string; lastName: string; avatar: string;
    level: number; xpPoints: number; streak: number; plan: string;
    college: string; placementScore: number;
  };
  stats: {
    rank: number; accuracy: number; testsTaken: number;
    studyTime: number; xpToNextLevel: number; levelProgress: number;
  };
  weeklyProgress: Array<{ day: string; questions: number; tests: number; xp: number }>;
  subjectStrength: Array<{ subject: string; score: number }>;
  weakAreas: string[];
  strongAreas: string[];
  recommendedTopics: Array<{ title: string; category: string; difficulty: string; progress: number }>;
  upcomingTests: Array<{ id: string; title: string; date: string; duration: number; company?: string }>;
  recentActivity: Array<{ type: string; title: string; result?: string; time: string; xp: number }>;
  certificates: Array<{ id: string; title: string; date: string }>;
}

// ─── PLACEMENT SCORE RING ──────────────────────────────────────
function PlacementScoreRing({ score }: { score: number }) {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;

  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : score >= 40 ? "#f97316" : "#ef4444";
  const label = score >= 80 ? "Excellent" : score >= 60 ? "Good" : score >= 40 ? "Average" : "Needs Work";

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg width="160" height="160" className="-rotate-90">
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#1e293b" strokeWidth="12" />
          <motion.circle
            cx="80" cy="80" r={radius} fill="none"
            stroke={color} strokeWidth="12"
            strokeDasharray={circumference}
            strokeDashoffset={circumference}
            strokeLinecap="round"
            animate={{ strokeDashoffset: circumference - progress }}
            transition={{ duration: 1.5, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className="text-3xl font-black text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {score}
          </motion.span>
          <span className="text-slate-400 text-xs">/ 100</span>
        </div>
      </div>
      <div className="mt-2">
        <Badge style={{ backgroundColor: `${color}20`, color, borderColor: `${color}40` }}>
          {label}
        </Badge>
      </div>
      <p className="text-slate-400 text-xs mt-1">Placement Readiness</p>
    </div>
  );
}

// ─── STREAK CALENDAR ──────────────────────────────────────────
function StreakCalendar({ streak }: { streak: number }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return { day: d.toLocaleDateString("en", { weekday: "short" }), active: i < streak };
  });

  return (
    <div className="flex gap-2">
      {days.map((d, i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${d.active ? "bg-orange-500 text-white" : "bg-slate-800 text-slate-500"}`}>
            {d.active ? "🔥" : "·"}
          </div>
          <span className="text-slate-500 text-xs">{d.day}</span>
        </div>
      ))}
    </div>
  );
}

// ─── STAT CARD ────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color: string;
}) {
  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-slate-400 text-sm">{label}</span>
          <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center`}>
            <Icon className="h-4 w-4 text-white" />
          </div>
        </div>
        <div className="text-2xl font-black text-white">{value}</div>
        {sub && <div className="text-slate-500 text-xs mt-1">{sub}</div>}
      </CardContent>
    </Card>
  );
}

// ─── RECOMMENDED TOPIC CARD ───────────────────────────────────
function TopicCard({ topic }: { topic: DashboardData["recommendedTopics"][0] }) {
  const diffColor = { Easy: "text-green-400", Medium: "text-amber-400", Hard: "text-red-400" }[topic.difficulty] || "text-slate-400";

  return (
    <Link href={`/aptitude/${topic.title.toLowerCase().replace(/ /g, "-")}`}>
      <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 transition-colors cursor-pointer group">
        <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center flex-shrink-0">
          <BookOpen className="h-5 w-5 text-indigo-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-white text-sm font-medium truncate">{topic.title}</div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-slate-500 text-xs">{topic.category}</span>
            <span className={`text-xs ${diffColor}`}>• {topic.difficulty}</span>
          </div>
          <Progress value={topic.progress} className="h-1 mt-2 bg-slate-700" />
        </div>
        <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-slate-400 transition-colors flex-shrink-0" />
      </div>
    </Link>
  );
}

// ─── ACTIVITY FEED ────────────────────────────────────────────
function ActivityItem({ item }: { item: DashboardData["recentActivity"][0] }) {
  const icons: Record<string, React.ElementType> = { test: Trophy, question: CheckCircle, streak: Flame, badge: Award };
  const Icon = icons[item.type] || BookOpen;

  return (
    <div className="flex items-center gap-3 py-2">
      <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0">
        <Icon className="h-4 w-4 text-indigo-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-white text-sm truncate">{item.title}</div>
        <div className="text-slate-500 text-xs">{item.time}</div>
      </div>
      {item.xp > 0 && (
        <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 text-xs">+{item.xp} XP</Badge>
      )}
    </div>
  );
}

// ─── MAIN DASHBOARD ───────────────────────────────────────────
export default function DashboardPage() {
  const { user: authUser } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/users/dashboard").then((res) => {
      setData(res.data.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020817] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-slate-400">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { user, stats, weeklyProgress, subjectStrength, weakAreas, strongAreas, recommendedTopics, upcomingTests, recentActivity } = data;

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

        {/* ─── HEADER ─── */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <Avatar className="w-14 h-14 border-2 border-indigo-500/30">
              <AvatarImage src={user.avatar} />
              <AvatarFallback className="bg-indigo-600 text-white font-bold">
                {user.firstName?.[0]}{user.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-black">
                Welcome back, {user.firstName}! 👋
              </h1>
              <p className="text-slate-400 text-sm">{user.college} • Level {user.level}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user.plan !== "FREE" && (
              <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20">
                <Star className="h-3 w-3 mr-1" /> {user.plan} Member
              </Badge>
            )}
            <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
              <Link href="/mock-tests">
                <Play className="h-4 w-4 mr-2" /> Take Test
              </Link>
            </Button>
          </div>
        </motion.div>

        {/* ─── TOP STATS ─── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={Trophy} label="Global Rank" value={`#${stats.rank?.toLocaleString()}`} sub="among all students" color="bg-amber-500/20" />
          <StatCard icon={Zap} label="XP Points" value={user.xpPoints.toLocaleString()} sub={`${stats.xpToNextLevel} to next level`} color="bg-indigo-500/20" />
          <StatCard icon={Target} label="Accuracy" value={`${stats.accuracy}%`} sub="last 30 tests" color="bg-green-500/20" />
          <StatCard icon={BarChart3} label="Tests Taken" value={stats.testsTaken} sub="all time" color="bg-purple-500/20" />
        </div>

        {/* ─── MAIN CONTENT ─── */}
        <div className="grid lg:grid-cols-3 gap-6">

          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">

            {/* Placement Score + Streak */}
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-white text-base">Placement Readiness</CardTitle>
                </CardHeader>
                <CardContent className="flex justify-center py-4">
                  <PlacementScoreRing score={user.placementScore} />
                </CardContent>
              </Card>

              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-white text-base flex items-center gap-2">
                    <Flame className="h-4 w-4 text-orange-500" /> Daily Streak
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <div className="text-5xl font-black text-orange-500">{user.streak}</div>
                    <div className="text-slate-400 text-sm">days in a row</div>
                  </div>
                  <StreakCalendar streak={user.streak} />
                  <div className="text-center text-slate-500 text-xs">
                    🏆 Best streak: {stats.testsTaken} days
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Weekly Progress Chart */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-indigo-400" /> Weekly Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={weeklyProgress}>
                    <defs>
                      <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="qGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="day" tick={{ fill: "#64748b", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#64748b", fontSize: 12 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px", color: "#fff" }} />
                    <Area type="monotone" dataKey="xp" stroke="#6366f1" fill="url(#xpGrad)" strokeWidth={2} name="XP Earned" />
                    <Area type="monotone" dataKey="questions" stroke="#22c55e" fill="url(#qGrad)" strokeWidth={2} name="Questions" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Subject Radar */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader>
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-purple-400" /> Subject Strength
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <RadarChart data={subjectStrength}>
                    <PolarGrid stroke="#1e293b" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: "#64748b", fontSize: 11 }} />
                    <Radar name="Score" dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Weak / Strong Areas */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-white text-sm flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-400" /> Weak Areas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {weakAreas.map((area) => (
                    <div key={area} className="flex items-center justify-between">
                      <span className="text-slate-300 text-sm">{area}</span>
                      <Button variant="ghost" size="sm" asChild className="text-indigo-400 h-7 text-xs">
                        <Link href={`/aptitude/${area.toLowerCase().replace(/ /g, "-")}`}>Practice</Link>
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-white text-sm flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-400" /> Strong Areas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {strongAreas.map((area) => (
                    <div key={area} className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                      <span className="text-slate-300 text-sm">{area}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-6">

            {/* Level Progress */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-white font-bold">Level {user.level}</div>
                    <div className="text-slate-400 text-xs">{user.xpPoints.toLocaleString()} XP total</div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                    <Zap className="h-5 w-5 text-white" />
                  </div>
                </div>
                <Progress value={stats.levelProgress} className="h-2 bg-slate-800" />
                <div className="flex justify-between text-xs text-slate-500 mt-1">
                  <span>{stats.levelProgress.toFixed(0)}% complete</span>
                  <span>{stats.xpToNextLevel} XP to Level {user.level + 1}</span>
                </div>
              </CardContent>
            </Card>

            {/* Recommended Topics */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <Brain className="h-4 w-4 text-indigo-400" /> AI Recommended
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {recommendedTopics.slice(0, 5).map((topic) => (
                  <TopicCard key={topic.title} topic={topic} />
                ))}
              </CardContent>
            </Card>

            {/* Upcoming Tests */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-purple-400" /> Upcoming Tests
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {upcomingTests.slice(0, 3).map((test) => (
                  <Link key={test.id} href={`/mock-tests/${test.id}`}>
                    <div className="p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 transition-colors cursor-pointer">
                      <div className="text-white text-sm font-medium">{test.title}</div>
                      <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {new Date(test.date).toLocaleDateString("en-IN")}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {test.duration} min
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
                <Button asChild variant="ghost" className="w-full text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/5">
                  <Link href="/mock-tests">View all tests <ArrowRight className="h-4 w-4 ml-1" /></Link>
                </Button>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader className="pb-2">
                <CardTitle className="text-white text-base">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-800">
                {recentActivity.slice(0, 6).map((item, i) => (
                  <ActivityItem key={i} item={item} />
                ))}
              </CardContent>
            </Card>

            {/* Quick Links */}
            <Card className="bg-gradient-to-br from-indigo-950/50 to-purple-950/50 border-indigo-800/30">
              <CardContent className="p-5 space-y-3">
                <h3 className="text-white font-bold text-sm">Quick Access</h3>
                {[
                  { href: "/ai-tutor", icon: Brain, label: "AI Tutor", color: "text-indigo-400" },
                  { href: "/dsa", icon: Code2, label: "DSA Practice", color: "text-cyan-400" },
                  { href: "/leaderboard", icon: Trophy, label: "Leaderboard", color: "text-amber-400" },
                  { href: "/certificates", icon: Award, label: "Certificates", color: "text-purple-400" },
                ].map((link) => (
                  <Link key={link.href} href={link.href}>
                    <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800/50 transition-colors">
                      <link.icon className={`h-4 w-4 ${link.color}`} />
                      <span className="text-slate-300 text-sm">{link.label}</span>
                      <ChevronRight className="h-3 w-3 text-slate-600 ml-auto" />
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
