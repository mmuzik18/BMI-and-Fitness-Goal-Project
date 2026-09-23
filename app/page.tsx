"use client";

import { useState, useEffect } from "react";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "@/amplify/data/resource";
import "./../app/app.css";
import { Amplify } from "aws-amplify";
import outputs from "@/amplify_outputs.json";
import { Authenticator } from "@aws-amplify/ui-react";
import "@aws-amplify/ui-react/styles.css";

Amplify.configure(outputs);

const client = generateClient<Schema>();

const KG_PER_LB = 0.45359237;
const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time

/**
 * Temporary page for checking that login and the database work end to end.
 * It will be replaced by the real dashboard.
 */
function WeightLog() {
  const [entries, setEntries] = useState<Schema["WeightEntry"]["type"][]>([]);
  const [weightLbs, setWeightLbs] = useState("");
  const [error, setError] = useState("");

  async function loadEntries() {
    const { data, errors } = await client.queries.listWeightEntries({});
    if (errors) setError(errors[0].message);
    setEntries(data ?? []);
  }

  useEffect(() => {
    loadEntries();
  }, []);

  async function addEntry(event: React.FormEvent) {
    event.preventDefault();
    const { errors } = await client.mutations.createWeightEntry({
      entryDate: today(),
      weightKg: Number(weightLbs) * KG_PER_LB,
    });
    if (errors) return setError(errors[0].message);
    setWeightLbs("");
    loadEntries();
  }

  async function deleteEntry(id: string) {
    await client.mutations.deleteWeightEntry({ id });
    loadEntries();
  }

  return (
    <>
      <form onSubmit={addEntry}>
        <input
          type="number"
          step="0.1"
          placeholder="Today's weight (lbs)"
          value={weightLbs}
          onChange={(e) => setWeightLbs(e.target.value)}
          required
        />
        <button type="submit">Add entry</button>
      </form>
      {error && <p>{error}</p>}
      <ul>
        {entries.map((entry) => (
          <li key={entry.id} onClick={() => deleteEntry(entry.id)}>
            {entry.entryDate}: {(entry.weightKg / KG_PER_LB).toFixed(1)} lbs
          </li>
        ))}
      </ul>
      <p>Click an entry to delete it.</p>
    </>
  );
}

export default function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <main>
          <h1>BMI & Fitness Goal Tracker</h1>
          <p>Signed in as {user?.signInDetails?.loginId}</p>
          <WeightLog />
          <button onClick={signOut}>Sign out</button>
        </main>
      )}
    </Authenticator>
  );
}
