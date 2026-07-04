"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Brain, Code2, Trophy, Users, Zap, Star, ArrowRight, Play,
  CheckCircle, TrendingUp, BookOpen, Award, ChevronDown, Sparkles,
  Target, Clock, BarChart3, Shield, Globe, MessageSquare
} from "lucide-react";
import CountUp from "react-countup";
import { useInView } from "react-intersection-observer";

// ─── DATA ─────────────────────────────────────────────────────
const COMPANIES = [
  { name: "Google", logo: "/logos/google.svg" },
  { name: "Amazon", logo: "/logos/amazon.svg" },
  { name: "Microsoft", logo: "/logos/microsoft.svg" },
  { name: "TCS", logo: "/logos/tcs.svg" },
  { name: "Infosys", logo: "/logos/infosys.svg" },
  { name: "Wipro", logo: "/logos/wipro.svg" },
  { name: "Cognizant", logo: "/logos/cognizant.svg" },
  { name: "Accenture", logo: "/logos/accenture.svg" },
  { name: "IBM", logo: "/logos/ibm.svg" },
  { name: "Deloitte", logo: "/logos/deloitte.svg" },
];

const STATS = [
  { value: 150000, label: "Students Enrolled", suffix: "+" },
  { value: 50000, label: "Questions Available", suffix: "+" },
  { value: 2500, label: "Mock Tests Taken", suffix: "K+" },
  { value: 92, label: "Placement Rate", suffix: "%" },
];

const FEATURES = [
  { icon: Brain, title: "AI-Powered Learning", desc: "Personal AI tutor that adapts to your learning pace and style.", color: "from-purple-500 to-indigo-600" },
  { icon: Code2, title: "Real Coding Platform", desc: "Monaco editor with hidden test cases, AI review, and complexity analysis.", color: "from-blue-500 to-cyan-600" },
  { icon: Trophy, title: "Live Mock Tests", desc: "Fullscreen proctored tests with real-time rankings and detailed analytics.", color: "from-amber-500 to-orange-600" },
  { icon: Target, title: "Company-Specific Prep", desc: "Tailored preparation for 50+ companies with memory-based questions.", color: "from-green-500 to-emerald-600" },
  { icon: BarChart3, title: "Placement Analytics", desc: "Track your readiness score, weak areas, and improvement over time.", color: "from-pink-500 to-rose-600" },
  { icon: Award, title: "Verified Certificates", desc: "QR-coded certificates to showcase your achievements to recruiters.", color: "from-violet-500 to-purple-600" },
];

const TESTIMONIALS = [
  { name: "Priya Sharma", college: "VIT Vellore", company: "Amazon", package: "28 LPA", image: "/testimonials/1.jpg", text: "DevAlgo's AI tutor completely transformed my preparation. I cracked Amazon SDE-1 in my first attempt!" },
  { name: "Rahul Kumar", college: "NIT Trichy", company: "Microsoft", package: "32 LPA", image: "/testimonials/2.jpg", text: "The company-specific mock tests are incredible. Every question felt exactly like the real exam." },
  { name: "Ananya Reddy", college: "BITS Pilani", company: "Google", package: "45 LPA", image: "/testimonials/3.jpg", text: "The AI interview coach prepared me for every possible question. Got an offer from Google!" },
  { name: "Vikram Singh", college: "IIT Bombay", company: "Flipkart", package: "25 LPA", image: "/testimonials/4.jpg", text: "Went from zero DSA knowledge to Flipkart SDE in 4 months using DevAlgo.", },
];

const PRICING = [
  {
    name: "Free", price: 0, period: "",
    features: ["100 Questions/day", "5 Mock Tests/month", "Basic Analytics", "Community Support"],
    cta: "Get Started", highlighted: false,
  },
  {
    name: "Pro", price: 999, period: "/month",
    features: ["Unlimited Questions", "Unlimited Mock Tests", "AI Tutor (100 msg/day)", "Company Prep Hub", "AI Resume Analyzer", "Priority Support", "Verified Certificates"],
    cta: "Start Pro", highlighted: true, badge: "Most Popular",
  },
  {
    name: "Enterprise", price: 1999, period: "/month",
    features: ["Everything in Pro", "Unlimited AI Conversations", "Live Classes Access", "1-on-1 Mentor Sessions", "Interview Guarantee Program", "Placement Assistance"],
    cta: "Go Enterprise", highlighted: false,
  },
];

const FAQS = [
  { q: "Is DevAlgo suitable for freshers?", a: "Absolutely! DevAlgo is designed specifically for engineering students and freshers targeting their first placement." },
  { q: "How is DevAlgo different from LeetCode?", a: "DevAlgo combines LeetCode-style coding with aptitude, reasoning, English, and company-specific prep — everything you need for Indian campus placements." },
  { q: "Can I access DevAlgo on mobile?", a: "Yes! DevAlgo is a Progressive Web App (PWA) — install it on any device and study even offline." },
  { q: "Are the questions from real placement papers?", a: "Yes, our question bank includes memory-based questions from real placement exams, curated and verified by our team." },
  { q: "How does the AI Tutor work?", a: "Our AI Tutor is powered by GPT-4o and trained on placement prep context. Ask any doubt, get explanations, practice with AI-generated questions." },
];

// ─── ANIMATED BACKGROUND ──────────────────────────────────────
function AnimatedBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden -z-10">
      <div className="absolute inset-0 bg-[#020817]" />
      {/* Grid */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `linear-gradient(rgba(99,102,241,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.15) 1px, transparent 1px)`,
          backgroundSize: "50px 50px",
        }}
      />
      {/* Glows */}
      <motion.div
        className="absolute top-20 left-1/4 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl"
        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 6, repeat: Infinity }}
      />
      <motion.div
        className="absolute bottom-20 right-1/4 w-80 h-80 bg-purple-600/20 rounded-full blur-3xl"
        animate={{ scale: [1.2, 1, 1.2], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 8, repeat: Infinity }}
      />
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 w-64 h-64 bg-cyan-600/10 rounded-full blur-3xl"
        animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0.4, 0.2] }}
        transition={{ duration: 10, repeat: Infinity }}
      />
      {/* Floating particles */}
      {Array.from({ length: 20 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-indigo-400/40 rounded-full"
          style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%` }}
          animate={{
            y: [0, -30, 0],
            opacity: [0, 1, 0],
          }}
          transition={{
            duration: 3 + Math.random() * 4,
            repeat: Infinity,
            delay: Math.random() * 5,
          }}
        />
      ))}
    </div>
  );
}

// ─── LIVE COUNTER ─────────────────────────────────────────────
function LiveCounter() {
  const [count, setCount] = useState(150234);
  useEffect(() => {
    const interval = setInterval(() => {
      setCount((c) => c + Math.floor(Math.random() * 3));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/20 rounded-full px-4 py-2 text-sm text-green-400">
      <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
      <span className="font-medium">{count.toLocaleString()}</span>
      <span>students studying right now</span>
    </div>
  );
}

// ─── HERO ─────────────────────────────────────────────────────
function HeroSection() {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 500], [0, 150]);
  const opacity = useTransform(scrollY, [0, 300], [1, 0]);

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-20">
      <AnimatedBackground />
      <motion.div style={{ y, opacity }} className="relative z-10 text-center max-w-5xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-6"
        >
          <LiveCounter />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          <h1 className="text-5xl md:text-7xl font-black text-white leading-tight mb-6">
            Crack Your Dream{" "}
            <span className="relative">
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
                Placement
              </span>
              <motion.span
                className="absolute -bottom-1 left-0 h-1 bg-gradient-to-r from-indigo-500 to-cyan-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: "100%" }}
                transition={{ delay: 1, duration: 0.8 }}
              />
            </span>{" "}
            with AI
          </h1>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="text-xl text-slate-400 max-w-3xl mx-auto mb-10 leading-relaxed"
        >
          India's most advanced AI-powered placement platform. Master Aptitude, DSA, Core CS,
          and Coding with personalized AI guidance, real mock tests, and company-specific preparation.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="flex flex-col sm:flex-row gap-4 justify-center mb-16"
        >
          <Button
            asChild
            size="lg"
            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-lg px-8 py-6 rounded-xl shadow-lg shadow-indigo-500/25 transition-all"
          >
            <Link href="/sign-up">
              Start Free Today <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="border-slate-600 text-slate-300 hover:bg-slate-800 font-semibold text-lg px-8 py-6 rounded-xl"
          >
            <Link href="/demo">
              <Play className="mr-2 h-5 w-5" /> Watch Demo
            </Link>
          </Button>
        </motion.div>

        {/* Social proof */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="flex flex-wrap justify-center gap-6 text-sm text-slate-500"
        >
          {["No credit card required", "Free forever plan", "Cancel anytime"].map((t) => (
            <span key={t} className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" /> {t}
            </span>
          ))}
        </motion.div>
      </motion.div>

      {/* Scroll indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <ChevronDown className="h-6 w-6 text-slate-500" />
      </motion.div>
    </section>
  );
}

// ─── STATS ────────────────────────────────────────────────────
function StatsSection() {
  const [ref, inView] = useInView({ triggerOnce: true });
  return (
    <section ref={ref} className="py-20 bg-slate-900/50 border-y border-slate-800">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {STATS.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-4xl font-black text-white mb-2">
                {inView ? (
                  <CountUp end={stat.value} duration={2.5} separator="," suffix={stat.suffix} />
                ) : "0"}
              </div>
              <div className="text-slate-400 text-sm">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── COMPANY LOGOS ────────────────────────────────────────────
function CompanyLogos() {
  return (
    <section className="py-16 bg-[#020817]">
      <div className="max-w-6xl mx-auto px-6">
        <p className="text-center text-slate-500 text-sm mb-10 uppercase tracking-widest">
          Students placed at top companies
        </p>
        <div className="flex overflow-hidden">
          <motion.div
            className="flex gap-12 items-center"
            animate={{ x: ["0%", "-50%"] }}
            transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          >
            {[...COMPANIES, ...COMPANIES].map((c, i) => (
              <div key={i} className="flex-shrink-0 text-slate-500 font-bold text-xl hover:text-slate-300 transition-colors whitespace-nowrap">
                {c.name}
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ─── FEATURES ─────────────────────────────────────────────────
function FeaturesSection() {
  return (
    <section className="py-24 bg-[#020817]">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <Badge className="mb-4 bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
            <Sparkles className="h-3 w-3 mr-1" /> Platform Features
          </Badge>
          <h2 className="text-4xl font-black text-white mb-4">Everything You Need to Get Placed</h2>
          <p className="text-slate-400 max-w-2xl mx-auto">
            One platform replacing IndiaBIX + LeetCode + GFG + Coursera with the power of AI
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className="bg-slate-900/50 border-slate-800 hover:border-slate-600 transition-all group cursor-pointer">
                <CardContent className="p-6">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <feature.icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">{feature.title}</h3>
                  <p className="text-slate-400 text-sm leading-relaxed">{feature.desc}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── AI TUTOR PREVIEW ─────────────────────────────────────────
function AiTutorPreview() {
  const messages = [
    { role: "user", text: "Explain the concept of Pipes & Cisterns with a shortcut method" },
    { role: "ai", text: "Great topic! Here's the shortcut:\n\n**If A fills in X hours and B fills in Y hours:**\n\n⚡ **Combined rate = (X+Y) / XY hours**\n\nFor example: A = 6h, B = 12h → Combined = (6×12)/(6+12) = 72/18 = **4 hours**\n\n🎯 **Trick for leaks:** Treat the leak as a negative pipe. If a pipe fills in 10h and leak empties in 15h → Net = (10×15)/(15-10) = **30 hours**\n\nWant me to generate 5 practice questions on this?" },
    { role: "user", text: "Yes please!" },
  ];

  return (
    <section className="py-24 bg-slate-950">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <Badge className="mb-4 bg-purple-500/10 text-purple-400 border-purple-500/20">
              <Brain className="h-3 w-3 mr-1" /> AI Tutor
            </Badge>
            <h2 className="text-4xl font-black text-white mb-6">
              Your Personal AI Placement Coach, Available 24/7
            </h2>
            <p className="text-slate-400 mb-8 leading-relaxed">
              Powered by GPT-4o, our AI Tutor explains concepts, solves doubts, generates practice questions,
              conducts mock interviews, and creates personalized study plans — all in real-time.
            </p>
            <ul className="space-y-3">
              {["AI Doubt Solver", "AI Question Generator", "AI Study Planner", "AI Interview Coach", "AI Resume Analyzer", "AI Placement Predictor"].map((f) => (
                <li key={f} className="flex items-center gap-3 text-slate-300">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" /> {f}
                </li>
              ))}
            </ul>
          </div>

          {/* Chat UI */}
          <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
            <div className="flex items-center gap-3 p-4 border-b border-slate-800 bg-slate-900">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                <Brain className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-white text-sm font-medium">DevAlgo AI Tutor</div>
                <div className="text-green-400 text-xs flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" /> Online
                </div>
              </div>
            </div>
            <div className="p-4 space-y-4 max-h-80 overflow-y-auto">
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.3 }}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div className={`max-w-xs px-4 py-2 rounded-2xl text-sm ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white rounded-tr-sm"
                      : "bg-slate-800 text-slate-200 rounded-tl-sm"
                  }`}>
                    <pre className="whitespace-pre-wrap font-sans">{m.text}</pre>
                  </div>
                </motion.div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-800">
              <div className="flex gap-2">
                <Input placeholder="Ask your doubt..." className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500" />
                <Button className="bg-indigo-600 hover:bg-indigo-700 px-4">
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── TESTIMONIALS ─────────────────────────────────────────────
function TestimonialsSection() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setActive((a) => (a + 1) % TESTIMONIALS.length), 4000);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="py-24 bg-[#020817]">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black text-white mb-4">Success Stories</h2>
          <p className="text-slate-400">Real students, real placements</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className={`bg-slate-900/50 border-slate-800 h-full transition-all ${active === i ? "border-indigo-500/50 shadow-lg shadow-indigo-500/10" : ""}`}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-1 mb-4">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <Star key={j} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-slate-300 text-sm mb-6 leading-relaxed">"{t.text}"</p>
                  <div className="mt-auto">
                    <div className="font-bold text-white">{t.name}</div>
                    <div className="text-slate-500 text-xs">{t.college}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <Badge className="bg-green-500/10 text-green-400 border-green-500/20 text-xs">
                        {t.company} • {t.package}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── PRICING ──────────────────────────────────────────────────
function PricingSection() {
  return (
    <section className="py-24 bg-slate-950" id="pricing">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black text-white mb-4">Simple, Transparent Pricing</h2>
          <p className="text-slate-400">Start free. Upgrade when you're ready.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {PRICING.map((plan) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="relative"
            >
              {plan.badge && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10">
                  <Badge className="bg-indigo-600 text-white border-0 px-4 py-1">{plan.badge}</Badge>
                </div>
              )}
              <Card className={`h-full ${plan.highlighted ? "border-indigo-500 shadow-xl shadow-indigo-500/20 bg-indigo-950/30" : "border-slate-800 bg-slate-900/50"}`}>
                <CardContent className="p-8">
                  <h3 className="text-white font-bold text-xl mb-2">{plan.name}</h3>
                  <div className="mb-8">
                    <span className="text-4xl font-black text-white">
                      {plan.price === 0 ? "Free" : `₹${plan.price}`}
                    </span>
                    {plan.period && <span className="text-slate-400">{plan.period}</span>}
                  </div>
                  <ul className="space-y-3 mb-8">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-center gap-3 text-slate-300 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" /> {f}
                      </li>
                    ))}
                  </ul>
                  <Button
                    asChild
                    className={`w-full ${plan.highlighted ? "bg-indigo-600 hover:bg-indigo-700 text-white" : "bg-slate-800 hover:bg-slate-700 text-white"}`}
                  >
                    <Link href="/sign-up">{plan.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── FAQ ──────────────────────────────────────────────────────
function FaqSection() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="py-24 bg-[#020817]">
      <div className="max-w-3xl mx-auto px-6">
        <h2 className="text-4xl font-black text-white text-center mb-16">Frequently Asked Questions</h2>
        <div className="space-y-4">
          {FAQS.map((faq, i) => (
            <div key={i} className="border border-slate-800 rounded-xl overflow-hidden">
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between p-6 text-left text-white hover:bg-slate-900/50 transition-colors"
              >
                <span className="font-medium">{faq.q}</span>
                <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform ${open === i ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {open === i && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="overflow-hidden"
                  >
                    <p className="px-6 pb-6 text-slate-400 text-sm leading-relaxed">{faq.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── NEWSLETTER ───────────────────────────────────────────────
function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  return (
    <section className="py-24 bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 border-y border-slate-800">
      <div className="max-w-2xl mx-auto px-6 text-center">
        <h2 className="text-3xl font-black text-white mb-4">Get Placement Tips Weekly</h2>
        <p className="text-slate-400 mb-8">Join 50,000+ students receiving curated placement tips, company-specific questions, and AI study strategies.</p>
        {!submitted ? (
          <div className="flex gap-3 max-w-md mx-auto">
            <Input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 flex-1"
            />
            <Button
              onClick={() => setSubmitted(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6"
            >
              Subscribe
            </Button>
          </div>
        ) : (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center justify-center gap-2 text-green-400"
          >
            <CheckCircle className="h-5 w-5" />
            <span>You're subscribed! Check your inbox.</span>
          </motion.div>
        )}
      </div>
    </section>
  );
}

// ─── CTA ──────────────────────────────────────────────────────
function CtaSection() {
  return (
    <section className="py-24 bg-[#020817] text-center">
      <div className="max-w-3xl mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <h2 className="text-5xl font-black text-white mb-6">
            Your Dream Company is{" "}
            <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              Waiting
            </span>
          </h2>
          <p className="text-slate-400 mb-10 text-lg">
            Join 1.5 lakh+ students who are already preparing smarter with DevAlgo AI.
          </p>
          <Button
            asChild
            size="lg"
            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xl px-12 py-7 rounded-2xl shadow-xl shadow-indigo-500/30"
          >
            <Link href="/sign-up">
              Start Your Placement Journey <ArrowRight className="ml-3 h-6 w-6" />
            </Link>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────
export default function HomePage() {
  return (
    <main className="bg-[#020817] min-h-screen">
      <HeroSection />
      <StatsSection />
      <CompanyLogos />
      <FeaturesSection />
      <AiTutorPreview />
      <TestimonialsSection />
      <PricingSection />
      <FaqSection />
      <NewsletterSection />
      <CtaSection />
    </main>
  );
}
