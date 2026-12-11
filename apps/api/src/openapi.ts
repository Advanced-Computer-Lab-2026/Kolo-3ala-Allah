import { registerHallRequestsOpenApi } from "./domains/rooms/hall-request-contract.js";
import { registerEventsOpenApi } from "./domains/events/contract.js";
import { registerClubsOpenApi } from "./domains/clubs/contract.js";
import { registerActivityOpenApi } from "./domains/schedules/activity-contract.js";
import { registerCalendarOpenApi } from "./domains/calendar/contract.js";
import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { registerSystemOpenApi } from "./domains/system/contract.js";
import { registerAccountsOpenApi } from "./domains/accounts/contract.js";
import { registerNotificationsOpenApi } from "./domains/notifications/contract.js";
import { registerOfferingsOpenApi } from "./domains/offerings/contract.js";
import { registerSchedulesOpenApi as registerCalendarSchedulesOpenApi } from "./domains/schedules/calendar-contract.js";
import { registerSchedulesOpenApi } from "./domains/schedules/contract.js";
import { registerTimetableBuilderOpenApi } from "./domains/schedules/timetable-builder-contract.js";
import { registerTermsOpenApi } from "./domains/terms/contract.js";
import { registerCoursesOpenApi } from "./domains/courses/contract.js";
import { registerTranscriptsOpenApi } from "./domains/transcripts/contract.js";
import { registerRequestsOpenApi } from "./domains/requests/contract.js";
import { registerMarketplaceMatchOpenApi } from "./domains/requests/match-contract.js";
import { registerAdvisingOpenApi } from "./domains/advising/contract.js";
import { registerFinanceOpenApi } from "./domains/finance/contract.js";
import { registerGraduationOpenApi } from "./domains/graduation/contract.js";

import { registerSchedulingPreferencesOpenApi } from "./domains/advising/preferences-contract.js";
import { registerAiOpenApi } from "./domains/ai/contract.js";
import { registerRoomsOpenApi } from "./domains/rooms/contract.js";
import { registerRoomAvailabilityOpenApi } from "./domains/rooms/availability-contract.js";
import { registerRoomReservationsOpenApi } from "./domains/rooms/reservation-contract.js";
import { registerRoomStaffOpenApi } from "./domains/rooms/staff-contract.js";
import { registerStudentRoomPolicyOpenApi } from "./domains/rooms/student-policy-contract.js";
import { registerRoomFacilitiesOpenApi } from "./domains/rooms/facilities-contract.js";
import { registerInsightsOpenApi } from "./domains/insights/contract.js";

const registry = new OpenAPIRegistry();
registerSystemOpenApi(registry);
registerCalendarOpenApi(registry);
registerAccountsOpenApi(registry);
registerNotificationsOpenApi(registry);
registerOfferingsOpenApi(registry);
registerCalendarSchedulesOpenApi(registry);
registerSchedulesOpenApi(registry);
registerTimetableBuilderOpenApi(registry);
registerActivityOpenApi(registry);
registerTermsOpenApi(registry);
registerCoursesOpenApi(registry);
registerTranscriptsOpenApi(registry);
registerRequestsOpenApi(registry);
registerMarketplaceMatchOpenApi(registry);
registerAdvisingOpenApi(registry);
registerSchedulingPreferencesOpenApi(registry);
registerFinanceOpenApi(registry);
registerGraduationOpenApi(registry);
registerAiOpenApi(registry);
registerHallRequestsOpenApi(registry);
registerEventsOpenApi(registry);
registerClubsOpenApi(registry);
registerRoomsOpenApi(registry);
registerRoomAvailabilityOpenApi(registry);
registerRoomReservationsOpenApi(registry);
registerRoomStaffOpenApi(registry);
registerStudentRoomPolicyOpenApi(registry);
registerRoomFacilitiesOpenApi(registry);
registerInsightsOpenApi(registry);

export function generateOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Chronos API",
      version: "0.0.0",
    },
  });
}
