import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Start the game engine
crons.interval("game-engine", { seconds: 30 }, internal.gameEngine.runGameLoop, {});

export default crons;
