import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import type { z } from "zod";
import type { extraHoursReceiptSchema } from "./contract.js";

type ExtraHoursReceipt = z.infer<typeof extraHoursReceiptSchema>;

const fontPath = fileURLToPath(new URL("../../../assets/fonts/DejaVuSans.ttf", import.meta.url));
const cairoDate = new Intl.DateTimeFormat("en-EG", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});
const money = new Intl.NumberFormat("en-EG", {
  style: "currency",
  currency: "EGP",
  maximumFractionDigits: 2,
});

/** Render a clearly typed, downloadable document from canonical finance records. */
export function generateExtraHoursReceiptPdf(receipt: ExtraHoursReceipt): Promise<Buffer> {
  const title =
    receipt.type === "payment-receipt" ? "Payment receipt" : "Deferred-payment confirmation";
  const doc = new PDFDocument({
    size: "A4",
    pdfVersion: "1.4",
    margins: { top: 64, right: 52, bottom: 56, left: 52 },
    info: { Title: title, Author: "Chronos Academic System" },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  doc.registerFont("Chronos", fontPath).font("Chronos");
  const width = doc.page.width - 104;
  doc.fontSize(10).fillColor("#586575").text("GERMAN UNIVERSITY IN CAIRO  |  CHRONOS", 52, 36);
  doc
    .moveTo(52, 56)
    .lineTo(doc.page.width - 52, 56)
    .lineWidth(0.8)
    .strokeColor("#d5dbe1")
    .stroke();
  doc.moveDown(2);
  doc.fontSize(20).fillColor("#17212b").text(title, 52, 84, { width });
  doc.moveDown(1.4);
  doc.fontSize(10).fillColor("#586575").text("Extra-hours request", 52);
  doc.fontSize(11).fillColor("#17212b").text(receipt.requestId, 52);
  doc.moveDown(1.2);

  const line = (label: string, value: string) => {
    doc.fontSize(9).fillColor("#586575").text(label, 52);
    doc
      .fontSize(11)
      .fillColor("#17212b")
      .text(value, 52, doc.y + 2, { width });
    doc.moveDown(0.9);
  };

  if (receipt.type === "payment-receipt") {
    line("Amount paid", money.format(receipt.amount));
    line(
      "Payment method",
      receipt.paymentMethod === "wallet" ? "Chronos wallet" : "Gateway sandbox",
    );
    line("Transaction reference", receipt.transactionReference);
    line("Payment date", cairoDate.format(new Date(receipt.paidAt)));
  } else {
    line("Amount due", money.format(receipt.amountDue));
    line("Related installment", receipt.installmentId);
    line("Installment due", cairoDate.format(new Date(receipt.installmentDueAt)));
    line("Confirmation date", cairoDate.format(new Date(receipt.confirmationDate)));
  }

  doc.moveDown(0.4);
  doc.fontSize(9).fillColor("#586575").text("Approved courses", 52);
  doc.moveDown(0.3);
  for (const course of receipt.courses) {
    doc
      .fontSize(10)
      .fillColor("#17212b")
      .text(`${course.courseCode} · ${course.courseName}`, 52, doc.y, {
        width,
      });
    doc.moveDown(0.45);
  }
  doc.moveDown(1);
  doc
    .fontSize(8)
    .fillColor("#586575")
    .text("Generated from the recorded Chronos finance transaction.", 52);

  return new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}
