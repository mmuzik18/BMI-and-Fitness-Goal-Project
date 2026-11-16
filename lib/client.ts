// Sets up Amplify once and exports the data client so every page can use it.
// (We used to do this inside page.tsx but now there are multiple pages.)
import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "@/amplify/data/resource";
import outputs from "@/amplify_outputs.json";

Amplify.configure(outputs);

export const client = generateClient<Schema>();

export type WeightEntry = Schema["WeightEntry"]["type"];
export type Goal = Schema["Goal"]["type"];
export type Exercise = Schema["Exercise"]["type"];
export type Workout = Schema["Workout"]["type"];
export type Profile = Schema["Profile"]["type"];
