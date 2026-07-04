"use client";
import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Editor from "@monaco-editor/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Play, Send, RotateCcw, Brain, ChevronLeft, ChevronRight,
  CheckCircle, XCircle, Clock, Loader2, BookOpen, Lightbulb,
  Terminal, Settings, Maximize2
} from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

const LANGUAGES = [
  { id: "python", label: "Python", monacoId: "python" },
  { id: "javascript", label: "JavaScript", monacoId: "javascript" },
  { id: "java", label: "Java", monacoId: "java" },
  { id: "cpp", label: "C++", monacoId: "cpp" },
  { id: "c", label: "C", monacoId: "c" },
];

const STARTER_CODE: Record<string, string> = {
  python: `def solution(nums):
    # Write your solution here
    pass

# Test your solution
print(solution([1, 2, 3]))`,
  javascript: `function solution(nums) {
    // Write your solution here
}

// Test your solution
console.log(solution([1, 2, 3]));`,
  java: `class Solution {
    public int[] solution(int[] nums) {
        // Write your solution here
        return nums;
    }
}`,
  cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> solution(vector<int>& nums) {
        // Write your solution here
        return nums;
    }
};`,
  c: `#include <stdio.h>
#include <stdlib.h>

int* solution(int* nums, int numsSize, int* returnSize) {
    // Write your solution here
    *returnSize = numsSize;
    return nums;
}`,
};

interface TestCase {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

interface Question {
  id: string; title: string; description: string; difficulty: string;
  constraints: string; examples: Array<{ input: string; output: string; explanation: string }>;
  starterCode: Record<string, string>; testCases: TestCase[];
  category: string; tags: string[];
}

interface TestResult {
  passed: boolean; input: string; expectedOutput: string;
  actualOutput: string; executionTime?: number; error?: string;
}

export default function CodingProblemPage() {
  const { problemId } = useParams();
  const [question, setQuestion] = useState<Question | null>(null);
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState(STARTER_CODE.python);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [aiReview, setAiReview] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [activeTab, setActiveTab] = useState<"description" | "solution" | "discussion">("description");
  const [outputTab, setOutputTab] = useState<"testcases" | "output" | "ai">("testcases");
  const editorRef = useRef<unknown>(null);

  useEffect(() => {
    api.get(`/questions/${problemId}`).then((res) => {
      const q = res.data.data;
      setQuestion(q);
      if (q.starterCode?.python) setCode(q.starterCode.python);
    });
  }, [problemId]);

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    const starter = question?.starterCode?.[lang] || STARTER_CODE[lang] || "";
    setCode(starter);
  };

  const runCode = async () => {
    if (!code.trim()) return;
    setRunning(true);
    setOutputTab("output");
    try {
      const res = await api.post("/code/run", { code, language, questionId: question?.id });
      setTestResults(res.data.data.results || []);
    } catch {
      toast.error("Code execution failed");
      setTestResults([{ passed: false, input: "", expectedOutput: "", actualOutput: "", error: "Execution failed" }]);
    }
    setRunning(false);
  };

  const submitCode = async () => {
    if (!code.trim()) return;
    setSubmitting(true);
    setOutputTab("output");
    try {
      const res = await api.post("/code/submit", { code, language, questionId: question?.id });
      const { results, allPassed, xpEarned } = res.data.data;
      setTestResults(results);
      if (allPassed) {
        toast.success(`All test cases passed! +${xpEarned} XP`);
      } else {
        toast.error(`${results.filter((r: TestResult) => !r.passed).length} test cases failed`);
      }
    } catch {
      toast.error("Submission failed");
    }
    setSubmitting(false);
  };

  const getAiReview = async () => {
    if (!code.trim() || !question) return;
    setLoadingAi(true);
    setOutputTab("ai");
    try {
      const res = await api.post("/ai/review-code", {
        code, language, problem: question.description,
      });
      setAiReview(res.data.data.review);
    } catch { toast.error("AI review failed"); }
    setLoadingAi(false);
  };

  const resetCode = () => {
    const starter = question?.starterCode?.[language] || STARTER_CODE[language] || "";
    setCode(starter);
  };

  if (!question) return (
    <div className="min-h-screen bg-[#020817] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
    </div>
  );

  const diffColor = { EASY: "text-green-400", MEDIUM: "text-amber-400", HARD: "text-red-400" }[question.difficulty] || "";
  const passedCount = testResults.filter((r) => r.passed).length;

  return (
    <div className="h-screen bg-[#020817] text-white flex flex-col overflow-hidden">

      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 bg-slate-900/50 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="text-slate-400">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-white font-medium text-sm">{question.title}</span>
          <span className={`text-xs font-bold ${diffColor}`}>{question.difficulty}</span>
        </div>
        <div className="flex items-center gap-2">
          <Select value={language} onValueChange={handleLanguageChange}>
            <SelectTrigger className="w-36 bg-slate-800 border-slate-700 text-white h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 text-white">
              {LANGUAGES.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" onClick={resetCode} className="text-slate-400 hover:text-white h-8 w-8">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button onClick={runCode} disabled={running} variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 h-8 text-sm">
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Play className="h-3.5 w-3.5 mr-1" />}
            Run
          </Button>
          <Button onClick={submitCode} disabled={submitting} className="bg-green-600 hover:bg-green-700 text-white h-8 text-sm">
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Send className="h-3.5 w-3.5 mr-1" />}
            Submit
          </Button>
          <Button onClick={getAiReview} variant="outline" className="border-indigo-700 text-indigo-400 hover:bg-indigo-900/20 h-8 text-sm">
            <Brain className="h-3.5 w-3.5 mr-1" /> AI Review
          </Button>
        </div>
      </div>

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left panel — Problem description */}
        <div className="w-96 flex-shrink-0 border-r border-slate-800 flex flex-col overflow-hidden">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex flex-col flex-1 overflow-hidden">
            <TabsList className="bg-slate-900 border-b border-slate-800 rounded-none justify-start px-2 h-10 flex-shrink-0">
              <TabsTrigger value="description" className="text-xs">Description</TabsTrigger>
              <TabsTrigger value="solution" className="text-xs">Hints</TabsTrigger>
              <TabsTrigger value="discussion" className="text-xs">Discussion</TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto">
              <TabsContent value="description" className="p-4 m-0 space-y-4">
                <div>
                  <h2 className="text-white font-bold text-lg mb-3">{question.title}</h2>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {question.tags.map((tag) => <Badge key={tag} className="bg-slate-800 text-slate-400 border-slate-700 text-xs">{tag}</Badge>)}
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">{question.description}</p>
                </div>

                {question.examples?.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-white font-semibold text-sm">Examples</h3>
                    {question.examples.map((ex, i) => (
                      <div key={i} className="bg-slate-800 rounded-lg p-3 text-xs font-mono space-y-1">
                        <div><span className="text-slate-500">Input:</span> <span className="text-white">{ex.input}</span></div>
                        <div><span className="text-slate-500">Output:</span> <span className="text-green-400">{ex.output}</span></div>
                        {ex.explanation && <div className="text-slate-400 font-sans">{ex.explanation}</div>}
                      </div>
                    ))}
                  </div>
                )}

                {question.constraints && (
                  <div>
                    <h3 className="text-white font-semibold text-sm mb-2">Constraints</h3>
                    <div className="bg-slate-800 rounded-lg p-3 text-xs font-mono text-slate-300 whitespace-pre-wrap">{question.constraints}</div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="solution" className="p-4 m-0 space-y-3">
                <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-sm mb-2"><Lightbulb className="h-4 w-4" /> Approach</div>
                  <p className="text-slate-300 text-sm">Think about the brute force first. Then optimize with the right data structure.</p>
                </div>
                <Button onClick={getAiReview} className="w-full bg-indigo-600 hover:bg-indigo-700">
                  <Brain className="h-4 w-4 mr-2" /> Get AI Hint
                </Button>
              </TabsContent>
            </div>
          </Tabs>
        </div>

        {/* Right panel — Editor + Output */}
        <div className="flex-1 flex flex-col overflow-hidden">

          {/* Monaco Editor */}
          <div className="flex-1 overflow-hidden">
            <Editor
              height="100%"
              language={LANGUAGES.find((l) => l.id === language)?.monacoId || "python"}
              value={code}
              onChange={(v) => setCode(v || "")}
              onMount={(editor) => { editorRef.current = editor; }}
              theme="vs-dark"
              options={{
                fontSize: 14, fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                minimap: { enabled: false }, scrollBeyondLastLine: false,
                lineNumbers: "on", wordWrap: "on", automaticLayout: true,
                tabSize: 4, insertSpaces: true, formatOnType: true,
                bracketPairColorization: { enabled: true },
                padding: { top: 12 },
              }}
            />
          </div>

          {/* Output panel */}
          <div className="h-52 border-t border-slate-800 flex flex-col">
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-800 bg-slate-900/50 flex-shrink-0">
              <button onClick={() => setOutputTab("testcases")} className={`text-xs px-2 py-1 rounded transition-colors ${outputTab === "testcases" ? "bg-slate-700 text-white" : "text-slate-500 hover:text-slate-300"}`}>Test Cases</button>
              <button onClick={() => setOutputTab("output")} className={`text-xs px-2 py-1 rounded transition-colors ${outputTab === "output" ? "bg-slate-700 text-white" : "text-slate-500 hover:text-slate-300"}`}>
                Output {testResults.length > 0 && `(${passedCount}/${testResults.length})`}
              </button>
              <button onClick={() => setOutputTab("ai")} className={`text-xs px-2 py-1 rounded transition-colors ${outputTab === "ai" ? "bg-slate-700 text-white" : "text-slate-500 hover:text-slate-300"}`}>AI Review</button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {outputTab === "testcases" && (
                <div className="space-y-2">
                  {question.testCases?.filter((tc) => !tc.isHidden).map((tc, i) => (
                    <div key={i} className="bg-slate-800 rounded-lg p-2 text-xs font-mono">
                      <div className="text-slate-500">Case {i + 1}</div>
                      <div><span className="text-slate-400">Input:</span> <span className="text-white">{tc.input}</span></div>
                      <div><span className="text-slate-400">Expected:</span> <span className="text-green-400">{tc.expectedOutput}</span></div>
                    </div>
                  ))}
                  {!question.testCases?.length && <p className="text-slate-500 text-xs">No visible test cases. Run code to see output.</p>}
                </div>
              )}

              {outputTab === "output" && (
                <div className="space-y-2">
                  {running || submitting ? (
                    <div className="flex items-center gap-2 text-slate-400 text-xs"><Loader2 className="h-3 w-3 animate-spin" /> Running...</div>
                  ) : testResults.length === 0 ? (
                    <p className="text-slate-500 text-xs">Click Run or Submit to see results.</p>
                  ) : testResults.map((r, i) => (
                    <div key={i} className={`rounded-lg p-2 text-xs border ${r.passed ? "border-green-500/30 bg-green-500/5" : "border-red-500/30 bg-red-500/5"}`}>
                      <div className="flex items-center gap-1 mb-1">
                        {r.passed ? <CheckCircle className="h-3 w-3 text-green-400" /> : <XCircle className="h-3 w-3 text-red-400" />}
                        <span className={r.passed ? "text-green-400" : "text-red-400"}>Case {i + 1} {r.passed ? "Passed" : "Failed"}</span>
                        {r.executionTime && <span className="text-slate-500 ml-auto">{r.executionTime}ms</span>}
                      </div>
                      {!r.passed && r.error && <div className="text-red-300 font-mono">{r.error}</div>}
                      {!r.passed && !r.error && (
                        <div className="space-y-0.5 font-mono">
                          <div><span className="text-slate-400">Got:</span> <span className="text-red-300">{r.actualOutput}</span></div>
                          <div><span className="text-slate-400">Expected:</span> <span className="text-green-400">{r.expectedOutput}</span></div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {outputTab === "ai" && (
                <div>
                  {loadingAi ? (
                    <div className="flex items-center gap-2 text-slate-400 text-xs"><Loader2 className="h-3 w-3 animate-spin" /> Getting AI review...</div>
                  ) : aiReview ? (
                    <div className="text-slate-300 text-xs leading-relaxed whitespace-pre-wrap">{aiReview}</div>
                  ) : (
                    <p className="text-slate-500 text-xs">Click "AI Review" to get feedback on your code.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
