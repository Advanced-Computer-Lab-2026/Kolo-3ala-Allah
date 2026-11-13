import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { generateExtraHoursReceiptPdf } from "./receipt-pdf.js";

async function extractText(buffer: Buffer) {
  const task = getDocument({ data: Uint8Array.from(buffer) });
  const document = await task.promise;
  const page = await document.getPage(1);
  const content = await page.getTextContent();
  const text = content.items
    .filter((item) => "str" in item)
    .map((item) => item.str)
    .join(" ");
  await task.destroy();
  return text;
}

describe("extra-hours receipt PDFs", () => {
  it("labels a paid receipt and includes payment method and transaction reference", async () => {
    const pdf = await generateExtraHoursReceiptPdf({
      type: "payment-receipt",
      requestId: "507f1f77bcf86cd799439011",
      amount: 750,
      paymentMethod: "wallet",
      transactionReference: "507f191e810c19729de860ea",
      paidAt: "2026-10-02T11:15:00.000Z",
      courses: [{ courseCode: "CSEN 502", courseName: "Theory of Computation" }],
    });
    const text = await extractText(pdf);
    expect(pdf.subarray(0, 8).toString()).toBe("%PDF-1.4");
    expect(text).toContain("Payment receipt");
    expect(text).toContain("Payment method");
    expect(text).toContain("Chronos wallet");
    expect(text).toContain("Transaction reference");
    expect(text).toContain("507f191e810c19729de860ea");
  });

  it("labels deferred confirmation accurately and never calls it a paid receipt", async () => {
    const pdf = await generateExtraHoursReceiptPdf({
      type: "deferred-payment-confirmation",
      requestId: "507f1f77bcf86cd799439012",
      amountDue: 600,
      installmentId: "507f191e810c19729de860eb",
      installmentDueAt: "2026-12-15T00:00:00.000Z",
      confirmationDate: "2026-10-05T09:00:00.000Z",
      courses: [{ courseCode: "MATH 501", courseName: "Mathematics V" }],
    });
    const text = await extractText(pdf);
    expect(text).toContain("Deferred-payment confirmation");
    expect(text).toContain("Related installment");
    expect(text).toContain("507f191e810c19729de860eb");
    expect(text).toContain("Amount due");
    expect(text).toContain("Confirmation date");
    expect(text).not.toContain("Payment receipt");
  });
});
