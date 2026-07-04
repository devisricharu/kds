"use client";
// frontend/app/(student)/profile/page.tsx
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import {
  User, Mail, Phone, GraduationCap, MapPin, Linkedin, Github,
  Edit3, Save, X, Camera, Zap, Trophy, Flame, Target,
  CheckCircle, Star, Upload
} from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useSocket";

interface ProfileData {
  id: string; email: string; firstName: string; lastName: string;
  avatar: string; phone: string; role: string; plan: string;
  college: string; degree: string; branch: string; graduationYear: number;
  cgpa: number; city: string; linkedinUrl: string; githubUrl: string;
  resumeUrl: string; targetCompanies: string[]; skills: string[];
  xpPoints: number; level: number; streak: number; placementScore: number;
  emailVerified: boolean; createdAt: string;
}

export default function ProfilePage() {
  const { user: authUser } = useAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<ProfileData>>({});
  const [saving, setSaving] = useState(false);
  const [skillInput, setSkillInput] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/users/me").then((res) => {
      setProfile(res.data.data);
      setForm(res.data.data);
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.patch("/users/me", form);
      setProfile(res.data.data);
      setEditing(false);
      toast.success("Profile updated!");
    } catch { toast.error("Update failed"); }
    setSaving(false);
  };

  const addSkill = () => {
    if (!skillInput.trim()) return;
    setForm((f) => ({ ...f, skills: [...(f.skills || []), skillInput.trim()] }));
    setSkillInput("");
  };

  const removeSkill = (skill: string) => {
    setForm((f) => ({ ...f, skills: f.skills?.filter((s) => s !== skill) }));
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("avatar", file);
    try {
      const res = await api.post("/users/avatar", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setProfile((p) => p ? { ...p, avatar: res.data.data.avatar } : null);
      toast.success("Avatar updated!");
    } catch { toast.error("Upload failed"); }
  };

  if (loading) return (
    <div className="min-h-screen bg-[#020817] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
    </div>
  );

  if (!profile) return null;

  const xpThresholds = [0, 100, 300, 600, 1000, 1500, 2200, 3000, 4000, 5000, 6500, 8000, 10000];
  const currentLevelXp = xpThresholds[profile.level - 1] || 0;
  const nextLevelXp = xpThresholds[profile.level] || 10000;
  const levelPct = ((profile.xpPoints - currentLevelXp) / (nextLevelXp - currentLevelXp)) * 100;

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">

        {/* Profile header */}
        <Card className="bg-slate-900/50 border-slate-800 overflow-hidden">
          <div className="h-24 bg-gradient-to-r from-indigo-900 to-purple-900" />
          <CardContent className="relative px-6 pb-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-12">
              {/* Avatar */}
              <div className="relative">
                <Avatar className="w-24 h-24 border-4 border-slate-900">
                  <AvatarImage src={profile.avatar} />
                  <AvatarFallback className="bg-indigo-600 text-white text-2xl font-black">
                    {profile.firstName?.[0]}{profile.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <label className="absolute bottom-0 right-0 w-7 h-7 bg-slate-700 hover:bg-slate-600 rounded-full flex items-center justify-center cursor-pointer transition-colors border border-slate-600">
                  <Camera className="h-3.5 w-3.5 text-slate-300" />
                  <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
                </label>
              </div>

              <div className="flex-1 pt-2 sm:pt-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-2xl font-black text-white">{profile.firstName} {profile.lastName}</h1>
                  {profile.emailVerified && <CheckCircle className="h-5 w-5 text-green-400" />}
                  {profile.plan !== "FREE" && (
                    <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/20">
                      <Star className="h-3 w-3 mr-1" /> {profile.plan}
                    </Badge>
                  )}
                </div>
                <div className="text-slate-400 text-sm">{profile.email}</div>
                {profile.college && <div className="text-slate-500 text-xs mt-1">{profile.college} • {profile.branch} {profile.graduationYear}</div>}
              </div>

              <Button
                onClick={() => editing ? handleSave() : setEditing(true)}
                disabled={saving}
                className={editing ? "bg-green-600 hover:bg-green-700" : "bg-indigo-600 hover:bg-indigo-700"}
              >
                {editing ? (saving ? "Saving..." : <><Save className="h-4 w-4 mr-2" />Save</>) : <><Edit3 className="h-4 w-4 mr-2" />Edit Profile</>}
              </Button>
              {editing && (
                <Button variant="ghost" onClick={() => { setEditing(false); setForm(profile); }} className="text-slate-400">
                  <X className="h-4 w-4 mr-2" />Cancel
                </Button>
              )}
            </div>

            {/* Level progress */}
            <div className="mt-6 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400 flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-amber-400" /> Level {profile.level}</span>
                <span className="text-slate-500">{profile.xpPoints.toLocaleString()} / {nextLevelXp.toLocaleString()} XP</span>
              </div>
              <Progress value={Math.min(100, levelPct)} className="h-2 bg-slate-800" />
            </div>
          </CardContent>
        </Card>

        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: Trophy, label: "Placement Score", value: `${profile.placementScore}/100`, color: "text-amber-400" },
            { icon: Zap, label: "XP Points", value: profile.xpPoints.toLocaleString(), color: "text-indigo-400" },
            { icon: Flame, label: "Current Streak", value: `${profile.streak} days`, color: "text-orange-400" },
            { icon: Target, label: "Level", value: profile.level, color: "text-purple-400" },
          ].map((s) => (
            <Card key={s.label} className="bg-slate-900/50 border-slate-800">
              <CardContent className="p-4 text-center">
                <s.icon className={`h-5 w-5 ${s.color} mx-auto mb-2`} />
                <div className="text-white font-black text-lg">{s.value}</div>
                <div className="text-slate-400 text-xs">{s.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Personal info */}
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader><CardTitle className="text-white text-base flex items-center gap-2"><User className="h-4 w-4 text-indigo-400" />Personal Information</CardTitle></CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            {[
              { label: "First Name", key: "firstName", icon: User },
              { label: "Last Name", key: "lastName", icon: User },
              { label: "Phone", key: "phone", icon: Phone },
              { label: "City", key: "city", icon: MapPin },
              { label: "College", key: "college", icon: GraduationCap },
              { label: "Branch", key: "branch", icon: GraduationCap },
              { label: "LinkedIn", key: "linkedinUrl", icon: Linkedin },
              { label: "GitHub", key: "githubUrl", icon: Github },
            ].map(({ label, key, icon: Icon }) => (
              <div key={key}>
                <label className="text-slate-400 text-xs font-medium flex items-center gap-1.5 mb-1.5">
                  <Icon className="h-3.5 w-3.5" />{label}
                </label>
                {editing ? (
                  <Input
                    value={(form as Record<string, string>)[key] || ""}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="bg-slate-800 border-slate-700 text-white h-9 text-sm"
                  />
                ) : (
                  <div className="text-white text-sm py-1.5">{(profile as Record<string, string>)[key] || <span className="text-slate-500 italic">Not set</span>}</div>
                )}
              </div>
            ))}
            {/* CGPA + Graduation year */}
            <div>
              <label className="text-slate-400 text-xs font-medium block mb-1.5">CGPA</label>
              {editing ? (
                <Input type="number" min={0} max={10} step={0.1} value={form.cgpa || ""} onChange={(e) => setForm((f) => ({ ...f, cgpa: parseFloat(e.target.value) }))} className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />
              ) : (
                <div className="text-white text-sm py-1.5">{profile.cgpa || <span className="text-slate-500 italic">Not set</span>}</div>
              )}
            </div>
            <div>
              <label className="text-slate-400 text-xs font-medium block mb-1.5">Graduation Year</label>
              {editing ? (
                <Input type="number" min={2020} max={2030} value={form.graduationYear || ""} onChange={(e) => setForm((f) => ({ ...f, graduationYear: parseInt(e.target.value) }))} className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />
              ) : (
                <div className="text-white text-sm py-1.5">{profile.graduationYear || <span className="text-slate-500 italic">Not set</span>}</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Skills */}
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader><CardTitle className="text-white text-base">Skills</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(editing ? form.skills : profile.skills)?.map((skill) => (
                <Badge
                  key={skill}
                  onClick={() => editing && removeSkill(skill)}
                  className={`bg-indigo-500/10 text-indigo-400 border-indigo-500/20 ${editing ? "cursor-pointer hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20" : ""}`}
                >
                  {skill} {editing && "×"}
                </Badge>
              ))}
            </div>
            {editing && (
              <div className="flex gap-2">
                <Input placeholder="Add a skill..." value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSkill()} className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />
                <Button onClick={addSkill} size="sm" className="bg-indigo-600 hover:bg-indigo-700 h-9">Add</Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Member since */}
        <div className="text-center text-slate-600 text-sm">
          Member since {new Date(profile.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </div>
      </div>
    </div>
  );
}
