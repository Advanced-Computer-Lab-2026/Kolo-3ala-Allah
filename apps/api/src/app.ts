import express from "express";
import { schedulingPreferencesRouter } from "./domains/advising/preferences-routes.js";
import type { createSchedulingPreferencesService } from "./domains/advising/preferences-service.js";
import { systemRouter } from "./domains/system/routes.js";
import { toNodeHandler } from "better-auth/node";
import type { Auth } from "./infrastructure/auth.js";
import { accountsRouter } from "./domains/accounts/routes.js";
import {
  getOwnProfile,
  getAllStudents,
  getStudentDetails,
  getAdvisorCandidate,
  addAdvisor,
  setAccountStatus,
  removeAdvisor,
  assignAdvisorToAdvisingStudent,
  listActiveAdvisors,
} from "./domains/accounts/service.js";
import { notificationsRouter } from "./domains/notifications/routes.js";
import { createNotificationService } from "./domains/notifications/service.js";
import { offeringsRouter } from "./domains/offerings/routes.js";
import type { createOfferingService } from "./domains/offerings/service.js";
import { schedulesRouter } from "./domains/schedules/routes.js";
import type { createCalendarService } from "./domains/schedules/calendar-service.js";
import {
  assignStandardScheduleGroup,
  getStudentSchedule,
  getRegisteredCourseDetails,
} from "./domains/schedules/service.js";
import { termsRouter } from "./domains/terms/routes.js";
import type { createTermService } from "./domains/terms/service.js";
import { coursesRouter } from "./domains/courses/routes.js";
import type { createCourseService } from "./domains/courses/service.js";
import { transcriptsRouter } from "./domains/transcripts/routes.js";
import type { createTranscriptService } from "./domains/transcripts/service.js";
import { requestsRouter } from "./domains/requests/routes.js";
import type { createRequestsService } from "./domains/requests/service.js";
import { advisingRouter } from "./domains/advising/routes.js";
import { getAcademicHistory } from "./domains/advising/academic-history-service.js";
import {
  filterAdvisingStudents,
  getAdvisingStudentFilterOptions,
  getAdvisingStudents,
  getMandatoryCourseCandidates,
  searchAdvisingStudentRoster,
} from "./domains/advising/service.js";
import { financeRouter } from "./domains/finance/routes.js";
import { getOwnWallet } from "./domains/finance/service.js";
import type {
  listStandardScheduleTemplates,
  updateStandardScheduleTemplate,
} from "./domains/schedules/standard-template-service.js";
import type {
  createStandardScheduleTemplate,
  getTemplateCreationOptions,
} from "./domains/schedules/standard-template-creation.js";

export function createApp(
  auth: Auth,
  services: {
    profiles?: {
      getOwnProfile?: typeof getOwnProfile;
      getAllStudents?: typeof getAllStudents;
      getStudentDetails?: typeof getStudentDetails;
      getAcademicHistory?: typeof getAcademicHistory;
      getAdvisorCandidate?: typeof getAdvisorCandidate;
      addAdvisor?: typeof addAdvisor;
      setAccountStatus?: typeof setAccountStatus;
      removeAdvisor?: typeof removeAdvisor;
      listActiveAdvisors?: typeof listActiveAdvisors;
      assignAdvisorToAdvisingStudent?: typeof assignAdvisorToAdvisingStudent;
    };
    notifications?: ReturnType<typeof createNotificationService>;
    offerings?: ReturnType<typeof createOfferingService>;
    schedules?: ReturnType<typeof createCalendarService>;
    assignStandardScheduleGroup?: typeof assignStandardScheduleGroup;
    standardTemplates?: {
      list?: typeof listStandardScheduleTemplates;
      update?: typeof updateStandardScheduleTemplate;
      create?: typeof createStandardScheduleTemplate;
      creationOptions?: typeof getTemplateCreationOptions;
    };
    terms?: ReturnType<typeof createTermService>;
    courses?: ReturnType<typeof createCourseService>;
    transcripts?: ReturnType<typeof createTranscriptService>;
    requests?: ReturnType<typeof createRequestsService>;
    advising?: {
      getAdvisingStudents?: typeof getAdvisingStudents;
      searchAdvisingStudentRoster?: typeof searchAdvisingStudentRoster;
      filterAdvisingStudents?: typeof filterAdvisingStudents;
      getAdvisingStudentFilterOptions?: typeof getAdvisingStudentFilterOptions;
      getMandatoryCourseCandidates?: typeof getMandatoryCourseCandidates;
      getStudentDetails?: typeof getStudentDetails;
      getAcademicHistory?: typeof getAcademicHistory;
    };
    schedulingPreferences?: ReturnType<typeof createSchedulingPreferencesService>;
    finance?: {
      getOwnWallet?: typeof getOwnWallet;
    };
    scheduleHelpers?: {
      getStudentSchedule?: typeof getStudentSchedule;
      getRegisteredCourseDetails?: typeof getRegisteredCourseDetails;
    };
  } = {},
) {
  const app = express();

  const allowed = new Set([
    "POST /sign-in/email",
    "POST /sign-out",
    "POST /email-otp/request-password-reset",
    "POST /email-otp/reset-password",
  ]);

  app.use("/api/auth", (req, res, next) => {
    if (!allowed.has(`${req.method} ${req.path}`)) {
      res.sendStatus(404);
      return;
    }

    next();
  });

  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use("/api/courses/import", express.json({ limit: "250kb" }));
  app.use(express.json());

  app.use("/api", accountsRouter(auth, services.profiles));
  app.use("/api", notificationsRouter(auth, services.notifications));
  app.use("/api", offeringsRouter(auth, services.offerings));
  app.use(
    "/api",
    schedulesRouter(
      auth,
      services.schedules,
      services.requests,
      services.assignStandardScheduleGroup,
      services.standardTemplates,
      services.scheduleHelpers,
    ),
  );
  app.use("/api", termsRouter(auth, services.terms));
  app.use("/api", coursesRouter(auth, services.courses));
  app.use("/api", transcriptsRouter(auth, services.transcripts));
  app.use("/api", requestsRouter(auth, services.requests));
  app.use("/api", advisingRouter(auth, services.advising));
  app.use("/api", schedulingPreferencesRouter(auth, services.schedulingPreferences));
  app.use("/api", financeRouter(auth, services.finance));

  app.use("/api", systemRouter);

  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        error.status === 413
      ) {
        res.status(413).json({ message: "Request is too large." });
        return;
      }
      console.error("API request failed", error);
      res.status(500).json({ message: "The service is unavailable. Please try again." });
    },
  );

  return app;
}
