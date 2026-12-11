/**
 * Manual trigger for one cycle of per-semester AI student recommendation notifications.
 *
 * Usage:
 *   pnpm insights:term-recommendations --term <academicTermId>
 *   pnpm insights:term-recommendations --term=<academicTermId> [--include-summer] [--allow-outside-window]
 */
import { connectDatabase, loadApiEnvironment } from "../apps/api/src/infrastructure/database.js";
import {
  insightsAiService,
  insightsTrendsService,
} from "../apps/api/src/domains/insights/service.js";
import {
  DEFAULT_TERM_RECOMMENDATION_SEASONS,
  sendTermStudentRecommendations,
  type TermSeason,
} from "../apps/api/src/domains/insights/term-recommendations-worker.js";

const MONGO_ID_PATTERN = /^[a-f\d]{24}$/i;

const USAGE = [
  "Usage: pnpm insights:term-recommendations --term <academicTermId> [--include-summer] [--allow-outside-window]",
  "  --term <id>             24-character hex AcademicTerm ID (required)",
  "  --include-summer        Allow Summer terms in addition to Winter and Spring",
  "  --allow-outside-window  Bypass start-date/advising-deadline window checks (demos/tests only)",
].join("\n");

function parseCliArgs(argv: readonly string[]): {
  academicTermId: string | null;
  includeSummer: boolean;
  allowOutsideWindow: boolean;
  unknownArg: string | null;
} {
  let academicTermId: string | null = null;
  let includeSummer = false;
  let allowOutsideWindow = false;
  let unknownArg: string | null = null;

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!;
    if (arg === "--") continue;
    if (arg === "--term") {
      academicTermId = argv[index + 1] ?? null;
      index += 1;
      continue;
    }
    if (arg.startsWith("--term=")) {
      academicTermId = arg.slice("--term=".length);
      continue;
    }
    if (arg === "--include-summer") {
      includeSummer = true;
      continue;
    }
    if (arg === "--allow-outside-window") {
      allowOutsideWindow = true;
      continue;
    }
    unknownArg = arg;
    break;
  }

  return { academicTermId, includeSummer, allowOutsideWindow, unknownArg };
}

const parsed = parseCliArgs(process.argv.slice(2));
if (parsed.unknownArg) {
  console.error(`Unknown argument: ${parsed.unknownArg}\n\n${USAGE}`);
  process.exit(1);
}
if (!parsed.academicTermId || !MONGO_ID_PATTERN.test(parsed.academicTermId)) {
  console.error(`Expected a valid 24-character hex AcademicTerm ID for --term.\n\n${USAGE}`);
  process.exit(1);
}

const seasons: readonly TermSeason[] = parsed.includeSummer
  ? ["winter", "spring", "summer"]
  : DEFAULT_TERM_RECOMMENDATION_SEASONS;

loadApiEnvironment();
const connection = await connectDatabase();
let exitCode = 0;

try {
  const summary = await sendTermStudentRecommendations({
    academicTermId: parsed.academicTermId,
    seasons,
    allowOutsideWindow: parsed.allowOutsideWindow,
    services: {
      trends: insightsTrendsService,
      ai: insightsAiService,
    },
  });

  if (summary.termsProcessed === 0 && summary.skippedOutsideWindow === 0) {
    console.error(`No AcademicTerm found with ID "${parsed.academicTermId}".`);
    exitCode = 1;
  } else {
    console.log(
      [
        `Term student recommendations complete for term ${parsed.academicTermId}:`,
        `  termsProcessed:       ${summary.termsProcessed}`,
        `  sent:                 ${summary.sent}`,
        `  skippedExisting:      ${summary.skippedExisting}`,
        `  skippedNoData:        ${summary.skippedNoData}`,
        `  skippedOutsideWindow: ${summary.skippedOutsideWindow}`,
        `  failed:               ${summary.failed}`,
      ].join("\n"),
    );
    if (summary.failed > 0) exitCode = 1;
  }
} finally {
  await connection.close();
}

process.exit(exitCode);
