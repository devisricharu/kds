"use client";
import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search, Filter, BookmarkPlus, BookmarkCheck, ChevronDown,
  ChevronUp, CheckCircle, Clock, Brain, Code2, Zap, X
} from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useDebounce } from "@/hooks/useDebounce";
import ReactMarkdown from "react-markdown";

const CATEGORIES = ["All", "APTITUDE", "REASONING", "ENGLISH", "DSA", "CORE_CS", "PROGRAMMING"];
const DIFFICULTIES = ["All", "EASY", "MEDIUM", "HARD"];

interface Question {
  id: string; title: string; description: string; type: string;
  category: string; difficulty: string; options: Array<{ id: string; text: string }>;
  tags: string[]; estimatedTime: number; isPremium: boolean;
  totalAttempts: number; accuracy: number | null;
  progress: { isCorrect: boolean; attempts: number } | null;
  explanation?: string; alternativeMethod?: string; shortcutMethod?: string;
}

function DifficultyBadge({ level }: { level: string }) {
  const styles = { EASY: "bg-green-500/10 text-green-400 border-green-500/20", MEDIUM: "bg-amber-500/10 text-amber-400 border-amber-500/20", HARD: "bg-red-500/10 text-red-400 border-red-500/20" };
  return <Badge className={styles[level as keyof typeof styles] || ""}>{level}</Badge>;
}

function QuestionCard({ q, onBookmark, bookmarked }: {
  q: Question; onBookmark: (id: string) => void; bookmarked: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleAttempt = async (optionId: string) => {
    if (revealed) return;
    setSelected(optionId);
    setSubmitting(true);
    try {
      await api.post(`/questions/${q.id}/attempt`, { selectedOption: optionId, timeTaken: 30 });
      setRevealed(true);
    } catch { toast.error("Failed to record attempt"); }
    setSubmitting(false);
  };

  const isCorrect = (optId: string) => {
    // In practice mode, show result from server; for display we check progress
    return revealed && q.progress?.isCorrect && selected === optId;
  };

  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <Card className={`bg-slate-900/50 border-slate-800 hover:border-slate-700 transition-all ${q.progress?.isCorrect ? "border-l-2 border-l-green-500" : q.progress?.attempts ? "border-l-2 border-l-red-500" : ""}`}>
        <CardContent className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex flex-wrap items-center gap-2">
              <DifficultyBadge level={q.difficulty} />
              <Badge className="bg-slate-800 text-slate-400 border-slate-700 text-xs">{q.category}</Badge>
              {q.isPremium && <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 text-xs">⭐ Premium</Badge>}
              {q.progress?.isCorrect && <CheckCircle className="h-4 w-4 text-green-400" />}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {q.estimatedTime && (
                <span className="text-slate-500 text-xs flex items-center gap-1">
                  <Clock className="h-3 w-3" />{q.estimatedTime}s
                </span>
              )}
              <button onClick={() => onBookmark(q.id)} className="text-slate-500 hover:text-amber-400 transition-colors">
                {bookmarked ? <BookmarkCheck className="h-4 w-4 text-amber-400" /> : <BookmarkPlus className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Question */}
          <p className="text-white text-sm leading-relaxed mb-4 whitespace-pre-wrap">{q.description}</p>

          {/* MCQ Options */}
          {q.type === "MCQ" && q.options && (
            <div className="space-y-2 mb-4">
              {q.options.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => handleAttempt(opt.id)}
                  disabled={revealed || submitting}
                  className={`w-full text-left p-3 rounded-lg border text-sm transition-all ${
                    selected === opt.id && revealed
                      ? q.progress?.isCorrect ? "border-green-500 bg-green-500/10 text-green-300" : "border-red-500 bg-red-500/10 text-red-300"
                      : selected === opt.id ? "border-indigo-500 bg-indigo-500/10 text-white"
                      : "border-slate-700 bg-slate-800/50 text-slate-300 hover:border-slate-600 hover:bg-slate-800"
                  } ${revealed ? "cursor-default" : "cursor-pointer"}`}
                >
                  <span className="font-mono text-indigo-400 mr-2">{opt.id.toUpperCase()}.</span>
                  {opt.text}
                </button>
              ))}
            </div>
          )}

          {/* Tags */}
          {q.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {q.tags.map((tag) => (
                <span key={tag} className="text-xs text-slate-600 bg-slate-800/50 px-2 py-0.5 rounded">#{tag}</span>
              ))}
            </div>
          )}

          {/* Expand explanation */}
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-indigo-400 text-xs hover:text-indigo-300 transition-colors"
          >
            <Brain className="h-3 w-3" />
            {expanded ? "Hide" : "Show"} Explanation
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>

          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-3 space-y-3">
                  {q.explanation && (
                    <div className="p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                      <div className="text-green-400 text-xs font-bold mb-1">✅ Explanation</div>
                      <p className="text-slate-300 text-sm">{q.explanation}</p>
                    </div>
                  )}
                  {q.shortcutMethod && (
                    <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                      <div className="text-amber-400 text-xs font-bold mb-1">⚡ Shortcut</div>
                      <p className="text-slate-300 text-sm">{q.shortcutMethod}</p>
                    </div>
                  )}
                  {q.alternativeMethod && (
                    <div className="p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/20">
                      <div className="text-indigo-400 text-xs font-bold mb-1">🔄 Alternative Method</div>
                      <p className="text-slate-300 text-sm">{q.alternativeMethod}</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Stats */}
          {q.totalAttempts > 0 && (
            <div className="mt-3 flex items-center gap-3 text-xs text-slate-600">
              <span>{q.totalAttempts.toLocaleString()} attempts</span>
              {q.accuracy !== null && <span>{q.accuracy}% accuracy</span>}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function QuestionBankPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());

  const [filters, setFilters] = useState({
    search: "",
    category: searchParams.get("category") || "All",
    difficulty: "All",
    companyId: searchParams.get("company") || "",
  });

  const debouncedSearch = useDebounce(filters.search, 400);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 15 };
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.category !== "All") params.category = filters.category;
      if (filters.difficulty !== "All") params.difficulty = filters.difficulty;
      if (filters.companyId) params.companyId = filters.companyId;

      const res = await api.get("/questions", { params });
      setQuestions(res.data.data);
      setTotalPages(res.data.pagination.pages);
      setTotal(res.data.pagination.total);
    } catch { toast.error("Failed to load questions"); }
    setLoading(false);
  }, [page, debouncedSearch, filters.category, filters.difficulty, filters.companyId]);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  const handleBookmark = async (questionId: string) => {
    try {
      if (bookmarks.has(questionId)) {
        await api.delete(`/users/bookmarks/${questionId}`);
        setBookmarks((prev) => { const s = new Set(prev); s.delete(questionId); return s; });
      } else {
        await api.post("/users/bookmarks", { questionId });
        setBookmarks((prev) => new Set([...prev, questionId]));
      }
    } catch { toast.error("Failed to update bookmark"); }
  };

  const clearFilters = () => {
    setFilters({ search: "", category: "All", difficulty: "All", companyId: "" });
    setPage(1);
  };

  const activeFilters = [filters.category !== "All", filters.difficulty !== "All", filters.companyId].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-white">Question Bank</h1>
            <p className="text-slate-400 text-sm">{total.toLocaleString()} questions available</p>
          </div>
          <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
            <a href="/ai-tutor">
              <Brain className="h-4 w-4 mr-2" /> AI Doubt Solver
            </a>
          </Button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input
              placeholder="Search questions..."
              value={filters.search}
              onChange={(e) => { setFilters((f) => ({ ...f, search: e.target.value })); setPage(1); }}
              className="pl-9 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
            />
          </div>
          <Select value={filters.category} onValueChange={(v) => { setFilters((f) => ({ ...f, category: v })); setPage(1); }}>
            <SelectTrigger className="w-40 bg-slate-800 border-slate-700 text-white">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filters.difficulty} onValueChange={(v) => { setFilters((f) => ({ ...f, difficulty: v })); setPage(1); }}>
            <SelectTrigger className="w-36 bg-slate-800 border-slate-700 text-white">
              <SelectValue placeholder="Difficulty" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              {DIFFICULTIES.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          {activeFilters > 0 && (
            <Button variant="ghost" onClick={clearFilters} className="text-slate-400 hover:text-white border border-slate-700">
              <X className="h-4 w-4 mr-1" /> Clear ({activeFilters})
            </Button>
          )}
        </div>

        {/* Category quick-select */}
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.slice(1).map((cat) => (
            <button
              key={cat}
              onClick={() => { setFilters((f) => ({ ...f, category: f.category === cat ? "All" : cat })); setPage(1); }}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${filters.category === cat ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-700 text-slate-400 hover:border-slate-500"}`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Questions list */}
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-32 bg-slate-800/50 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : questions.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-4xl mb-4">🔍</div>
            <div className="text-white font-bold text-lg">No questions found</div>
            <div className="text-slate-400 text-sm mt-2">Try adjusting your filters</div>
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q) => (
              <QuestionCard key={q.id} q={q} onBookmark={handleBookmark} bookmarked={bookmarks.has(q.id)} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <Button variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="border-slate-700 text-slate-300">Previous</Button>
            <span className="text-slate-400 text-sm">Page {page} of {totalPages}</span>
            <Button variant="outline" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="border-slate-700 text-slate-300">Next</Button>
          </div>
        )}
      </div>
    </div>
  );
}
