// backend/src/services/certificate.service.ts
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { uploadToCloudinary } from "../config/cloudinary";
import { prisma } from "../config/db";

export async function generateCertificate(params: {
  userId: string;
  title: string;
  description?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ certificateId: string; pdfUrl: string; qrCode: string }> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { firstName: true, lastName: true, email: true, college: true },
  });
  if (!user) throw new Error("User not found");

  const certId = `DVAL-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const verifyUrl = `${process.env.FRONTEND_URL}/verify/${certId}`;

  // Generate QR Code
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 200, margin: 2,
    color: { dark: "#1a1a2e", light: "#ffffff" },
  });
  const qrBase64 = qrDataUrl.split(",")[1];

  // Generate PDF
  const pdfBuffer = await generateCertificatePdf({
    name: `${user.firstName} ${user.lastName}`,
    title: params.title,
    description: params.description || "",
    certId,
    college: user.college || "",
    qrDataUrl,
    date: new Date(),
  });

  // Upload to Cloudinary
  const [pdfUpload, qrUpload] = await Promise.all([
    uploadToCloudinary(pdfBuffer, { folder: "certificates", resource_type: "raw", public_id: certId }),
    uploadToCloudinary(Buffer.from(qrBase64, "base64"), { folder: "qrcodes", public_id: `qr_${certId}` }),
  ]);

  // Save to DB
  await prisma.certificate.create({
    data: {
      userId: params.userId,
      title: params.title,
      description: params.description,
      certificateId: certId,
      qrCode: qrUpload.secure_url,
      pdfUrl: pdfUpload.secure_url,
      metadata: params.metadata,
    },
  });

  return { certificateId: certId, pdfUrl: pdfUpload.secure_url, qrCode: qrUpload.secure_url };
}

function generateCertificatePdf(params: {
  name: string; title: string; description: string;
  certId: string; college: string; qrDataUrl: string; date: Date;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
    const chunks: Buffer[] = [];

    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const W = 841.89, H = 595.28;

    // Background gradient effect
    doc.rect(0, 0, W, H).fill("#020817");

    // Gold border
    doc.rect(20, 20, W - 40, H - 40)
      .lineWidth(3)
      .strokeColor("#f59e0b")
      .stroke();

    // Inner border
    doc.rect(30, 30, W - 60, H - 60)
      .lineWidth(1)
      .strokeColor("#4f46e5")
      .stroke();

    // Header decoration
    doc.rect(0, 0, W, 8).fill("#4f46e5");
    doc.rect(0, H - 8, W, 8).fill("#4f46e5");

    // Logo/Title area
    doc.font("Helvetica-Bold").fontSize(32).fillColor("#4f46e5")
      .text("DevAlgo", 0, 60, { align: "center" });
    doc.font("Helvetica").fontSize(12).fillColor("#94a3b8")
      .text("AI Placement Ecosystem", 0, 100, { align: "center" });

    // Decorative line
    doc.moveTo(W / 2 - 100, 125).lineTo(W / 2 + 100, 125)
      .lineWidth(1).strokeColor("#4f46e5").stroke();

    // Certificate of text
    doc.font("Helvetica").fontSize(16).fillColor("#94a3b8")
      .text("CERTIFICATE OF", 0, 145, { align: "center" });
    doc.font("Helvetica-Bold").fontSize(36).fillColor("#f59e0b")
      .text("ACHIEVEMENT", 0, 170, { align: "center" });

    // Presented to
    doc.font("Helvetica").fontSize(14).fillColor("#94a3b8")
      .text("This is to certify that", 0, 225, { align: "center" });

    // Name
    doc.font("Helvetica-Bold").fontSize(40).fillColor("#ffffff")
      .text(params.name, 0, 250, { align: "center" });

    // Underline for name
    const nameWidth = doc.widthOfString(params.name);
    const nameX = (W - nameWidth) / 2;
    doc.moveTo(nameX, 295).lineTo(nameX + nameWidth, 295)
      .lineWidth(2).strokeColor("#f59e0b").stroke();

    // College
    if (params.college) {
      doc.font("Helvetica").fontSize(13).fillColor("#64748b")
        .text(params.college, 0, 305, { align: "center" });
    }

    // Has successfully completed
    doc.font("Helvetica").fontSize(14).fillColor("#94a3b8")
      .text("has successfully completed", 0, 330, { align: "center" });

    // Course title
    doc.font("Helvetica-Bold").fontSize(22).fillColor("#6366f1")
      .text(params.title, 60, 355, { align: "center", width: W - 120 });

    // Description
    if (params.description) {
      doc.font("Helvetica").fontSize(11).fillColor("#64748b")
        .text(params.description, 80, 395, { align: "center", width: W - 160 });
    }

    // Date
    doc.font("Helvetica").fontSize(11).fillColor("#64748b")
      .text(`Issued on: ${params.date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`, 80, H - 110, { align: "left" });

    // Certificate ID
    doc.font("Helvetica").fontSize(9).fillColor("#475569")
      .text(`Certificate ID: ${params.certId}`, 80, H - 90);

    // QR Code
    const qrSize = 80;
    const qrX = W - qrSize - 60;
    const qrY = H - qrSize - 60;
    doc.image(params.qrDataUrl, qrX, qrY, { width: qrSize, height: qrSize });
    doc.font("Helvetica").fontSize(8).fillColor("#475569")
      .text("Scan to verify", qrX - 5, qrY + qrSize + 4, { width: qrSize + 10, align: "center" });

    // Signature line
    doc.moveTo(W / 2 - 80, H - 80).lineTo(W / 2 + 80, H - 80)
      .lineWidth(1).strokeColor("#475569").stroke();
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#94a3b8")
      .text("DevAlgo Team", 0, H - 70, { align: "center" });

    doc.end();
  });
}

// ─── INVOICE PDF ──────────────────────────────────────────────
export async function generateInvoicePdf(params: {
  paymentId: string; userId: string; amount: number;
  plan: string; date: Date;
}): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { firstName: true, lastName: true, email: true },
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (c) => chunks.push(c));
    doc.on("error", reject);
    doc.on("end", async () => {
      const buffer = Buffer.concat(chunks);
      try {
        const upload = await uploadToCloudinary(buffer, {
          folder: "invoices",
          resource_type: "raw",
          public_id: `invoice_${params.paymentId}`,
        });
        resolve(upload.secure_url);
      } catch (e) { reject(e); }
    });

    const W = doc.page.width - 100;

    // Header
    doc.fontSize(28).font("Helvetica-Bold").fillColor("#4f46e5").text("DevAlgo", 50, 50);
    doc.fontSize(10).font("Helvetica").fillColor("#64748b").text("AI Placement Ecosystem", 50, 85);
    doc.fontSize(22).font("Helvetica-Bold").fillColor("#1e293b").text("INVOICE", 50, 50, { align: "right" });

    doc.moveTo(50, 115).lineTo(545, 115).strokeColor("#e2e8f0").stroke();

    // Invoice details
    doc.fontSize(10).font("Helvetica").fillColor("#64748b");
    doc.text("Invoice Number:", 50, 130).text(`INV-${params.paymentId.slice(-8).toUpperCase()}`, 200, 130);
    doc.text("Date:", 50, 148).text(params.date.toLocaleDateString("en-IN"), 200, 148);
    doc.text("Billed To:", 50, 166).font("Helvetica-Bold").fillColor("#1e293b")
      .text(`${user?.firstName} ${user?.lastName}`, 200, 166);
    doc.font("Helvetica").fillColor("#64748b").text(user?.email || "", 200, 184);

    doc.moveTo(50, 210).lineTo(545, 210).strokeColor("#e2e8f0").stroke();

    // Items table header
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#1e293b");
    doc.text("Description", 50, 225);
    doc.text("Amount", 400, 225, { align: "right", width: 145 });

    doc.moveTo(50, 242).lineTo(545, 242).strokeColor("#e2e8f0").stroke();

    // Item
    doc.font("Helvetica").fontSize(11).fillColor("#374151");
    doc.text(`DevAlgo ${params.plan} Plan — 1 Month`, 50, 255);
    doc.text(`₹${params.amount.toFixed(2)}`, 400, 255, { align: "right", width: 145 });

    doc.moveTo(50, 280).lineTo(545, 280).strokeColor("#e2e8f0").stroke();

    // Total
    doc.font("Helvetica-Bold").fontSize(14).fillColor("#4f46e5");
    doc.text("Total Paid:", 350, 295);
    doc.text(`₹${params.amount.toFixed(2)}`, 400, 295, { align: "right", width: 145 });

    // Footer
    doc.fontSize(9).font("Helvetica").fillColor("#94a3b8")
      .text("Thank you for choosing DevAlgo! If you have any questions, contact support@devalgo.com", 50, 450, { align: "center", width: W });

    doc.end();
  });
}
