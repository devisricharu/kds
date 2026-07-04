"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Clock, Flag, ChevronLeft, ChevronRight, Send, Maximize, Minimize,
  AlertTriangle, CheckCircle, Circle, SkipForward, BookmarkPlus
} from "lucide-react";
import { useSocket } from "@/hooks/useSocket";
import { api } from "@/lib/api";
import { toast } from "sonner";

// ─── TYPES ────────────────────────────────────────────────────
interface Question {
  id: string;
  title: string;
  description: string;
  type: "MCQ" | "CODING";
  options: Array<{ id: string; text: string }>;
  difficulty: string;
  estimatedTime: number;
  marks: number;
  section?: string;
}

interface Answer {
  selectedOption?: string;
  timeTaken: number;
  flagged?: boolean;
}

type QuestionStatus = "unattempted" | "attempted" | "flagged" | "skipped";

// ─── TIMER ────────────────────────────────────────────────────
function useTimer(totalSeconds: number, onExpire: () => void) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(intervalRef.current);
          onExpire();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [onExpire]);

  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;
  const percentage = (remaining / totalSeconds) * 100;

  return { remaining, hours, minutes, seconds, percentage };
}

// ─── NAVIGATION PALETTE ───────────────────────────────────────
function QuestionPalette({
  questions, answers, current, onNavigate,
}: {
  questions: Question[];
  answers: Record<string, Answer>;
  current: number;
  onNavigate: (i: number) => void;
}) {
  const getStatus = (q: Question, i: number): QuestionStatus => {
    const a = answers[q.id];
    if (!a) return i === current ? "unattempted" : "unattempted";
    if (a.flagged) return "flagged";
    if (a.selectedOption) return "attempted";
    return "unattempted";
  };

  const statusStyles: Record<QuestionStatus, string> = {
    attempted: "bg-green-600 text-white border-green-600",
    flagged: "bg-amber-500 text-white border-amber-500",
    skipped: "bg-slate-600 text-white border-slate-600",
    unattempted: "bg-slate-800 text-slate-400 border-slate-700",
  };

  const counts = {
    attempted: questions.filter((q) => answers[q.id]?.selectedOption).length,
    flagged: questions.filter((q) => answers[q.id]?.flagged).length,
    unattempted: questions.filter((q) => !answers[q.id]?.selectedOption).length,
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-4">
      {/* Legend */}
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-600" /><span className="text-slate-400">{counts.attempted} Done</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-500" /><span className="text-slate-400">{counts.flagged} Flagged</span></div>
        <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-700" /><span className="text-slate-400">{counts.unattempted} Left</span></div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-5 gap-1.5 max-h-80 overflow-y-auto pr-1">
        {questions.map((q, i) => (
          <button
            key={q.id}
            onClick={() => onNavigate(i)}
            className={`w-10 h-10 rounded-lg text-xs font-bold border transition-all ${statusStyles[getStatus(q, i)]} ${current === i ? "ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-900" : "hover:opacity-80"}`}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── MAIN TEST ENGINE ─────────────────────────────────────────
export default function TestPage() {
  const { testId } = useParams();
  const router = useRouter();
  const socket = useSocket();

  const [loading, setLoading] = useState(true);
  const [attemptId, setAttemptId] = useState<string>("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [totalMarks, setTotalMarks] = useState(0);
  const [negativeMarking, setNegativeMarking] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tabWarnings, setTabWarnings] = useState(0);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMsg, setWarningMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const questionStartRef = useRef(Date.now());

  const q = questions[current];

  // ─── START TEST ───────────────────────────────────────────────
  useEffect(() => {
    api.post(`/tests/${testId}/start`).then((res) => {
      const d = res.data.data;
      setAttemptId(d.attemptId);
      setQuestions(d.questions.map((tq: { question: Question }) => tq.question));
      setDuration(d.duration * 60);
      setTotalMarks(d.totalMarks);
      setNegativeMarking(d.negativeMarking || 0);
      if (d.answers) setAnswers(d.answers);
      setLoading(false);
    }).catch(() => { toast.error("Failed to load test"); router.back(); });
  }, [testId, router]);

  // ─── SOCKET EVENTS ────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !attemptId) return;
    socket.emit("test:join", { attemptId });
  }, [socket, attemptId]);

  // ─── FULLSCREEN ───────────────────────────────────────────────
  const enterFullscreen = useCallback(() => {
    document.documentElement.requestFullscreen?.();
    setIsFullscreen(true);
  }, []);

  const exitFullscreen = useCallback(() => {
    document.exitFullscreen?.();
    setIsFullscreen(false);
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // ─── TAB VISIBILITY ───────────────────────────────────────────
  useEffect(() => {
    const handler = () => {
      if (document.hidden) {
        const newCount = tabWarnings + 1;
        setTabWarnings(newCount);
        setWarningMsg(`⚠️ Tab switch detected! Warning ${newCount}/3. Test will auto-submit after 3 warnings.`);
        setShowWarning(true);
        socket?.emit("test:tab_switch", { attemptId });
        if (newCount >= 3) handleSubmit();
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [tabWarnings, attemptId, socket]);

  // ─── ANSWER SELECTION ─────────────────────────────────────────
  const selectAnswer = useCallback((optionId: string) => {
    if (!q) return;
    const timeTaken = Math.floor((Date.now() - questionStartRef.current) / 1000);

    const updated = {
      ...answers,
      [q.id]: { ...answers[q.id], selectedOption: optionId, timeTaken },
    };
    setAnswers(updated);

    socket?.emit("test:save_answer", {
      attemptId, questionId: q.id, answer: optionId, timeTaken,
    });
  }, [q, answers, attemptId, socket]);

  const toggleFlag = useCallback(() => {
    if (!q) return;
    setAnswers((prev) => ({
      ...prev,
      [q.id]: { ...prev[q.id], flagged: !prev[q.id]?.flagged, timeTaken: prev[q.id]?.timeTaken || 0 },
    }));
  }, [q]);

  const navigate = useCallback((index: number) => {
    questionStartRef.current = Date.now();
    setCurrent(Math.max(0, Math.min(index, questions.length - 1)));
  }, [questions.length]);

  // ─── SUBMIT ───────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/tests/attempts/${attemptId}/submit`);
      router.push(`/mock-tests/${testId}/result?attempt=${attemptId}`);
    } catch (error) {
      toast.error("Failed to submit. Please try again.");
      setSubmitting(false);
    }
  }, [attemptId, testId, router, submitting]);

  // ─── TIMER EXPIRE ─────────────────────────────────────────────
  const handleTimeExpire = useCallback(() => {
    toast.warning("Time's up! Submitting your test...");
    handleSubmit();
  }, [handleSubmit]);

  const { hours, minutes, seconds, percentage: timerPct } = useTimer(duration, handleTimeExpire);
  const isLowTime = hours === 0 && minutes < 5;

  const attempted = Object.values(answers).filter((a) => a.selectedOption).length;
  const flagged = Object.values(answers).filter((a) => a.flagged).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020817] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto" />
          <p className="text-slate-400">Loading your test...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020817] text-white select-none">

      {/* ─── WARNING OVERLAY ─── */}
      <AnimatePresence>
        {showWarning && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className="fixed top-0 left-0 right-0 z-50 bg-red-600 text-white text-center py-3 font-medium"
          >
            {warningMsg}
            <button onClick={() => setShowWarning(false)} className="ml-4 underline text-sm">Dismiss</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── HEADER ─── */}
      <div className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-slate-400 text-sm hidden md:block">
              Q {current + 1}/{questions.length}
            </span>
            <Progress value={((current + 1) / questions.length) * 100} className="w-32 h-2 bg-slate-800 hidden md:block" />
          </div>

          {/* Timer */}
          <div className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-lg ${isLowTime ? "bg-red-500/20 text-red-400 animate-pulse" : "bg-slate-800 text-white"}`}>
            <Clock className="h-5 w-5" />
            {String(hours).padStart(2, "0")}:{String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
          </div>

          <div className="flex items-center gap-2">
            <Badge className="bg-green-500/10 text-green-400 border-green-500/20 hidden sm:flex">
              {attempted}/{questions.length} done
            </Badge>
            {flagged > 0 && (
              <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20 hidden sm:flex">
                {flagged} flagged
              </Badge>
            )}
            <Button
              variant="ghost" size="icon"
              onClick={isFullscreen ? exitFullscreen : enterFullscreen}
              className="text-slate-400 hover:text-white"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </Button>
            <Button
              onClick={() => setShowSubmitDialog(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              disabled={submitting}
            >
              <Send className="h-4 w-4 mr-2" /> Submit
            </Button>
          </div>
        </div>
        <Progress
          value={timerPct}
          className={`h-0.5 mt-2 ${isLowTime ? "bg-red-900" : "bg-slate-800"}`}
        />
      </div>

      {/* ─── BODY ─── */}
      <div className="max-w-7xl mx-auto px-4 py-6 grid lg:grid-cols-4 gap-6">

        {/* Question Panel */}
        <div className="lg:col-span-3 space-y-6">
          <AnimatePresence mode="wait">
            {q && (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <Card className="bg-slate-900/50 border-slate-800">
                  <CardContent className="p-6 md:p-8">
                    {/* Meta */}
                    <div className="flex flex-wrap items-center gap-2 mb-6">
                      <Badge className={`text-xs ${q.difficulty === "EASY" ? "bg-green-500/10 text-green-400 border-green-500/20" : q.difficulty === "HARD" ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20"}`}>
                        {q.difficulty}
                      </Badge>
                      <Badge className="bg-slate-800 text-slate-400 border-slate-700 text-xs">
                        {q.marks} mark{q.marks > 1 ? "s" : ""}
                      </Badge>
                      {negativeMarking > 0 && (
                        <Badge className="bg-red-500/10 text-red-400 border-red-500/20 text-xs">
                          -{negativeMarking * q.marks} negative
                        </Badge>
                      )}
                      {q.estimatedTime && (
                        <Badge className="bg-blue-500/10 text-blue-400 border-blue-500/20 text-xs">
                          ~{q.estimatedTime}s
                        </Badge>
                      )}
                      {q.section && (
                        <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/20 text-xs">
                          {q.section}
                        </Badge>
                      )}
                    </div>

                    {/* Question text */}
                    <div className="prose prose-invert max-w-none mb-8">
                      <p className="text-white text-lg leading-relaxed whitespace-pre-wrap">{q.description}</p>
                    </div>

                    {/* Options */}
                    <div className="space-y-3">
                      {q.options?.map((opt) => {
                        const selected = answers[q.id]?.selectedOption === opt.id;
                        return (
                          <motion.button
                            key={opt.id}
                            onClick={() => selectAnswer(opt.id)}
                            whileHover={{ scale: 1.005 }}
                            whileTap={{ scale: 0.995 }}
                            className={`w-full text-left p-4 rounded-xl border-2 transition-all ${selected ? "border-indigo-500 bg-indigo-500/10 text-white" : "border-slate-700 bg-slate-800/50 text-slate-300 hover:border-slate-500 hover:bg-slate-800"}`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${selected ? "border-indigo-500 bg-indigo-500" : "border-slate-600"}`}>
                                {selected && <div className="w-2 h-2 bg-white rounded-full" />}
                              </div>
                              <span className="text-sm md:text-base leading-relaxed">{opt.text}</span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation */}
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => navigate(current - 1)}
              disabled={current === 0}
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                onClick={toggleFlag}
                className={`${answers[q?.id]?.flagged ? "text-amber-400" : "text-slate-500"} hover:text-amber-400`}
              >
                <Flag className="h-4 w-4 mr-1" />
                {answers[q?.id]?.flagged ? "Unflag" : "Flag"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setAnswers((prev) => {
                    const { [q.id]: _, ...rest } = prev;
                    return rest;
                  });
                }}
                className="text-slate-500 hover:text-red-400"
              >
                Clear
              </Button>
            </div>

            <Button
              onClick={() => {
                if (current === questions.length - 1) setShowSubmitDialog(true);
                else navigate(current + 1);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {current === questions.length - 1 ? (
                <><Send className="h-4 w-4 mr-1" /> Submit</>
              ) : (
                <>Next <ChevronRight className="h-4 w-4 ml-1" /></>
              )}
            </Button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <QuestionPalette
            questions={questions}
            answers={answers}
            current={current}
            onNavigate={navigate}
          />

          {/* Test summary */}
          <Card className="bg-slate-900/50 border-slate-800">
            <CardContent className="p-4 space-y-3 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Total Questions</span>
                <span className="text-white font-medium">{questions.length}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Attempted</span>
                <span className="text-green-400 font-medium">{attempted}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Flagged</span>
                <span className="text-amber-400 font-medium">{flagged}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Unattempted</span>
                <span className="text-red-400 font-medium">{questions.length - attempted}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Tab Warnings</span>
                <span className={`font-medium ${tabWarnings > 0 ? "text-red-400" : "text-white"}`}>{tabWarnings}/3</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ─── SUBMIT DIALOG ─── */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent className="bg-slate-900 border-slate-800 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-indigo-400" /> Submit Test
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400 space-y-2">
              <p>Are you sure you want to submit?</p>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-green-400">{attempted}</div>
                  <div className="text-xs text-slate-400">Attempted</div>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-center">
                  <div className="text-2xl font-bold text-red-400">{questions.length - attempted}</div>
                  <div className="text-xs text-slate-400">Unattempted</div>
                </div>
              </div>
              {questions.length - attempted > 0 && (
                <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mt-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span className="text-amber-300 text-xs">You have {questions.length - attempted} unattempted question(s). These will be marked as zero.</span>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-slate-700 text-slate-300 hover:bg-slate-800">
              Review Answers
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {submitting ? "Submitting..." : "Submit Now"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
