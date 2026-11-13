import { Types } from "mongoose";

export type SandboxGatewayCharge = {
  requestId: string;
  idempotencyKey: string;
  amount: number;
  currency: "EGP";
};

export type SandboxGatewayResult =
  | { status: "approved"; reference: string }
  | { status: "declined"; message: string }
  | { status: "cancelled"; message: string };

/**
 * Local sandbox adapter for the hosted third-party checkout boundary.
 * It accepts no payment credentials and has no production gateway connection.
 */
export async function chargeSandboxGateway(
  _charge: SandboxGatewayCharge,
): Promise<SandboxGatewayResult> {
  return { status: "approved", reference: `sandbox_${new Types.ObjectId().toHexString()}` };
}
