"use client";
// frontend/app/(student)/companies/[slug]/page.tsx
// Company Preparation Hub

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building2, Users, TrendingUp, BookOpen, Code2, Trophy,
  Star, Clock, ChevronRight, Play, Download, Brain,
  CheckCircle, AlertCircle, MessageSquare
} from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";

interface Company {
  id: string; name: string; slug: string; logo: string;
  description: string; website: string; hiringProcess: string;
  examPattern: { sections: string[]; duration: number; totalQuestions: number; negativeMarking: boolean };
  packages: { min: number; max: number; currency: string };
  locations: string[];
  _count: { questions: number; tests: number };
}

interface InterviewExperience {
  id: string; title: string; role: string; result: string;
  year: number; difficulty: string; rounds: { name: string; description: string }[];
  experience: string; createdAt: string;
}

function RoundBadge({ result }: { result: string }) {
  const styles: Record<string, string> = {
    selected: "bg-green-500/10 text-green-400 border-green-500/20",
    rejected: "bg-red-500/10 text-red-400 border-red-500/20",
    "on-hold": "bg-amber-500/10 text-amber-400 border-amber-500/20",
  };
  return <Badge className={styles[result?.toLowerCase()] || "bg-slate-800 text-slate-400 border-slate-700"}>{result}</Badge>;
}

export default function CompanyPage() {
  const { slug } = useParams();
  const [company, setCompany] = useState<Company | null>(null);
  const [experiences, setExperiences] = useState<InterviewExperience[]>([]);
  const [questions, setQuestions] = useState<unknown[]>([]);
  const [tests, setTests] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/companies/${slug}`),
      api.get(`/companies/${slug}/experiences?limit=10`),
      api.get(`/companies/${slug}/questions?limit=10`),
      api.get(`/companies/${slug}/tests`),
    ]).then(([cRes, eRes, qRes, tRes]) => {
      setCompany(cRes.data.data);
      setExperiences(eRes.data.data);
      setQuestions(qRes.data.data?.questions || []);
      setTests(tRes.data.data || []);
      setLoading(false);
    });
  }, [slug]);

  if (loading) return (
    <div className="min-h-screen bg-[#020817] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
    </div>
  );

  if (!company) return null;

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-start gap-6">
            <div className="w-20 h-20 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-4xl font-black text-white flex-shrink-0">
              {company.name[0]}
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1 className="text-3xl font-black text-white">{company.name}</h1>
                <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
                  {company._count.questions} Questions
                </Badge>
                <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/20">
                  {company._count.tests} Mock Tests
                </Badge>
              </div>
              <p className="text-slate-400 mb-3">{company.description}</p>
              <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                <span className="flex items-center gap-1">
                  <TrendingUp className="h-4 w-4 text-green-400" />
                  ₹{company.packages.min}–{company.packages.max} {company.packages.currency}
                </span>
                <span className="flex items-center gap-1">
                  <Building2 className="h-4 w-4 text-blue-400" />
                  {company.locations.join(", ")}
                </span>
              </div>
            </div>
            <Button asChild className="bg-indigo-600 hover:bg-indigo-700 flex-shrink-0">
              <Link href={`/mock-tests?company=${company.id}`}>
                <Trophy className="h-4 w-4 mr-2" /> Mock Tests
              </Link>
            </Button>
          </div>
        </motion.div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-slate-900 border border-slate-800">
            {["overview", "questions", "tests", "experiences", "ai-simulator"].map((tab) => (
              <TabsTrigger key={tab} value={tab} className="capitalize data-[state=active]:bg-indigo-600">
                {tab.replace("-", " ")}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><BookOpen className="h-4 w-4 text-indigo-400" /> Hiring Process</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-slate-300 text-sm leading-relaxed">{company.hiringProcess}</p>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><Clock className="h-4 w-4 text-purple-400" /> Exam Pattern</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm"><span className="text-slate-400">Duration</span><span className="text-white">{company.examPattern.duration} min</span></div>
                  <div className="flex justify-between text-sm"><span className="text-slate-400">Questions</span><span className="text-white">{company.examPattern.totalQuestions || "Varies"}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-slate-400">Negative Marking</span><span className={company.examPattern.negativeMarking ? "text-red-400" : "text-green-400"}>{company.examPattern.negativeMarking ? "Yes" : "No"}</span></div>
                  <div className="mt-3">
                    <div className="text-slate-400 text-sm mb-2">Sections:</div>
                    <div className="flex flex-wrap gap-2">
                      {company.examPattern.sections?.map((s) => (
                        <Badge key={s} className="bg-slate-800 text-slate-300 border-slate-700 text-xs">{s}</Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Quick practice links */}
            <Card className="bg-slate-900/50 border-slate-800">
              <CardHeader><CardTitle className="text-white text-base">Quick Practice</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {["Aptitude", "Reasoning", "Verbal", "Coding"].map((s) => (
                    <Link key={s} href={`/question-bank?company=${company.id}&category=${s.toUpperCase()}`}>
                      <div className="p-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 transition-all text-center cursor-pointer">
                        <div className="text-white font-medium text-sm">{s}</div>
                        <div className="text-slate-500 text-xs mt-1">Practice →</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Interview Experiences */}
          <TabsContent value="experiences" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-white font-bold">Interview Experiences</h3>
              <Button asChild variant="outline" className="border-slate-700 text-slate-300">
                <Link href={`/companies/${slug}/share-experience`}>+ Share Your Experience</Link>
              </Button>
            </div>
            {experiences.map((exp) => (
              <Card key={exp.id} className="bg-slate-900/50 border-slate-800">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <h4 className="text-white font-bold">{exp.title}</h4>
                      <div className="text-slate-400 text-sm">{exp.role} • {exp.year}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <RoundBadge result={exp.result} />
                      <Badge className="bg-slate-800 text-slate-400 border-slate-700 text-xs">{exp.difficulty}</Badge>
                    </div>
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed line-clamp-4">{exp.experience}</p>
                  {exp.rounds && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {exp.rounds.map((r: { name: string }) => (
                        <Badge key={r.name} className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-xs">{r.name}</Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* AI Interview Simulator */}
          <TabsContent value="ai-simulator">
            <Card className="bg-gradient-to-br from-indigo-950/40 to-purple-950/40 border-indigo-800/30">
              <CardContent className="p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 flex items-center justify-center mx-auto">
                  <Brain className="h-8 w-8 text-indigo-400" />
                </div>
                <h3 className="text-2xl font-black text-white">AI Interview Simulator</h3>
                <p className="text-slate-400 max-w-md mx-auto">
                  Practice real {company.name} interview questions with our AI interviewer. Get instant feedback and improve your performance.
                </p>
                <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white">
                  <Link href={`/ai-tutor?feature=interview&company=${company.name}`}>
                    <Play className="h-4 w-4 mr-2" /> Start {company.name} Mock Interview
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
