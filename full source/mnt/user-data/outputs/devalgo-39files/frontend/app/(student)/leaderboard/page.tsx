"use client";
// ============================================================
// frontend/app/(student)/leaderboard/page.tsx
// ============================================================
import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Trophy, Medal, Star, Zap, TrendingUp, Crown } from "lucide-react";
import { useLeaderboard } from "@/hooks/useSocket";
import { useAuth } from "@/hooks/useSocket";

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return <Crown className="h-5 w-5 text-amber-400" />;
  if (rank === 2) return <Medal className="h-5 w-5 text-slate-300" />;
  if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
  return <span className="text-slate-400 font-bold text-sm w-5 text-center">{rank}</span>;
}

export default function LeaderboardPage() {
  const [type, setType] = useState<"global" | "weekly" | "monthly">("global");
  const { entries, loading } = useLeaderboard(type);
  const { user } = useAuth();

  const myEntry = entries.find((e) => e.userId === user?.id);

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">

        <div className="text-center space-y-2">
          <div className="flex justify-center"><Trophy className="h-10 w-10 text-amber-400" /></div>
          <h1 className="text-3xl font-black text-white">Leaderboard</h1>
          <p className="text-slate-400">Compete with students across India</p>
        </div>

        {/* Type selector */}
        <div className="flex gap-2 justify-center">
          {(["global", "weekly", "monthly"] as const).map((t) => (
            <Button
              key={t}
              onClick={() => setType(t)}
              variant={type === t ? "default" : "outline"}
              className={type === t ? "bg-indigo-600 hover:bg-indigo-700" : "border-slate-700 text-slate-300 hover:bg-slate-800"}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Button>
          ))}
        </div>

        {/* My rank card */}
        {myEntry && (
          <Card className="bg-indigo-950/30 border-indigo-800/30">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="text-2xl font-black text-indigo-400">#{myEntry.rank}</div>
              <div className="flex-1">
                <div className="text-white font-bold">Your Rank</div>
                <div className="text-slate-400 text-sm">{myEntry.xpPoints.toLocaleString()} XP • {myEntry.accuracy?.toFixed(0)}% accuracy</div>
              </div>
              <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
                Top {Math.ceil((myEntry.rank / entries.length) * 100)}%
              </Badge>
            </CardContent>
          </Card>
        )}

        {/* Top 3 podium */}
        {!loading && entries.length >= 3 && (
          <div className="flex items-end justify-center gap-4 py-4">
            {[entries[1], entries[0], entries[2]].map((entry, i) => {
              const heights = ["h-24", "h-32", "h-20"];
              const colors = ["bg-slate-400", "bg-amber-400", "bg-amber-600"];
              const actualRank = i === 0 ? 2 : i === 1 ? 1 : 3;
              return (
                <motion.div
                  key={entry.userId}
                  initial={{ y: 50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex flex-col items-center gap-2"
                >
                  <Avatar className="w-12 h-12 border-2 border-slate-700">
                    <AvatarImage src={entry.user.avatar} />
                    <AvatarFallback className="bg-slate-700 text-white text-sm">
                      {entry.user.firstName?.[0]}{entry.user.lastName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-white text-xs font-bold text-center">{entry.user.firstName}</div>
                  <div className={`w-20 ${heights[i]} ${colors[i]}/20 border ${colors[i]}/40 rounded-t-xl flex items-center justify-center`}>
                    <span className="text-2xl font-black text-white">#{actualRank}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Full list */}
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-white text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-400" /> Rankings
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse ml-auto" />
              <span className="text-xs text-green-400 font-normal">Live</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-8 text-center"><div className="w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto" /></div>
            ) : (
              <div className="divide-y divide-slate-800">
                {entries.map((entry, i) => (
                  <motion.div
                    key={entry.userId}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.02, 0.5) }}
                    className={`flex items-center gap-4 px-4 py-3 hover:bg-slate-800/50 transition-colors ${entry.userId === user?.id ? "bg-indigo-950/20" : ""}`}
                  >
                    <div className="w-8 flex justify-center flex-shrink-0"><RankIcon rank={entry.rank} /></div>
                    <Avatar className="w-9 h-9 flex-shrink-0">
                      <AvatarImage src={entry.user.avatar} />
                      <AvatarFallback className="bg-slate-700 text-white text-xs">
                        {entry.user.firstName?.[0]}{entry.user.lastName?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-white font-medium text-sm truncate">
                        {entry.user.firstName} {entry.user.lastName}
                        {entry.userId === user?.id && <span className="text-indigo-400 text-xs ml-2">(You)</span>}
                      </div>
                      <div className="text-slate-500 text-xs">{entry.user.college}</div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-white font-bold text-sm flex items-center gap-1 justify-end">
                        <Zap className="h-3 w-3 text-amber-400" />{entry.xpPoints.toLocaleString()}
                      </div>
                      <div className="text-slate-500 text-xs">Lv.{entry.user.level}</div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
