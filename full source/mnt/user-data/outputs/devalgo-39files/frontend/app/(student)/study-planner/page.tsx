"use client";
// frontend/app/(student)/study-planner/page.tsx
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Brain, Calendar, Target, Clock, CheckCircle, Circle,
  Sparkles, TrendingUp, BookOpen, ChevronRight, Plus, Loader2
} from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

const COMPANIES = ["TCS", "Infosys", "Wipro", "Amazon", "Microsoft", "Google", "Cognizant", "Accenture", "HCL", "Deloitte"];
const LEVELS = ["Beginner", "Intermediate", "Advanced"];

interface StudyPlan {
  id: string;
  title: string;
  overview: string;
  weeks: Array<{
    week: number;
    theme: string;
    topics: string[];
    dailyTasks: Record<string, string[]>;
    mockTests: string[];
    milestone: string;
  }>;
  tips: string[];
  resources: Array<{ name: string; url: string; type: string }>;
  progress: number;
  targetDate: string;
  companies: string[];
}

interface PlanForm {
  targetDate: string;
  targetCompanies: string[];
  currentLevel: string;
  dailyHours: number;
  weakAreas: string[];
  strongAreas: string[];
}

function WeekCard({ week, index }: { week: StudyPlan["weeks"][0]; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const days = Object.entries(week.dailyTasks || {});

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-800/30 transition-colors rounded-xl"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 font-black text-sm">
            W{week.week}
          </div>
          <div>
            <div className="text-white font-bold">{week.theme}</div>
            <div className="text-slate-400 text-xs">{week.topics.slice(0, 3).join(" · ")}{week.topics.length > 3 ? ` +${week.topics.length - 3}` : ""}</div>
          </div>
        </div>
        <ChevronRight className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-90" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-4 border-t border-slate-800 pt-4">
              {/* Topics */}
              <div>
                <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Topics This Week</div>
                <div className="flex flex-wrap gap-2">
                  {week.topics.map((topic) => (
                    <Badge key={topic} className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-xs">{topic}</Badge>
                  ))}
                </div>
              </div>

              {/* Daily tasks */}
              {days.length > 0 && (
                <div>
                  <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Daily Schedule</div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {days.map(([day, tasks]) => (
                      <div key={day} className="bg-slate-800/50 rounded-lg p-3">
                        <div className="text-white text-xs font-bold mb-1">{day}</div>
                        <ul className="space-y-1">
                          {(tasks as string[]).map((task, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-xs text-slate-300">
                              <Circle className="h-2.5 w-2.5 text-slate-600 mt-0.5 flex-shrink-0" />
                              {task}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mock tests */}
              {week.mockTests?.length > 0 && (
                <div>
                  <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">Mock Tests</div>
                  <div className="flex flex-wrap gap-2">
                    {week.mockTests.map((t) => (
                      <Badge key={t} className="bg-purple-500/10 text-purple-400 border-purple-500/20 text-xs">{t}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Milestone */}
              <div className="p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                <div className="text-green-400 text-xs font-bold mb-1">🎯 Week Milestone</div>
                <div className="text-slate-300 text-sm">{week.milestone}</div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

function GenerateForm({ onGenerate }: { onGenerate: (plan: StudyPlan) => void }) {
  const [form, setForm] = useState<PlanForm>({
    targetDate: "",
    targetCompanies: [],
    currentLevel: "Beginner",
    dailyHours: 3,
    weakAreas: [],
    strongAreas: [],
  });
  const [loading, setLoading] = useState(false);
  const [weakInput, setWeakInput] = useState("");
  const [strongInput, setStrongInput] = useState("");

  const addArea = (type: "weak" | "strong", value: string) => {
    if (!value.trim()) return;
    if (type === "weak") {
      setForm((f) => ({ ...f, weakAreas: [...f.weakAreas, value.trim()] }));
      setWeakInput("");
    } else {
      setForm((f) => ({ ...f, strongAreas: [...f.strongAreas, value.trim()] }));
      setStrongInput("");
    }
  };

  const toggleCompany = (c: string) => {
    setForm((f) => ({
      ...f,
      targetCompanies: f.targetCompanies.includes(c)
        ? f.targetCompanies.filter((x) => x !== c)
        : [...f.targetCompanies, c],
    }));
  };

  const handleGenerate = async () => {
    if (!form.targetDate || form.targetCompanies.length === 0) {
      toast.error("Please set a target date and select at least one company.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.post("/ai/study-plan", form);
      onGenerate({ ...res.data.data, progress: 0, targetDate: form.targetDate, companies: form.targetCompanies });
      toast.success("Study plan generated!");
    } catch {
      toast.error("Failed to generate plan. Please try again.");
    }
    setLoading(false);
  };

  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 7);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-400" /> Generate Your AI Study Plan
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Target date */}
        <div>
          <label className="text-slate-400 text-sm font-medium block mb-2">Target Date (Placement)</label>
          <Input
            type="date"
            min={minDate.toISOString().slice(0, 10)}
            value={form.targetDate}
            onChange={(e) => setForm((f) => ({ ...f, targetDate: e.target.value }))}
            className="bg-slate-800 border-slate-700 text-white"
          />
        </div>

        {/* Target companies */}
        <div>
          <label className="text-slate-400 text-sm font-medium block mb-2">Target Companies</label>
          <div className="flex flex-wrap gap-2">
            {COMPANIES.map((c) => (
              <button
                key={c}
                onClick={() => toggleCompany(c)}
                className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${
                  form.targetCompanies.includes(c)
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "border-slate-700 text-slate-400 hover:border-slate-500"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Current level + daily hours */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-slate-400 text-sm font-medium block mb-2">Current Skill Level</label>
            <Select value={form.currentLevel} onValueChange={(v) => setForm((f) => ({ ...f, currentLevel: v }))}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-white">
                {LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-slate-400 text-sm font-medium block mb-2">Daily Study Hours: {form.dailyHours}h</label>
            <input
              type="range" min={1} max={10} value={form.dailyHours}
              onChange={(e) => setForm((f) => ({ ...f, dailyHours: parseInt(e.target.value) }))}
              className="w-full accent-indigo-500"
            />
            <div className="flex justify-between text-slate-600 text-xs mt-1"><span>1h</span><span>10h</span></div>
          </div>
        </div>

        {/* Weak areas */}
        <div>
          <label className="text-slate-400 text-sm font-medium block mb-2">Weak Areas (optional)</label>
          <div className="flex gap-2 mb-2">
            <Input
              placeholder="e.g. Dynamic Programming"
              value={weakInput}
              onChange={(e) => setWeakInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addArea("weak", weakInput)}
              className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            />
            <Button variant="outline" onClick={() => addArea("weak", weakInput)} className="border-slate-700 text-slate-300">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {form.weakAreas.map((a) => (
              <Badge
                key={a}
                onClick={() => setForm((f) => ({ ...f, weakAreas: f.weakAreas.filter((x) => x !== a) }))}
                className="bg-red-500/10 text-red-400 border-red-500/20 cursor-pointer hover:bg-red-500/20"
              >
                {a} ×
              </Badge>
            ))}
          </div>
        </div>

        <Button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold py-6 text-lg"
        >
          {loading ? (
            <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Generating Plan...</>
          ) : (
            <><Sparkles className="h-5 w-5 mr-2" /> Generate AI Study Plan</>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function StudyPlannerPage() {
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [activePlan, setActivePlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    api.get("/ai/study-plans").then((res) => {
      const p = res.data.data || [];
      setPlans(p);
      if (p.length > 0) setActivePlan(p[0]);
      else setShowForm(true);
      setLoading(false);
    }).catch(() => { setShowForm(true); setLoading(false); });
  }, []);

  const handleNewPlan = (plan: StudyPlan) => {
    setPlans((prev) => [plan, ...prev]);
    setActivePlan(plan);
    setShowForm(false);
  };

  const daysLeft = activePlan
    ? Math.ceil((new Date(activePlan.targetDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : 0;

  if (loading) return (
    <div className="min-h-screen bg-[#020817] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-3">
              <Brain className="h-7 w-7 text-indigo-400" /> AI Study Planner
            </h1>
            <p className="text-slate-400 text-sm">Personalized roadmap to your dream company</p>
          </div>
          <Button onClick={() => setShowForm(!showForm)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="h-4 w-4 mr-2" /> New Plan
          </Button>
        </div>

        {/* Generate form */}
        <AnimatePresence>
          {showForm && (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <GenerateForm onGenerate={handleNewPlan} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active plan */}
        {activePlan && !showForm && (
          <div className="space-y-6">
            {/* Plan header */}
            <Card className="bg-gradient-to-br from-indigo-950/50 to-purple-950/50 border-indigo-800/30">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-white font-black text-xl">{activePlan.title}</h2>
                    <p className="text-slate-400 text-sm mt-1">{activePlan.overview}</p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {activePlan.companies?.map((c) => (
                        <Badge key={c} className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-xs">{c}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="text-center flex-shrink-0">
                    <div className="text-4xl font-black text-amber-400">{daysLeft}</div>
                    <div className="text-slate-400 text-sm">days left</div>
                  </div>
                </div>

                <div className="mt-4 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Overall Progress</span>
                    <span className="text-white">{activePlan.progress}%</span>
                  </div>
                  <Progress value={activePlan.progress} className="h-2 bg-slate-800" />
                </div>
              </CardContent>
            </Card>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { icon: Calendar, label: "Total Weeks", value: activePlan.weeks?.length || 0, color: "text-indigo-400" },
                { icon: Target, label: "Target Companies", value: activePlan.companies?.length || 0, color: "text-purple-400" },
                { icon: TrendingUp, label: "Progress", value: `${activePlan.progress}%`, color: "text-green-400" },
              ].map((s) => (
                <Card key={s.label} className="bg-slate-900/50 border-slate-800">
                  <CardContent className="p-4 text-center">
                    <s.icon className={`h-5 w-5 ${s.color} mx-auto mb-2`} />
                    <div className="text-white font-black text-xl">{s.value}</div>
                    <div className="text-slate-400 text-xs">{s.label}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Weekly plan */}
            <div>
              <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-400" /> Weekly Breakdown
              </h3>
              <div className="space-y-3">
                {activePlan.weeks?.map((week, i) => (
                  <WeekCard key={week.week} week={week} index={i} />
                ))}
              </div>
            </div>

            {/* Tips */}
            {activePlan.tips?.length > 0 && (
              <Card className="bg-amber-950/20 border-amber-800/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-amber-400 text-base">💡 Pro Tips</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {activePlan.tips.map((tip, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-slate-300">
                      <CheckCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
                      {tip}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Resources */}
            {activePlan.resources?.length > 0 && (
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-white text-base">📚 Recommended Resources</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {activePlan.resources.map((r, i) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-slate-800/50">
                      <div>
                        <div className="text-white text-sm font-medium">{r.name}</div>
                        <Badge className="bg-slate-700 text-slate-400 border-slate-600 text-xs mt-1">{r.type}</Badge>
                      </div>
                      {r.url && (
                        <Button asChild size="sm" variant="ghost" className="text-indigo-400 hover:text-indigo-300 text-xs">
                          <a href={r.url} target="_blank" rel="noopener noreferrer">Visit →</a>
                        </Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
