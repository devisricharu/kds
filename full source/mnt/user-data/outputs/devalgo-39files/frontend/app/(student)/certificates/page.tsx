"use client";
// ============================================================
// frontend/app/(student)/certificates/page.tsx
// ============================================================
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Award, Download, Share2, QrCode, CheckCircle, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import Link from "next/link";

interface Certificate {
  id: string; title: string; description: string;
  certificateId: string; qrCode: string; pdfUrl: string;
  issuedAt: string; metadata: Record<string, unknown>;
}

function CertificateCard({ cert }: { cert: Certificate }) {
  const [showQr, setShowQr] = useState(false);

  const share = async () => {
    const url = `${window.location.origin}/verify/${cert.certificateId}`;
    if (navigator.share) {
      await navigator.share({ title: cert.title, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Certificate link copied!");
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="bg-slate-900/50 border-slate-800 hover:border-indigo-800/50 transition-all overflow-hidden">
        {/* Certificate preview */}
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 p-8 border-b border-slate-800 relative">
          <div className="absolute inset-0 border-4 border-amber-500/10 m-3 rounded" />
          <div className="text-center space-y-2 relative z-10">
            <div className="text-indigo-400 font-bold text-xs tracking-widest uppercase">DevAlgo</div>
            <div className="text-white/50 text-xs">Certificate of Achievement</div>
            <div className="text-amber-400 font-black text-xl">{cert.title}</div>
            <CheckCircle className="h-8 w-8 text-green-400 mx-auto" />
          </div>
        </div>

        <CardContent className="p-5 space-y-4">
          <div>
            <div className="text-white font-bold">{cert.title}</div>
            {cert.description && <div className="text-slate-400 text-sm mt-1">{cert.description}</div>}
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="text-slate-500">
              Issued {new Date(cert.issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </div>
            <Badge className="bg-green-500/10 text-green-400 border-green-500/20 text-xs font-mono">
              {cert.certificateId.slice(0, 12)}...
            </Badge>
          </div>

          {showQr && cert.qrCode && (
            <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} className="overflow-hidden">
              <div className="flex flex-col items-center gap-2 py-3 border-t border-slate-800">
                <img src={cert.qrCode} alt="QR Code" className="w-28 h-28 rounded-lg" />
                <p className="text-slate-500 text-xs">Scan to verify</p>
              </div>
            </motion.div>
          )}

          <div className="flex gap-2">
            {cert.pdfUrl && (
              <Button asChild size="sm" className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white">
                <a href={cert.pdfUrl} target="_blank" rel="noopener noreferrer">
                  <Download className="h-3.5 w-3.5 mr-1.5" /> Download PDF
                </a>
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setShowQr(!showQr)} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              <QrCode className="h-3.5 w-3.5 mr-1.5" /> QR
            </Button>
            <Button size="sm" variant="outline" onClick={share} className="border-slate-700 text-slate-300 hover:bg-slate-800">
              <Share2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Link href={`/verify/${cert.certificateId}`} className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors">
            <ExternalLink className="h-3 w-3" /> Verify certificate
          </Link>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function CertificatesPage() {
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/users/certificates").then((res) => {
      setCerts(res.data.data);
      setLoading(false);
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#020817] text-white">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-3">
              <Award className="h-7 w-7 text-amber-400" /> My Certificates
            </h1>
            <p className="text-slate-400 text-sm mt-1">{certs.length} certificate{certs.length !== 1 ? "s" : ""} earned</p>
          </div>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-72 bg-slate-800/50 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : certs.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <Award className="h-16 w-16 text-slate-700 mx-auto" />
            <div className="text-white font-bold text-xl">No certificates yet</div>
            <p className="text-slate-400">Complete courses and pass tests to earn certificates.</p>
            <Button asChild className="bg-indigo-600 hover:bg-indigo-700">
              <Link href="/mock-tests">Take a Test</Link>
            </Button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {certs.map((cert) => <CertificateCard key={cert.id} cert={cert} />)}
          </div>
        )}
      </div>
    </div>
  );
}
