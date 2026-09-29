import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { generateOpenApiDocument } from "../src/openapi.js";

const destination = fileURLToPath(new URL("../openapi.json", import.meta.url));
await writeFile(destination, `${JSON.stringify(generateOpenApiDocument(), null, 2)}\n`);
