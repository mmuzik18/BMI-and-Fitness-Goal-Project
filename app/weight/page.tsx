"use client";

import { useEffect, useState } from "react";
import { client, WeightEntry } from "@/lib/client";
import { showWeight, toKg, weightUnit, todayString, prettyDate } from "@/lib/units";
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
        setError(errors[0].message);
      }
      // newest first for the table
      setEntries((data ?? []).reverse());
    } catch (err) {
      console.log(err);
      setError("Could not load your entries. The database might be waking up, try refreshing in a few seconds.");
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

    if (Number(weight) <= 0) {
      setError("Enter a weight above zero.");
      return;
    }

    setSaving(true);
    const { errors } = await client.mutations.createWeightEntry({
      entryDate: date,
      weightKg: toKg(Number(weight), unit),
      notes: notes,
    });
    setSaving(false);

    if (errors) {
      setError(errors[0].message);
      return;
    }

    setMessage("Logged " + Number(weight).toFixed(1) + " " + weightUnit(unit) + " for " + prettyDate(date) + ".");
    setWeight("");
    setNotes("");
    loadEntries();
  }

  function startEdit(entry: WeightEntry) {
    setEditingId(entry.id);
    setEditDate(entry.entryDate);
    setEditWeight(showWeight(entry.weightKg, unit).toFixed(1));
    setEditNotes(entry.notes ?? "");
  }

  async function saveEdit() {
    if (!editingId) return;
    if (Number(editWeight) <= 0) {
      setError("Enter a weight above zero.");
      return;
    }
    const { errors } = await client.mutations.updateWeightEntry({
      id: editingId,
      entryDate: editDate,
      weightKg: toKg(Number(editWeight), unit),
      notes: editNotes,
    });
    if (errors) {
      setError(errors[0].message);
      return;
    }
    setEditingId(null);
    loadEntries();
  }

  async function deleteEntry(entry: WeightEntry) {
    if (!confirm("Delete the entry for " + prettyDate(entry.entryDate) + "?")) return;
    const { errors } = await client.mutations.deleteWeightEntry({ id: entry.id });
    if (errors) {
      setError(errors[0].message);
      return;
    }
    loadEntries();
  }

  if (loading) return <Loading rows={2} />;

  const u = weightUnit(unit);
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
              step="0.1"
              min="0"
              className="input-num"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              required
            />
          </div>
          <div className="form-group grow">
            <label htmlFor="notes">Notes (optional)</label>
            <input id="notes" type="text" value={notes} placeholder="e.g. after a run" onChange={(e) => setNotes(e.target.value)} />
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
                    <tr key={entry.id} className="editing">
                      <td>
                        <input type="date" aria-label="Date" value={editDate} max={todayString()} onChange={(e) => setEditDate(e.target.value)} />
                      </td>
                      <td className="num">
                        <input
                          type="number"
                          aria-label={"Weight in " + u}
                          step="0.1"
                          className="input-num input-short"
                          value={editWeight}
                          onChange={(e) => setEditWeight(e.target.value)}
                        />
                      </td>
                      <td></td>
                      <td className="col-notes">
                        <input type="text" aria-label="Notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                      </td>
                      <td className="actions">
                        <button className="btn btn-small" onClick={saveEdit}>
                          Save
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
