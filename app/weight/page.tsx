"use client";

import { useEffect, useState } from "react";
import { client, WeightEntry } from "@/lib/client";
import { showWeight, toKg, weightUnit, todayString, prettyDate, weightLimits } from "@/lib/units";
import { errorMessage } from "@/lib/errors";
import { dateSpan, plural } from "@/lib/progress";
import Loading from "@/components/Loading";

export default function WeightLog() {
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [unit, setUnit] = useState("imperial");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // form fields for a new entry
  const [date, setDate] = useState(todayString());
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");

  // fields for editing an entry (editingId is null when nothing is being edited)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editWeight, setEditWeight] = useState("");
  const [editNotes, setEditNotes] = useState("");

  async function loadEntries() {
    try {
      const { data, errors } = await client.queries.listWeightEntries({});
      if (errors) {
        setError(errorMessage(errors, "Could not load your entries."));
      }
      // newest first for the table
      setEntries([...(data ?? [])].reverse());
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not load your entries."));
    }
    setLoading(false);
  }

  useEffect(() => {
    async function loadUnit() {
      try {
        const { data } = await client.queries.getProfile();
        if (data?.unitPreference) setUnit(data.unitPreference);
      } catch (err) {
        console.log(err);
      }
    }
    loadUnit();
    loadEntries();
  }, []);

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    const problem = checkEntry(date, weight);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    try {
      const { errors } = await client.mutations.createWeightEntry({
        entryDate: date,
        weightKg: toKg(Number(weight), unit),
        notes: notes.trim(),
      });
      if (errors) {
        setError(errorMessage(errors, "Could not save that entry."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not save that entry."));
      return;
    } finally {
      setSaving(false);
    }

    setMessage("Logged " + Number(weight).toFixed(1) + " " + weightUnit(unit) + " for " + prettyDate(date) + ".");
    setWeight("");
    setNotes("");
    loadEntries();
  }

  // returns an error message, or "" when the date and weight look fine.
  // skipId is the entry being edited, so it doesn't count as a clash with itself.
  function checkEntry(day: string, value: string, skipId?: string) {
    const limits = weightLimits(unit);
    const n = Number(value);
    if (!day) return "Pick a date.";
    if (day > todayString()) return "The date can't be in the future.";
    // one weigh-in per day keeps the chart and "latest weight" unambiguous
    if (entries.some((e) => e.entryDate === day && e.id !== skipId)) {
      return "You already have a weight for " + prettyDate(day) + ". Use Edit on that row to change it.";
    }
    if (value.trim() === "" || isNaN(n)) return "Enter your weight as a number.";
    if (n < limits.min || n > limits.max) {
      return "Enter a weight between " + limits.min + " and " + limits.max + " " + weightUnit(unit) + ".";
    }
    return "";
  }

  function startEdit(entry: WeightEntry) {
    setError("");
    setMessage("");
    setEditingId(entry.id);
    setEditDate(entry.entryDate);
    setEditWeight(showWeight(entry.weightKg, unit).toFixed(1));
    setEditNotes(entry.notes ?? "");
  }

  async function saveEdit() {
    if (!editingId || saving) return;
    setError("");
    const problem = checkEntry(editDate, editWeight, editingId);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    try {
      const { errors } = await client.mutations.updateWeightEntry({
        id: editingId,
        entryDate: editDate,
        weightKg: toKg(Number(editWeight), unit),
        notes: editNotes.trim(),
      });
      if (errors) {
        setError(errorMessage(errors, "Could not save your changes."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not save your changes."));
      return;
    } finally {
      setSaving(false);
    }
    setEditingId(null);
    loadEntries();
  }

  async function deleteEntry(entry: WeightEntry) {
    if (!confirm("Delete the entry for " + prettyDate(entry.entryDate) + "?")) return;
    setError("");
    setMessage("");
    try {
      const { errors } = await client.mutations.deleteWeightEntry({ id: entry.id });
      if (errors) {
        setError(errorMessage(errors, "Could not delete that entry."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not delete that entry."));
      return;
    }
    if (editingId === entry.id) setEditingId(null);
    loadEntries();
  }

  if (loading) return <Loading rows={2} />;

  const u = weightUnit(unit);
  const limits = weightLimits(unit);
  const span = dateSpan(entries[entries.length - 1]?.entryDate, entries[0]?.entryDate);

  return (
    <div>
      <div className="page-header">
        <h1>Weight log</h1>
        <p>{entries.length > 0 ? span + " · " + plural(entries.length, "entry", "entries") : "Daily weigh-ins make the smoothest chart."}</p>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}

      <section className="panel">
        <h2>Add an entry</h2>
        <form onSubmit={addEntry} className="form-row">
          <div className="form-group">
            <label htmlFor="date">Date</label>
            <input id="date" type="date" value={date} max={todayString()} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="form-group">
            <label htmlFor="weight">Weight ({u})</label>
            <input
              id="weight"
              type="number"
              inputMode="decimal"
              step="any"
              min={limits.min}
              max={limits.max}
              className="input-num"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              required
            />
          </div>
          <div className="form-group grow">
            <label htmlFor="notes">Notes (optional)</label>
            <input id="notes" type="text" maxLength={200} value={notes} placeholder="e.g. after a run" onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="form-group">
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Saving…" : "Add entry"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>History</h2>
        {entries.length === 0 ? (
          <div className="empty">
            <p>No entries yet.</p>
            <p className="empty-hint">Your first weigh-in will show up here and start the chart on the dashboard.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Weight</th>
                  <th className="num">Change</th>
                  <th className="col-notes">Notes</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(showAll ? entries : entries.slice(0, 15)).map((entry, i) => {
                  // entries are newest first, so the previous one is i + 1
                  const prev = entries[i + 1];
                  const change = prev ? showWeight(entry.weightKg, unit) - showWeight(prev.weightKg, unit) : null;

                  return editingId === entry.id ? (
                    <tr
                      key={entry.id}
                      className="editing"
                      onKeyDown={(e) => {
                        // Enter saves and Escape cancels while typing in the row
                        if (!(e.target instanceof HTMLInputElement)) return;
                        if (e.key === "Enter") saveEdit();
                        if (e.key === "Escape") setEditingId(null);
                      }}
                    >
                      <td>
                        <input type="date" aria-label="Date" value={editDate} max={todayString()} onChange={(e) => setEditDate(e.target.value)} />
                      </td>
                      <td className="num">
                        <input
                          type="number"
                          aria-label={"Weight in " + u}
                          step="any"
                          min={limits.min}
                          max={limits.max}
                          className="input-num input-short"
                          value={editWeight}
                          onChange={(e) => setEditWeight(e.target.value)}
                        />
                      </td>
                      <td></td>
                      <td className="col-notes">
                        <input type="text" aria-label="Notes" maxLength={200} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                      </td>
                      <td className="actions">
                        <button className="btn btn-small" onClick={saveEdit} disabled={saving}>
                          {saving ? "Saving…" : "Save"}
                        </button>
                        <button className="btn btn-small btn-outline" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={entry.id}>
                      <td>
                        {prettyDate(entry.entryDate).replace(/, \d{4}$/, "")}
                        <span className="year">, {entry.entryDate.slice(0, 4)}</span>
                      </td>
                      <td className="num strong">
                        {showWeight(entry.weightKg, unit).toFixed(1)} <span className="unit">{u}</span>
                      </td>
                      <td className={"num change" + (change !== null && change < 0 ? " down" : change !== null && change > 0 ? " up" : "")}>
                        {change === null ? "" : (change < 0 ? "−" : change > 0 ? "+" : "±") + Math.abs(change).toFixed(1)}
                      </td>
                      <td className="notes col-notes">{entry.notes}</td>
                      <td className="actions">
                        <button className="btn btn-small btn-ghost" onClick={() => startEdit(entry)}>
                          Edit
                        </button>
                        <button className="btn btn-small btn-ghost btn-danger" onClick={() => deleteEntry(entry)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!showAll && entries.length > 15 && (
              <button type="button" className="btn btn-outline show-more" onClick={() => setShowAll(true)}>
                Show all {entries.length} entries
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
