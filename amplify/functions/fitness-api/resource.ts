import { defineFunction } from "@aws-amplify/backend";

/**
 * Handles every API request for the app by running SQL against Aurora
 * through the RDS Data API. See handler.ts for the operations.
 */
export const fitnessApi = defineFunction({
  name: "fitness-api",
  entry: "./handler.ts",
  runtime: 20,
  // Leaves time for the database to wake up if it was paused.
  timeoutSeconds: 30,
});
