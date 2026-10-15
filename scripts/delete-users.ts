process.env.CHRONOS_DEMO_SWAP_FIXTURES = "true";
const { manageUsers } = await import("./users.js");
await manageUsers("delete");
