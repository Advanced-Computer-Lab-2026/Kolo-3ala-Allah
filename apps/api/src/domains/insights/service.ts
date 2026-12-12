import { createInsightsAiService } from "./ai-service.js";
import { insightsTrendsService } from "./trends-service.js";

export { insightsTrendsService } from "./trends-service.js";
export { createInsightsAiService } from "./ai-service.js";
export {
  DEFAULT_TERM_RECOMMENDATION_SEASONS,
  sendTermStudentRecommendations,
  startTermRecommendationsWorker,
} from "./term-recommendations-worker.js";

export const insightsAiService = createInsightsAiService({
  trends: insightsTrendsService,
});
