import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { registerSystemOpenApi } from "./domains/system/contract.js";
import { registerAccountsOpenApi } from "./domains/accounts/contract.js";

const registry = new OpenAPIRegistry();
registerSystemOpenApi(registry);
registerAccountsOpenApi(registry);

export function generateOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Chronos API",
      version: "0.0.0",
    },
  });
}
