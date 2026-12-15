// Sets up Amplify once and exports the data client so every page can use it.
// (We used to do this inside page.tsx but now there are multiple pages.)
import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "@/amplify/data/resource";
import outputs from "@/amplify_outputs.json";

Amplify.configure(outputs);

type DataClient = ReturnType<typeof generateClient<Schema>>;

// In local demo mode (see lib/demo.ts) the pages talk to fake in-memory data.
// The check is written out in full (not imported) so production builds can see
// it is always false and leave the demo file out of the bundle completely.
export const client: DataClient =
  process.env.NODE_ENV === "development" && (process.env.NEXT_PUBLIC_DEMO === "1" || process.env.NEXT_PUBLIC_DEMO === "empty")
    ? (require("./demo").demoClient as DataClient)
    : generateClient<Schema>();

export type WeightEntry = Schema["WeightEntry"]["type"];
export type Goal = Schema["Goal"]["type"];
export type Exercise = Schema["Exercise"]["type"];
export type Workout = Schema["Workout"]["type"];
export type Profile = Schema["Profile"]["type"];
