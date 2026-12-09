import type { roles } from "../domains/accounts/policy.js";

export const demoSeedTag = "chronos-auth-demo-v1";
export type DemoUser = {
  key: string;
  role: (typeof roles)[number];
  name: string;
  scheduleScenario?: "review-ready" | "draft" | "req76-slot-assignment" | "deadline-reminder";
};

export const comparisonDemoStudent: DemoUser = {
  key: "advising-student-11",
  role: "advising-student",
  name: "Salma Nasser",
  scheduleScenario: "review-ready",
};

const financeDemoFixtures: DemoUser[] = Array.from({ length: 100 }, (_, i) => ({
  key: `finance-demo-student-${i + 1}`,
  role: "advising-student" as const,
  name: `Finance Demo Student ${String(i + 1).padStart(3, "0")}`,
}));

export const demoUsers: DemoUser[] = [
  { key: "normal-student", role: "normal-student", name: "Omar Ahmed" },
  ...(process.env.CHRONOS_DEMO_SWAP_FIXTURES === "true"
    ? [{ key: "normal-student-2", role: "normal-student" as const, name: "Mina Youssef" }]
    : []),
  ...(process.env.CHRONOS_DEMO_MARKETPLACE_FIXTURES === "true"
    ? [
        {
          key: "marketplace-student-a",
          role: "normal-student" as const,
          name: "Layla Farouk",
        },
        {
          key: "marketplace-student-b",
          role: "normal-student" as const,
          name: "Youssef Mansour",
        },
        {
          key: "marketplace-student-c",
          role: "normal-student" as const,
          name: "Nour El-Din",
        },
      ]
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
  { key: "advising-student-12", role: "advising-student", name: "Yara Hassan" },
  comparisonDemoStudent,
  {
    key: "advising-student-13",
    role: "advising-student",
    name: "Mariam Samir",
    scheduleScenario: "draft",
  },
  {
    key: "advising-student-14",
    role: "advising-student",
    name: "Rana Nabil",
    scheduleScenario: "req76-slot-assignment",
  },
  // REQ-118 probation warning examples; see accounts/demo-probation.ts.
  { key: "advising-student-15", role: "advising-student", name: "Rania Sobhy" },
  { key: "advising-student-16", role: "advising-student", name: "Karim Fawzy" },
  { key: "advising-student-17", role: "advising-student", name: "Dalia Fathy" },
  // REQ-121 advising deadline reminder example; see provisionDemoDeadlineReminder.
  {
    key: "advising-student-18",
    role: "advising-student",
    name: "Hossam Reda",
    scheduleScenario: "deadline-reminder",
  },
  ...["Dr. Amr Farouk", "Dr. Manal Youssef", "Dr. Hany Adel", "Dr. Tamer Ibrahim"].map(
    (name, i) => ({ key: `advisor-${i + 2}`, role: "advisor" as const, name }),
  ),
  ...(process.env.VITEST || process.env.NODE_ENV === "test" ? [] : financeDemoFixtures),
];

export function demoEmail(fixture: Pick<DemoUser, "key" | "role">) {
  return `chronos.${fixture.key}@${fixture.role.endsWith("student") ? "student.guc.edu.eg" : "guc.edu.eg"}`;
}
