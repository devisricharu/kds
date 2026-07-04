"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Brain, Send, Mic, Paperclip, RotateCcw, Copy, ThumbsUp,
  ThumbsDown, Sparkles, BookOpen, Code2, Calculator, Users,
  Loader2, ChevronRight, Plus
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  feature: string;
}

const FEATURES = [
  { id: "tutor", label: "AI Tutor", icon: Brain, color: "text-indigo-400", desc: "Ask any placement doubt" },
  { id: "doubt_solver", label: "Doubt Solver", icon: BookOpen, color: "text-green-400", desc: "Step-by-step solutions" },
  { id: "coding", label: "Coding Help", icon: Code2, color: "text-cyan-400", desc: "Debug & optimize code" },
  { id: "career", label: "Career Advice", icon: Users, color: "text-purple-400", desc: "Placement strategy" },
];

const QUICK_PROMPTS = [
  "Explain Pipes & Cisterns with shortcuts",
  "What is the Time Complexity of QuickSort?",
  "Explain DBMS ACID properties with examples",
  "How to approach Seating Arrangement questions?",
  "Explain Binary Search with code in Python",
  "What is CAP Theorem in distributed systems?",
  "Shortcuts for Profit & Loss problems",
  "Difference between TCP and UDP",
];

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  const [copied, setCopied] = useState(false);

  const copyContent = () => {
    navigator.clipboard.writeText(msg.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
    >
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 mt-1">
          <Brain className="h-4 w-4 text-white" />
        </div>
      )}

      <div className={`max-w-2xl space-y-1 ${isUser ? "items-end" : "items-start"} flex flex-col`}>
        <div className={`rounded-2xl px-4 py-3 ${isUser ? "bg-indigo-600 text-white rounded-tr-sm" : "bg-slate-800 text-slate-100 rounded-tl-sm"}`}>
          {isUser ? (
            <p className="text-sm leading-relaxed">{msg.content}</p>
          ) : (
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown
                components={{
                  code({ node, inline, className, children, ...props }: Record<string, unknown>) {
                    const match = /language-(\w+)/.exec((className as string) || "");
                    return !inline && match ? (
                      <SyntaxHighlighter
                        style={vscDarkPlus}
                        language={match[1]}
                        PreTag="div"
                        className="rounded-lg text-xs"
                        {...props}
                      >
                        {String(children).replace(/\n$/, "")}
                      </SyntaxHighlighter>
                    ) : (
                      <code className="bg-slate-700 px-1.5 py-0.5 rounded text-indigo-300 text-xs" {...props}>
                        {children as React.ReactNode}
                      </code>
                    );
                  },
                  p: ({ children }) => <p className="text-sm leading-relaxed mb-2 last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc list-inside space-y-1 text-sm mb-2">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 text-sm mb-2">{children}</ol>,
                  li: ({ children }) => <li className="text-sm">{children}</li>,
                  strong: ({ children }) => <strong className="text-white font-bold">{children}</strong>,
                  h1: ({ children }) => <h1 className="text-base font-bold text-white mb-2">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-sm font-bold text-white mb-1">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-sm font-semibold text-white mb-1">{children}</h3>,
                  blockquote: ({ children }) => <blockquote className="border-l-2 border-indigo-500 pl-3 text-slate-300 italic">{children}</blockquote>,
                }}
              >
                {msg.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {!isUser && (
          <div className="flex items-center gap-1 ml-1">
            <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-600 hover:text-slate-400" onClick={copyContent}>
              <Copy className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-600 hover:text-green-400">
              <ThumbsUp className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-600 hover:text-red-400">
              <ThumbsDown className="h-3 w-3" />
            </Button>
            {copied && <span className="text-xs text-green-400">Copied!</span>}
          </div>
        )}
      </div>

      {isUser && (
        <Avatar className="w-8 h-8 flex-shrink-0 mt-1">
          <AvatarFallback className="bg-slate-700 text-slate-300 text-xs">You</AvatarFallback>
        </Avatar>
      )}
    </motion.div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-3 items-start">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
        <Brain className="h-4 w-4 text-white" />
      </div>
      <div className="bg-slate-800 rounded-2xl rounded-tl-sm px-4 py-3">
        <div className="flex gap-1">
          {[0, 0.2, 0.4].map((delay, i) => (
            <motion.div
              key={i}
              className="w-2 h-2 bg-indigo-400 rounded-full"
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 0.8, repeat: Infinity, delay }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AiTutorPage() {
  const [sessions, setSessions] = useState<{ id: string; title: string }[]>([
    { id: uuid(), title: "New Conversation" }
  ]);
  const [activeSession, setActiveSession] = useState(sessions[0].id);
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [feature, setFeature] = useState("tutor");
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const currentMessages = messages[activeSession] || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentMessages, loading]);

  const addMessage = (msg: Message) => {
    setMessages((prev) => ({
      ...prev,
      [activeSession]: [...(prev[activeSession] || []), msg],
    }));
  };

  const sendMessage = async (text?: string) => {
    const content = (text || input).trim();
    if (!content || loading) return;

    setInput("");
    const userMsg: Message = { id: uuid(), role: "user", content, timestamp: new Date(), feature };
    addMessage(userMsg);

    // Update session title from first message
    if (!currentMessages.length) {
      setSessions((prev) => prev.map((s) => s.id === activeSession ? { ...s, title: content.slice(0, 40) } : s));
    }

    setLoading(true);

    try {
      const history = currentMessages.slice(-10).map((m) => ({ role: m.role, content: m.content }));

      const res = await api.post("/ai/chat", {
        message: content,
        sessionId: activeSession,
        feature,
        history,
      });

      const aiMsg: Message = {
        id: uuid(),
        role: "assistant",
        content: res.data.data.reply,
        timestamp: new Date(),
        feature,
      };
      addMessage(aiMsg);
    } catch (error) {
      toast.error("Failed to get response. Please try again.");
      addMessage({
        id: uuid(),
        role: "assistant",
        content: "I encountered an error. Please try again or rephrase your question.",
        timestamp: new Date(),
        feature,
      });
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const newSession = () => {
    const id = uuid();
    setSessions((prev) => [{ id, title: "New Conversation" }, ...prev]);
    setActiveSession(id);
  };

  return (
    <div className="min-h-screen bg-[#020817] text-white flex">

      {/* Sidebar */}
      <div className="w-64 bg-slate-900/50 border-r border-slate-800 flex flex-col hidden lg:flex">
        <div className="p-4 border-b border-slate-800">
          <Button onClick={newSession} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
            <Plus className="h-4 w-4 mr-2" /> New Chat
          </Button>
        </div>

        {/* Feature selector */}
        <div className="p-4 border-b border-slate-800 space-y-1">
          <p className="text-slate-500 text-xs uppercase tracking-wider mb-3">Mode</p>
          {FEATURES.map((f) => (
            <button
              key={f.id}
              onClick={() => setFeature(f.id)}
              className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-left transition-colors ${feature === f.id ? "bg-indigo-500/10 border border-indigo-500/20" : "hover:bg-slate-800"}`}
            >
              <f.icon className={`h-4 w-4 ${f.color}`} />
              <div>
                <div className="text-white text-sm font-medium">{f.label}</div>
                <div className="text-slate-500 text-xs">{f.desc}</div>
              </div>
            </button>
          ))}
        </div>

        {/* Sessions */}
        <ScrollArea className="flex-1 p-4">
          <p className="text-slate-500 text-xs uppercase tracking-wider mb-3">History</p>
          <div className="space-y-1">
            {sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveSession(s.id)}
                className={`w-full text-left p-2.5 rounded-lg text-sm transition-colors truncate ${activeSession === s.id ? "bg-slate-800 text-white" : "text-slate-400 hover:bg-slate-800/50"}`}
              >
                {s.title}
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col max-h-screen">

        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-white font-bold">DevAlgo AI Tutor</h1>
            <div className="flex items-center gap-1 text-xs text-green-400">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" /> Online — Powered by GPT-4o
            </div>
          </div>
          <Badge className="ml-auto bg-indigo-500/10 text-indigo-400 border-indigo-500/20 capitalize">
            {FEATURES.find((f) => f.id === feature)?.label}
          </Badge>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4 md:p-6">
          {currentMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full space-y-8 py-12">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring" }}
                className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center"
              >
                <Sparkles className="h-10 w-10 text-white" />
              </motion.div>
              <div className="text-center">
                <h2 className="text-2xl font-black text-white mb-2">How can I help you today?</h2>
                <p className="text-slate-400 text-sm max-w-md">
                  Ask me anything about Aptitude, Reasoning, DSA, Core CS, Coding, or Career Guidance.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="text-left p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 transition-all group"
                  >
                    <p className="text-slate-300 text-sm group-hover:text-white transition-colors">{prompt}</p>
                    <ChevronRight className="h-3 w-3 text-slate-600 group-hover:text-indigo-400 mt-1 transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6 max-w-4xl mx-auto">
              {currentMessages.map((msg) => <MessageBubble key={msg.id} msg={msg} />)}
              {loading && <TypingIndicator />}
              <div ref={bottomRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input area */}
        <div className="p-4 border-t border-slate-800">
          <div className="max-w-4xl mx-auto">
            <div className="flex gap-3 items-end">
              <div className="flex-1 relative">
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                  placeholder={`Ask ${FEATURES.find((f) => f.id === feature)?.label || "AI"}...`}
                  className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 pr-24 py-3 rounded-xl"
                  disabled={loading}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-slate-300">
                    <Paperclip className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <Button
                onClick={() => sendMessage()}
                disabled={!input.trim() || loading}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-11 w-11 p-0 flex-shrink-0"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-slate-600 text-xs text-center mt-2">
              AI can make mistakes. Verify critical information independently.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
