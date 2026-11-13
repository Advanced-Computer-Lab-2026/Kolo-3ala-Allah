import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import {
  DeferredCharge,
  ExtraHoursRequest,
  UniversityInstallment,
  WalletAccount,
  WalletTransaction,
} from "./model.js";
import { getTaggedDemoUsers } from "../../infrastructure/demo-users.js";
import { createAuth, type Auth } from "../../infrastructure/auth.js";
import { provisionDemoSystem } from "../../infrastructure/demo-system.js";
import { demoSeedTag } from "../../infrastructure/demo-fixtures.js";
import { provisionDemoWallets } from "./demo-wallet.js";
import { getOwnExtraHoursHistory } from "./service.js";

describe.skipIf(!process.env.MONGODB_TEST_URI)("REQ-92 seeded demo workflow", () => {
  const databaseName = `chronos_req92_demo_${randomUUID().replaceAll("-", "")}`;
  const password = "Req92DemoTestOnly123!";
  const origin = "http://localhost:5173";
  let auth: Auth;
  let server: Server;
  let base: string;
  let cookie = "";
  let studentUserId = "";

  beforeAll(async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "req92-demo-test-secret-at-least-32-characters-long");
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
    vi.stubEnv("WEB_ORIGIN", origin);
    await mongoose.connect(process.env.MONGODB_TEST_URI!, {
      dbName: databaseName,
      serverSelectionTimeoutMS: 5000,
    });
    auth = createAuth(mongoose.connection, async () => {});
    await provisionDemoSystem(auth, "create", password);
    const student = (await getTaggedDemoUsers(auth)).find(
      ({ fixture }) => fixture.key === "advising-student",
    );
    if (!student) throw new Error("Primary Advising Student demo fixture was not created.");
    studentUserId = student.user.id;
    server = createApp(auth).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing test listener.");
    base = `http://127.0.0.1:${address.port}`;
    const response = await fetch(`${base}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: student.user.email, password }),
    });
    expect(response.status).toBe(200);
    cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
  }, 30_000);

  afterAll(async () => {
    try {
      if (server)
        await new Promise<void>((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        );
      if (mongoose.connection.readyState === 1) {
        if (
          mongoose.connection.name !== databaseName ||
          !/^chronos_req92_demo_[a-f\d]{32}$/.test(databaseName)
        )
          throw new Error("Refusing to remove a non-test database.");
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
      vi.unstubAllEnvs();
    }
  });

  it("shows realistic approved course costs and adds one charge to the earliest installment", async () => {
    const request = (path: string, init?: RequestInit) =>
      fetch(`${base}${path}`, {
        ...init,
        headers: {
          Cookie: cookie,
          Origin: origin,
          "Content-Type": "application/json",
          ...init?.headers,
        },
      });
    const beforeWallet = await (await request("/api/finance/wallet")).json();
    expect(beforeWallet).toMatchObject({ balance: 1000, currency: "EGP" });
    const approvedResponse = await request("/api/finance/extra-hours/approved");
    expect(approvedResponse.status).toBe(200);
    const [approved] = (await approvedResponse.json()) as {
      id: string;
      totalCost: number;
      courses: { courseCode: string; courseName: string; creditHours: number; subtotal: number }[];
      nextInstallment: { id: string; dueAt: string };
    }[];
    expect(approved).toMatchObject({
      totalCost: 1000,
      courses: [
        { courseCode: "CSEN 501", courseName: "Data Base I", creditHours: 6, subtotal: 600 },
        {
          courseCode: "MATH 501",
          courseName: "Mathematics V (Discrete Math)",
          creditHours: 4,
          subtotal: 400,
        },
      ],
      nextInstallment: { dueAt: "2026-12-15T00:00:00.000Z" },
    });
    expect(await ExtraHoursRequest.findById(approved!.id).lean()).toMatchObject({
      status: "awaiting-payment-choice",
      activatedAt: null,
      activeCourseCodes: [],
    });
    expect(await getOwnExtraHoursHistory(studentUserId)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: "paid",
          settlementOption: "pay-now",
          settlementStatus: "settled",
          totalCost: 750,
        }),
        expect.objectContaining({
          status: "deferred",
          settlementOption: "next-installment",
          settlementStatus: "outstanding",
          totalCost: 600,
        }),
        expect.objectContaining({
          status: "awaiting-payment-choice",
          settlementOption: null,
          settlementStatus: null,
          totalCost: 1000,
        }),
      ]),
    );

    const paidDemo = await ExtraHoursRequest.findOne({
      studentUserId,
      demoKey: "history-paid",
    }).lean();
    const deferredDemo = await ExtraHoursRequest.findOne({
      studentUserId,
      demoKey: "history-deferred",
    }).lean();
    if (!paidDemo || !deferredDemo) throw new Error("REQ-94 receipt demo records were not seeded.");
    const paidReceiptResponse = await request(
      `/api/finance/extra-hours/${paidDemo._id.toString()}/receipt`,
    );
    expect(paidReceiptResponse.status).toBe(200);
    expect(await paidReceiptResponse.json()).toMatchObject({
      type: "payment-receipt",
      paymentMethod: "wallet",
      amount: 750,
      transactionReference: paidDemo.paymentTransactionId?.toString(),
    });
    const paidPdfResponse = await request(
      `/api/finance/extra-hours/${paidDemo._id.toString()}/receipt.pdf`,
    );
    expect(paidPdfResponse.headers.get("content-type")).toContain("application/pdf");
    expect(paidPdfResponse.headers.get("content-disposition")).toContain("payment-receipt-");
    expect((await paidPdfResponse.arrayBuffer()).byteLength).toBeGreaterThan(500);

    const deferredReceiptResponse = await request(
      `/api/finance/extra-hours/${deferredDemo._id.toString()}/receipt`,
    );
    expect(deferredReceiptResponse.status).toBe(200);
    expect(await deferredReceiptResponse.json()).toMatchObject({
      type: "deferred-payment-confirmation",
      amountDue: 600,
      installmentDueAt: "2026-12-15T00:00:00.000Z",
      confirmationDate: "2026-10-05T09:00:00.000Z",
    });
    const deferredPdfResponse = await request(
      `/api/finance/extra-hours/${deferredDemo._id.toString()}/receipt.pdf`,
    );
    expect(deferredPdfResponse.headers.get("content-disposition")).toContain(
      "deferred-payment-confirmation-",
    );

    expect(
      await request(`/api/finance/extra-hours/${new mongoose.Types.ObjectId()}/receipt`).then(
        (response) => response.status,
      ),
    ).toBe(404);
    expect(
      await request(`/api/finance/extra-hours/${approved!.id}/receipt`).then(
        (response) => response.status,
      ),
    ).toBe(404);
    const normalStudent = (await getTaggedDemoUsers(auth)).find(
      ({ fixture }) => fixture.key === "normal-student",
    );
    if (!normalStudent) throw new Error("REQ-94 role-boundary demo student was not seeded.");
    const normalSignIn = await fetch(`${base}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: normalStudent.user.email, password }),
    });
    expect(normalSignIn.status).toBe(200);
    const normalCookie = normalSignIn.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const forbiddenDocument = await fetch(
      `${base}/api/finance/extra-hours/${paidDemo._id.toString()}/receipt`,
      { headers: { Cookie: normalCookie, Origin: origin } },
    );
    expect(forbiddenDocument.status).toBe(403);
    const forbiddenDownload = await fetch(
      `${base}/api/finance/extra-hours/${paidDemo._id.toString()}/receipt.pdf`,
      { headers: { Cookie: normalCookie, Origin: origin } },
    );
    expect(forbiddenDownload.status).toBe(403);

    const confirmation = await request(`/api/finance/extra-hours/${approved!.id}/defer`, {
      method: "POST",
    });
    expect(confirmation.status).toBe(200);
    expect(await confirmation.json()).toMatchObject({
      requestId: approved!.id,
      installmentId: approved!.nextInstallment.id,
      installmentDueAt: "2026-12-15T00:00:00.000Z",
      amount: 1000,
      activatedCourses: ["CSEN 501", "MATH 501"],
    });
    const deferred = await ExtraHoursRequest.findOne({ studentUserId, status: "deferred" }).lean();
    expect(deferred).toMatchObject({
      totalCost: 1000,
      activatedCreditHours: 10,
      activeCourseCodes: ["CSEN 501", "MATH 501"],
    });
    const charge = await DeferredCharge.findOne({
      studentUserId,
      status: "outstanding",
      amount: 1000,
    }).lean();
    expect(charge?.installmentId.toString()).toBe(approved!.nextInstallment.id);
    expect(await UniversityInstallment.countDocuments({ studentUserId, status: "upcoming" })).toBe(
      2,
    );
    const afterWallet = await (await request("/api/finance/wallet")).json();
    expect(afterWallet).toEqual(beforeWallet);
    expect(
      await request(`/api/finance/extra-hours/${approved!.id}/defer`, { method: "POST" }).then(
        (r) => r.status,
      ),
    ).toBe(409);

    await provisionDemoWallets(auth, "create");
    expect(await ExtraHoursRequest.countDocuments({ studentUserId, seedTag: demoSeedTag })).toBe(3);
    expect(
      await ExtraHoursRequest.countDocuments({ studentUserId, status: "awaiting-payment-choice" }),
    ).toBe(0);
    expect(await DeferredCharge.countDocuments({ studentUserId, seedTag: demoSeedTag })).toBe(2);

    await provisionDemoWallets(auth, "delete");
    expect(await ExtraHoursRequest.countDocuments({ seedTag: demoSeedTag })).toBe(0);
    expect(await DeferredCharge.countDocuments({ seedTag: demoSeedTag })).toBe(0);
    expect(await UniversityInstallment.countDocuments({ seedTag: demoSeedTag })).toBe(0);
    expect(await WalletAccount.countDocuments({ seedTag: demoSeedTag })).toBe(0);
  }, 15_000);

  it("provisions a gateway demo Advising Student with insufficient wallet funds", async () => {
    await provisionDemoWallets(auth, "create");
    const gatewayStudent = (await getTaggedDemoUsers(auth)).find(
      ({ fixture }) => fixture.key === "advising-student-12",
    );
    if (!gatewayStudent) throw new Error("REQ-91 gateway demo account was not created.");
    expect(gatewayStudent.fixture.name).toBe("Yara Req91 Gateway Demo");
    const legacyGatewayRequest = await ExtraHoursRequest.findOne({
      studentUserId: gatewayStudent.user.id,
      seedTag: demoSeedTag,
      demoKey: "req91-gateway-choice",
    });
    if (!legacyGatewayRequest) throw new Error("REQ-93 retry demo request was not created.");
    await ExtraHoursRequest.updateOne(
      { _id: legacyGatewayRequest._id },
      { $unset: { gatewayPaymentStatus: 1, gatewayPaymentAttempts: 1 } },
    );
    await provisionDemoWallets(auth, "create");
    expect(await ExtraHoursRequest.findById(legacyGatewayRequest._id).lean()).toMatchObject({
      gatewayPaymentStatus: "cancelled",
      gatewayPaymentAttempts: 1,
    });

    const signIn = await fetch(`${base}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: gatewayStudent.user.email, password }),
    });
    expect(signIn.status).toBe(200);
    const gatewayCookie = signIn.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const request = (path: string, init?: RequestInit) =>
      fetch(`${base}${path}`, {
        ...init,
        headers: {
          Cookie: gatewayCookie,
          Origin: origin,
          "Content-Type": "application/json",
          ...init?.headers,
        },
      });

    const walletResponse = await request("/api/finance/wallet");
    expect(walletResponse.status).toBe(200);
    expect(await walletResponse.json()).toMatchObject({ balance: 250, currency: "EGP" });
    const approvedResponse = await request("/api/finance/extra-hours/approved");
    expect(approvedResponse.status).toBe(200);
    const [approved] = (await approvedResponse.json()) as {
      id: string;
      totalCost: number;
      gatewayPaymentStatus: "failed" | "cancelled" | null;
    }[];
    expect(approved).toMatchObject({ totalCost: 600, gatewayPaymentStatus: "cancelled" });

    const paymentResponse = await request(`/api/finance/extra-hours/${approved!.id}/pay`, {
      method: "POST",
      body: JSON.stringify({ method: "gateway" }),
    });
    expect(paymentResponse.status).toBe(200);
    const payment = await paymentResponse.json();
    expect(payment).toMatchObject({
      requestId: approved!.id,
      paymentMethod: "gateway",
      paymentTransactionId: null,
      amount: 600,
      resultingBalance: null,
      activatedCourses: ["CSEN 502"],
    });
    expect(payment.gatewayPaymentReference).toMatch(/^sandbox_[a-f\d]{24}$/i);
    expect(await ExtraHoursRequest.findById(approved!.id).lean()).toMatchObject({
      status: "paid",
      paymentMethod: "gateway",
      gatewayPaymentReference: payment.gatewayPaymentReference,
      activatedCreditHours: 6,
      activeCourseCodes: ["CSEN 502"],
    });
    expect(await WalletAccount.findOne({ userId: gatewayStudent.user.id }).lean()).toMatchObject({
      balance: 250,
    });
    expect(
      await WalletAccount.countDocuments({
        userId: gatewayStudent.user.id,
        balance: { $ne: 250 },
      }),
    ).toBe(0);
    expect(
      await WalletTransaction.countDocuments({
        userId: gatewayStudent.user.id,
        type: "payment-debit",
      }),
    ).toBe(0);
    await provisionDemoWallets(auth, "create");
    expect(await ExtraHoursRequest.findById(approved!.id).lean()).toMatchObject({
      status: "paid",
      gatewayPaymentAttempts: 2,
      gatewayPaymentStatus: null,
    });
  }, 15_000);
});
