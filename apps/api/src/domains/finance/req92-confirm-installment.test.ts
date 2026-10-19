import { afterEach, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import mongoose, { Types } from "mongoose";
import type { Auth } from "../../infrastructure/auth.js";
import { createApp } from "../../app.js";
import { DeferredCharge, ExtraHoursRequest, WalletTransaction } from "./model.js";
import { StudentProfile } from "../accounts/model.js";
import { ScheduleWorkflow, StudentSchedule } from "../schedules/model.js";
import { AcademicTerm } from "../terms/model.js";
import { confirmInstallmentDeferral, ExtraHoursError } from "./service.js";

const STUDENT_USER_ID = "64a000000000000000000101";
const OTHER_STUDENT_USER_ID = "64a000000000000000000102";
const TERM_ID = "64a000000000000000000201";

let server: Server | undefined;

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  vi.restoreAllMocks();
});

describe("REQ-92: Confirm extra-hours added to next university installment", () => {
  it("creates an outstanding deferred charge linked to the next installment and activates approved hours and courses", async () => {
    const requestId = new Types.ObjectId().toString();
    const mockRequest = {
      _id: new Types.ObjectId(requestId),
      studentUserId: STUDENT_USER_ID,
      studentId: "64-10002",
      academicTermId: TERM_ID,
      requestingAdvisorId: "advisor-1",
      requestedHours: 3,
      courses: [
        {
          courseCode: "CSEN 602",
          courseName: "Advanced Software Engineering",
          creditHours: 3,
          courseType: "repeated" as const,
          pricePerHour: 1000,
          subtotal: 3000,
        },
      ],
      totalCost: 3000,
      coordinatorDecision: "approved" as const,
      coordinatorNote: "Approved.",
      status: "Awaiting Payment Choice" as const,
      settlementOption: "none" as const,
      settlementStatus: "unsettled" as const,
      deferredChargeId: null,
      activatedAt: null,
      confirmedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      save: vi.fn().mockResolvedValue(true),
    };

    const mockDeferredCharge = {
      _id: new Types.ObjectId(),
      studentUserId: STUDENT_USER_ID,
      studentId: "64-10002",
      extraHoursRequestId: mockRequest._id,
      reference: "DEF-2026-CSEN-TEST",
      academicTermId: TERM_ID,
      installmentName: "Next University Installment (Winter 2026)",
      amount: 3000,
      currency: "EGP" as const,
      status: "outstanding" as const,
      confirmedAt: new Date(),
      createdAt: new Date(),
    };

    vi.spyOn(ExtraHoursRequest, "findById").mockResolvedValue(mockRequest as never);
    vi.spyOn(AcademicTerm, "findById").mockReturnValue({
      lean: vi.fn().mockResolvedValue({ name: "Winter 2026" }),
    } as never);
    vi.spyOn(DeferredCharge, "create").mockResolvedValue([mockDeferredCharge] as never);
    vi.spyOn(StudentProfile, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(StudentSchedule, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(ScheduleWorkflow, "findOneAndUpdate").mockResolvedValue({} as never);
    vi.spyOn(mongoose, "startSession").mockResolvedValue(null as never);
    const publishNotification = vi.fn().mockResolvedValue(undefined);

    const result = await confirmInstallmentDeferral(STUDENT_USER_ID, requestId, {
      publishNotification,
    });

    // Mandatory rule 1: Confirmation creates an outstanding deferred charge linked to next installment
    expect(result.deferredCharge).toMatchObject({
      studentUserId: STUDENT_USER_ID,
      studentId: "64-10002",
      amount: 3000,
      status: "outstanding",
      installmentName: "Next University Installment (Winter 2026)",
    });

    // Request transitions to Deferred to Next Installment
    expect(mockRequest.status).toBe("Deferred to Next Installment");
    expect(mockRequest.settlementOption).toBe("deferred-installment");
    expect(mockRequest.settlementStatus).toBe("deferred");
    expect(mockRequest.save).toHaveBeenCalled();

    // Mandatory rule 2: Immediately activates the approved hours and courses
    expect(StudentProfile.updateOne).toHaveBeenCalledWith(
      { userId: STUDENT_USER_ID },
      { $inc: { approvedExtraHours: 3 } },
      {},
    );
    expect(StudentSchedule.updateOne).toHaveBeenCalledWith(
      { studentUserId: STUDENT_USER_ID, academicTermId: TERM_ID },
      { $addToSet: { requiredCourseCodes: { $each: ["CSEN 602"] } } },
      {},
    );
    expect(ScheduleWorkflow.findOneAndUpdate).toHaveBeenCalledWith(
      { studentUserId: STUDENT_USER_ID, academicTermId: TERM_ID },
      expect.objectContaining({
        $push: {
          actions: expect.objectContaining({
            action: "deferred-to-next-installment",
            actorUserId: STUDENT_USER_ID,
          }),
        },
      }),
      expect.anything(),
    );
  });

  it("mandatory rule: does NOT charge the student wallet or gateway", async () => {
    const requestId = new Types.ObjectId().toString();
    const mockRequest = {
      _id: new Types.ObjectId(requestId),
      studentUserId: STUDENT_USER_ID,
      studentId: "64-10002",
      academicTermId: TERM_ID,
      requestedHours: 3,
      courses: [
        {
          courseCode: "CSEN 602",
          creditHours: 3,
          courseType: "repeated" as const,
          pricePerHour: 1000,
          subtotal: 3000,
        },
      ],
      totalCost: 3000,
      coordinatorDecision: "approved" as const,
      status: "Awaiting Payment Choice" as const,
      settlementOption: "none" as const,
      settlementStatus: "unsettled" as const,
      save: vi.fn().mockResolvedValue(true),
    };

    const walletSpy = vi.spyOn(WalletTransaction, "create");
    const walletUpdateSpy = vi.spyOn(WalletTransaction, "updateOne");
    vi.spyOn(ExtraHoursRequest, "findById").mockResolvedValue(mockRequest as never);
    vi.spyOn(AcademicTerm, "findById").mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    } as never);
    vi.spyOn(DeferredCharge, "create").mockResolvedValue([
      {
        _id: new Types.ObjectId(),
        studentUserId: STUDENT_USER_ID,
        studentId: "64-10002",
        extraHoursRequestId: mockRequest._id,
        reference: "DEF-1",
        academicTermId: TERM_ID,
        installmentName: "Next University Installment",
        amount: 3000,
        currency: "EGP" as const,
        status: "outstanding" as const,
        confirmedAt: new Date(),
        createdAt: new Date(),
      },
    ] as never);
    vi.spyOn(StudentProfile, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(StudentSchedule, "updateOne").mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(ScheduleWorkflow, "findOneAndUpdate").mockResolvedValue({} as never);
    vi.spyOn(mongoose, "startSession").mockResolvedValue(null as never);
    const publishNotification = vi.fn().mockResolvedValue(undefined);

    await confirmInstallmentDeferral(STUDENT_USER_ID, requestId, { publishNotification });

    // No wallet transactions created or updated
    expect(walletSpy).not.toHaveBeenCalled();
    expect(walletUpdateSpy).not.toHaveBeenCalled();
  });

  it("rejects confirmation if the request is already deferred to next installment", async () => {
    const requestId = new Types.ObjectId().toString();
    const mockRequest = {
      _id: new Types.ObjectId(requestId),
      studentUserId: STUDENT_USER_ID,
      coordinatorDecision: "approved",
      status: "Deferred to Next Installment",
    };

    vi.spyOn(ExtraHoursRequest, "findById").mockResolvedValue(mockRequest as never);

    await expect(confirmInstallmentDeferral(STUDENT_USER_ID, requestId)).rejects.toThrow(
      new ExtraHoursError(
        "This extra-hours request has already been deferred to your next installment.",
        409,
      ),
    );
  });

  it("rejects confirmation if the request is already paid", async () => {
    const requestId = new Types.ObjectId().toString();
    const mockRequest = {
      _id: new Types.ObjectId(requestId),
      studentUserId: STUDENT_USER_ID,
      coordinatorDecision: "approved",
      status: "Paid",
    };

    vi.spyOn(ExtraHoursRequest, "findById").mockResolvedValue(mockRequest as never);

    await expect(confirmInstallmentDeferral(STUDENT_USER_ID, requestId)).rejects.toThrow(
      new ExtraHoursError("This extra-hours request has already been paid.", 409),
    );
  });

  it("rejects confirmation if the student is not the owner of the request", async () => {
    const requestId = new Types.ObjectId().toString();
    const mockRequest = {
      _id: new Types.ObjectId(requestId),
      studentUserId: OTHER_STUDENT_USER_ID,
      coordinatorDecision: "approved",
      status: "Awaiting Payment Choice",
    };

    vi.spyOn(ExtraHoursRequest, "findById").mockResolvedValue(mockRequest as never);

    await expect(confirmInstallmentDeferral(STUDENT_USER_ID, requestId)).rejects.toThrow(
      new ExtraHoursError(
        "You can only confirm settlement for your own extra-hours requests.",
        403,
      ),
    );
  });

  it("rejects invalid request ID or nonexistent request", async () => {
    await expect(confirmInstallmentDeferral(STUDENT_USER_ID, "invalid-hex")).rejects.toThrow(
      new ExtraHoursError("Invalid extra-hours request identifier.", 400),
    );

    const nonexistentId = new Types.ObjectId().toString();
    vi.spyOn(ExtraHoursRequest, "findById").mockResolvedValue(null);

    await expect(confirmInstallmentDeferral(STUDENT_USER_ID, nonexistentId)).rejects.toThrow(
      new ExtraHoursError("Extra-hours request not found.", 404),
    );
  });
});

describe("REQ-92 HTTP Route and Permissions", () => {
  it("allows advising student to confirm installment deferral via POST /api/finance/extra-hours/requests/:id/confirm-installment", async () => {
    const user = {
      id: STUDENT_USER_ID,
      name: "Advising Student",
      email: "advising@student.guc.edu.eg",
      role: "advising-student" as const,
      active: true,
    };
    const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
    const confirmInstallment = vi.fn().mockResolvedValue({
      message:
        "Approved extra-hours amount confirmed and added to your next university installment.",
      request: {
        id: "64a000000000000000000099",
        studentUserId: STUDENT_USER_ID,
        studentId: "64-10002",
        academicTermId: TERM_ID,
        requestingAdvisorId: null,
        requestedHours: 3,
        courses: [],
        totalCost: 3000,
        coordinatorDecision: "approved",
        coordinatorNote: "",
        status: "Deferred to Next Installment",
        settlementOption: "deferred-installment",
        settlementStatus: "deferred",
        deferredChargeId: "64a000000000000000000088",
        activatedAt: new Date().toISOString(),
        confirmedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      deferredCharge: {
        id: "64a000000000000000000088",
        studentUserId: STUDENT_USER_ID,
        studentId: "64-10002",
        extraHoursRequestId: "64a000000000000000000099",
        reference: "DEF-2026-001",
        academicTermId: TERM_ID,
        installmentName: "Next University Installment",
        amount: 3000,
        currency: "EGP",
        status: "outstanding",
        confirmedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
    });

    server = createApp(auth, {
      finance: { confirmInstallmentDeferral: confirmInstallment },
    }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/finance/extra-hours/requests/64a000000000000000000099/confirm-installment`,
      { method: "POST" },
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.request.status).toBe("Deferred to Next Installment");
    expect(body.deferredCharge.status).toBe("outstanding");
    expect(confirmInstallment).toHaveBeenCalledWith(STUDENT_USER_ID, "64a000000000000000000099");
  });

  it.each(["normal-student", "advisor", "coordinator", "administrator"] as const)(
    "forbids %s role from confirming extra-hours installment deferral",
    async (role) => {
      const user = {
        id: "user-x",
        name: "Unauthorized Actor",
        email: `actor@${role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`,
        role,
        active: true,
      };
      const auth = { api: { getSession: async () => ({ user }) } } as unknown as Auth;
      const confirmInstallment = vi.fn();

      server = createApp(auth, {
        finance: { confirmInstallmentDeferral: confirmInstallment },
      }).listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const address = server.address() as { port: number };

      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/finance/extra-hours/requests/64a000000000000000000099/confirm-installment`,
        { method: "POST" },
      );

      expect(response.status).toBe(403);
      expect(confirmInstallment).not.toHaveBeenCalled();
    },
  );

  it("rejects unauthenticated requests with 401", async () => {
    const auth = { api: { getSession: async () => null } } as unknown as Auth;
    const confirmInstallment = vi.fn();

    server = createApp(auth, {
      finance: { confirmInstallmentDeferral: confirmInstallment },
    }).listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", resolve));
    const address = server.address() as { port: number };

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/finance/extra-hours/requests/64a000000000000000000099/confirm-installment`,
      { method: "POST" },
    );

    expect(response.status).toBe(401);
    expect(confirmInstallment).not.toHaveBeenCalled();
  });
});
