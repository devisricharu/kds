"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useSearchParams, useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Trophy, Target, Clock, TrendingUp, Brain, CheckCircle,
  XCircle, AlertCircle, Download, Share2, RotateCcw, ArrowRight,
  Star, Zap, BarChart3, ChevronDown, ChevronUp
} from "lucide-react";
import {
  RadialBarChart, RadialBar, Cell, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Legend
} from "recharts";
import Link from "next/link";
import { api } from "@/lib/api";
import { toast } from "sonner";
import confetti from "canvas-confetti";

interface ResultData {
  score: number; totalMarks: number; percentage: number;
  accuracy: number; rank: number; percentile: number;
  correct: number; wrong: number; unattempted: number;
  timeSpent: number; xpEarned: number;
  weakAreas: string[]; strongAreas: string[];
  suggestions: string[]; aiInsights: string;
  topicBreakdown: Record<string, { correct: number; total: number }>;
  passed: boolean; testTitle: string;
}

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function ScoreGauge({ percentage }: { percentage: number }) {
  const color = percentage >= 80 ? "#22c55e" : percentage >= 60 ? "#f59e0b" : percentage >= 40 ? "#f97316" : "#ef4444";
  const label = percentage >= 80 ? "Excellent" : percentage >= 60 ? "Good" : percentage >= 40 ? "Average" : "Needs Work";

  return (
    <div className="relative flex flex-col items-center">
      <ResponsiveContainer width={220} height={140}>
        <RadialBarChart cx="50%" cy="80%" innerRadius="70%" outerRadius="100%" startAngle={180} endAngle={0} data={[{ value: percentage }]}>
          <RadialBar background={{ fill: "#1e293b" }} dataKey="value" cornerRadius={8}>
            <Cell fill={color} />
          </RadialBar>
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute bottom-4 text-center">
        <motion.div
          className="text-4xl font-black"
          style={{ color }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", delay: 0.5 }}
        >
          {percentage.toFixed(1)}%
        </motion.div>
        <Badge style={{ backgroundColor: `${color}20`, color, borderColor: `${color}40` }} className="mt-1">
          {label}
        </Badge>
      </div>
    </div>
  );
}

function StatBox({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className={`p-4 rounded-xl border ${color} text-center`}>
      <div className="text-2xl font-black text-white">{value}</div>
      <div className="text-xs text-slate-400 mt-1">{label}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

export default function ResultPage() {
  const { testId } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const attemptId = searchParams.get("attempt");

  const [result, setResult] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showBreakdown, setShowBreakdown] = useState(false);

  useEffect(() => {
    if (!attemptId) return;
    api.get(`/tests/attempts/${attemptId}/result`).then((res) => {
      setResult(res.data.data);
      setLoading(false);
      if (res.data.data.percentage >= 80) {
        confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
      }
    }).catch(() => { toast.error("Failed to load result"); router.back(); });
  }, [attemptId, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020817] flex items-center justify-center">
        <div className="text-center space-y-4">
          <motion.div
            className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full mx-auto"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          />
          <p className="text-slate-400">Calculating your results...</p>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const pieData = [
    { name: "Correct", value: result.correct, color: "#22c55e" },
    { name: "Wrong", value: result.wrong, color: "#ef4444" },
    { name: "Skipped", value: result.unattempted, color: "#475569" },
  ];

  const topicData = Object.entries(result.topicBreakdown).map(([topic, data]) => ({
    topic: topic.length > 12 ? topic.slice(0, 12) + "…" : topic,
    accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
    correct: data.correct,
    total: data.total,
  }));

  return (
    <div className="min-h-screen bg-[#020817] text-white pb-12">
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-2">
          <div className="text-slate-400 text-sm">Test Result</div>
          <h1 className="text-3xl font-black text-white">{result.testTitle || "Mock Test"}</h1>
          {result.passed ? (
            <Badge className="bg-green-500/10 text-green-400 border-green-500/20 text-base px-4 py-1">
              <CheckCircle className="h-4 w-4 mr-2" /> Passed
            </Badge>
          ) : (
            <Badge className="bg-red-500/10 text-red-400 border-red-500/20 text-base px-4 py-1">
              <XCircle className="h-4 w-4 mr-2" /> Needs Improvement
            </Badge>
          )}
        </motion.div>

        {/* XP Banner */}
        {result.xpEarned > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-gradient-to-r from-indigo-950/50 to-purple-950/50 border border-indigo-800/30 rounded-2xl p-4 flex items-center justify-center gap-3"
          >
            <Zap className="h-6 w-6 text-amber-400" />
            <span className="text-white font-bold text-lg">+{result.xpEarned} XP Earned!</span>
            <Zap className="h-6 w-6 text-amber-400" />
          </motion.div>
        )}

        {/* Main stats grid */}
        <div className="grid md:grid-cols-3 gap-6">

          {/* Score gauge */}
          <Card className="bg-slate-900/50 border-slate-800 flex flex-col items-center justify-center py-6">
            <CardContent className="flex flex-col items-center gap-2 p-0">
              <ScoreGauge percentage={result.percentage} />
              <div className="text-center mt-2">
                <div className="text-white font-bold">{result.score}/{result.totalMarks} marks</div>
              </div>
            </CardContent>
          </Card>

          {/* Rank & percentile */}
          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-6 space-y-4">
              <div className="text-center">
                <Trophy className="h-8 w-8 text-amber-400 mx-auto mb-2" />
                <div className="text-4xl font-black text-white">#{result.rank}</div>
                <div className="text-slate-400 text-sm">Your Rank</div>
              </div>
              <div className="text-center border-t border-slate-800 pt-4">
                <div className="text-3xl font-black text-indigo-400">{result.percentile.toFixed(1)}%</div>
                <div className="text-slate-400 text-sm">Percentile</div>
                <div className="text-slate-500 text-xs mt-1">Better than {result.percentile.toFixed(0)}% of students</div>
              </div>
            </CardContent>
          </Card>

          {/* Quick stats */}
          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-6 grid grid-cols-2 gap-3">
              <StatBox label="Accuracy" value={`${result.accuracy.toFixed(1)}%`} color="border-green-800/30 bg-green-900/10" />
              <StatBox label="Time Spent" value={formatTime(result.timeSpent)} color="border-blue-800/30 bg-blue-900/10" />
              <StatBox label="Correct" value={result.correct} color="border-green-800/30 bg-green-900/10" />
              <StatBox label="Wrong" value={result.wrong} color="border-red-800/30 bg-red-900/10" />
              <StatBox label="Skipped" value={result.unattempted} color="border-slate-700 bg-slate-800/30" />
              <StatBox label="Score/Mark" value={`${(result.score / result.totalMarks * 100).toFixed(0)}%`} color="border-indigo-800/30 bg-indigo-900/10" />
            </CardContent>
          </Card>
        </div>

        {/* Pie chart + Topic breakdown */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader><CardTitle className="text-white text-base">Answer Distribution</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} dataKey="value" paddingAngle={3}>
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Legend formatter={(v) => <span className="text-slate-300 text-sm">{v}</span>} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", color: "#fff" }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="bg-slate-900/50 border-slate-800">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-white text-base">Topic Accuracy</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowBreakdown(!showBreakdown)} className="text-slate-400">
                {showBreakdown ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={topicData.slice(0, 6)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 11 }} unit="%" />
                  <YAxis type="category" dataKey="topic" tick={{ fill: "#94a3b8", fontSize: 11 }} width={80} />
                  <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", color: "#fff" }} formatter={(v) => [`${v}%`, "Accuracy"]} />
                  <Bar dataKey="accuracy" radius={4}>
                    {topicData.slice(0, 6).map((entry, i) => (
                      <Cell key={i} fill={entry.accuracy >= 80 ? "#22c55e" : entry.accuracy >= 50 ? "#f59e0b" : "#ef4444"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* Weak / Strong Areas */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="bg-slate-900/50 border-red-900/20 border">
            <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><AlertCircle className="h-4 w-4 text-red-400" /> Weak Areas</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {result.weakAreas.length === 0
                ? <p className="text-slate-400 text-sm">No significant weak areas — great job!</p>
                : result.weakAreas.map((area) => (
                  <div key={area} className="flex items-center justify-between p-2 rounded-lg bg-red-500/5">
                    <span className="text-slate-300 text-sm">{area}</span>
                    <Button asChild size="sm" variant="ghost" className="text-indigo-400 text-xs h-7">
                      <Link href={`/aptitude/${area.toLowerCase().replace(/ /g, "-")}`}>Revise →</Link>
                    </Button>
                  </div>
                ))}
            </CardContent>
          </Card>

          <Card className="bg-slate-900/50 border-green-900/20 border">
            <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><CheckCircle className="h-4 w-4 text-green-400" /> Strong Areas</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {result.strongAreas.length === 0
                ? <p className="text-slate-400 text-sm">Keep practicing to build strong areas.</p>
                : result.strongAreas.map((area) => (
                  <div key={area} className="flex items-center gap-2 p-2 rounded-lg bg-green-500/5">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-slate-300 text-sm">{area}</span>
                  </div>
                ))}
            </CardContent>
          </Card>
        </div>

        {/* AI Insights */}
        {result.aiInsights && (
          <Card className="bg-gradient-to-br from-indigo-950/40 to-purple-950/40 border-indigo-800/30">
            <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><Brain className="h-4 w-4 text-indigo-400" /> AI Performance Insights</CardTitle></CardHeader>
            <CardContent>
              <p className="text-slate-300 leading-relaxed">{result.aiInsights}</p>
            </CardContent>
          </Card>
        )}

        {/* Suggestions */}
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><TrendingUp className="h-4 w-4 text-amber-400" /> Improvement Suggestions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {result.suggestions.map((s, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-slate-800/50">
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-bold flex-shrink-0">{i + 1}</div>
                <p className="text-slate-300 text-sm">{s}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800">
            <Link href={`/mock-tests/${testId}`}>
              <RotateCcw className="h-4 w-4 mr-2" /> Retake Test
            </Link>
          </Button>
          <Button asChild variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800">
            <Link href="/ai-tutor">
              <Brain className="h-4 w-4 mr-2" /> Ask AI Tutor
            </Link>
          </Button>
          <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <Link href="/mock-tests">
              Next Test <ArrowRight className="h-4 w-4 ml-2" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
