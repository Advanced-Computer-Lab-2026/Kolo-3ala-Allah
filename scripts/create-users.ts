process.env.CHRONOS_DEMO_SWAP_FIXTURES = "true";
process.env.CHRONOS_DEMO_NONMATCHING_SWAP_FIXTURE = "true";
process.env.CHRONOS_DEMO_MARKETPLACE_FIXTURES ??= "true";
const { manageUsers } = await import("./users.js");
await manageUsers("create");
