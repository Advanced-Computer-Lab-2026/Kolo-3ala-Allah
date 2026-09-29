import express from "express";
import { systemRouter } from "./domains/system/routes.js";

export function createApp() {
  const app = express();

  app.use("/api", systemRouter);

  return app;
}
