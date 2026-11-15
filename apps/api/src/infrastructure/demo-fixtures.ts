import type { roles } from "../domains/accounts/policy.js";

export const demoSeedTag = "chronos-auth-demo-v1";
export type DemoUser = {
  key: string;
  role: (typeof roles)[number];
  name: string;
  scheduleScenario?: "review-ready" | "draft" | "req76-slot-assignment";
};

export const comparisonDemoStudent: DemoUser = {
  key: "advising-student-11",
  role: "advising-student",
  name: "Salma Req47 Demo",
  scheduleScenario: "review-ready",
};

export const demoUsers: DemoUser[] = [
  { key: "normal-student", role: "normal-student", name: "Omar Ahmed" },
  ...(process.env.CHRONOS_DEMO_SWAP_FIXTURES === "true"
    ? [{ key: "normal-student-2", role: "normal-student" as const, name: "Mina Youssef" }]
    : []),
  { key: "advising-student", role: "advising-student", name: "Mohamed Salah" },
  { key: "advisor", role: "advisor", name: "Dr. Nadia Hassan" },
  { key: "coordinator", role: "coordinator", name: "Dr. Karim Mostafa" },
  { key: "administrator", role: "administrator", name: "Salma Adel" },
  ...[
    "Mariam El-Sayed",
    "Youssef Ali",
    "Nour Ibrahim",
    "Laila Samir",
    "Ahmed Tarek",
    "Farida Mahmoud",
    "Hana Khaled",
    "Adam Sherif",
    "Dina Hossam",
  ].map((name, i) => ({
    key: `advising-student-${i + 2}`,
    role: "advising-student" as const,
    name,
  })),
  { key: "advising-student-12", role: "advising-student", name: "Yara Req91 Gateway Demo" },
  comparisonDemoStudent,
  {
    key: "advising-student-13",
    role: "advising-student",
    name: "Mariam Req73 Credit Hours Demo",
    scheduleScenario: "draft",
  },
  {
    key: "advising-student-14",
    role: "advising-student",
    name: "Rana Req76 Slot Assignment Demo",
    scheduleScenario: "req76-slot-assignment",
  },
  ...["Dr. Amr Farouk", "Dr. Manal Youssef", "Dr. Hany Adel", "Dr. Tamer Ibrahim"].map(
    (name, i) => ({ key: `advisor-${i + 2}`, role: "advisor" as const, name }),
  ),
];

export function demoEmail(fixture: Pick<DemoUser, "key" | "role">) {
  return `chronos.${fixture.key}@${fixture.role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`;
}
