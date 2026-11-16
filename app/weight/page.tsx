"use client";

import { useEffect, useState } from "react";
import { client, WeightEntry } from "@/lib/client";
import { showWeight, toKg, weightUnit, todayString, prettyDate } from "@/lib/units";

export default function WeightLog() {
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [unit, setUnit] = useState("imperial");
  const [loading, setLoading] = useState(true);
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
    const { data, errors } = await client.queries.listWeightEntries({});
    if (errors) {
      setError(errors[0].message);
    }
    // newest first for the table
    setEntries((data ?? []).reverse());
    setLoading(false);
  }

  useEffect(() => {
    async function loadUnit() {
      const { data } = await client.queries.getProfile();
      if (data?.unitPreference) setUnit(data.unitPreference);
    }
    loadUnit();
    loadEntries();
  }, []);

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (Number(weight) <= 0) {
      setError("Please enter a valid weight.");
      return;
    }

    const { errors } = await client.mutations.createWeightEntry({
      entryDate: date,
      weightKg: toKg(Number(weight), unit),
      notes: notes,
    });

    if (errors) {
      setError(errors[0].message);
      return;
    }

    setMessage("Entry added!");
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

  async function deleteEntry(id: string) {
    if (!confirm("Delete this entry?")) return;
    const { errors } = await client.mutations.deleteWeightEntry({ id });
    if (errors) {
      setError(errors[0].message);
      return;
    }
    loadEntries();
  }

  return (
    <div>
      <div className="page-header">
        <h1>Weight Log</h1>
        <p>Add your weight as often as you want. Daily works best for the chart.</p>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="card">
        <h2>Add an entry</h2>
        <form onSubmit={addEntry}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="date">Date</label>
              <input id="date" type="date" value={date} max={todayString()} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="form-group">
              <label htmlFor="weight">Weight ({weightUnit(unit)})</label>
              <input
                id="weight"
                type="number"
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label htmlFor="notes">Notes (optional)</label>
              <input id="notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="form-group">
              <button type="submit" className="btn">
                Add entry
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <h2>History</h2>
        {loading ? (
          <p className="loading">Loading...</p>
        ) : entries.length === 0 ? (
          <p className="empty">No entries yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Weight</th>
                <th>Notes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) =>
                editingId === entry.id ? (
                  <tr key={entry.id}>
                    <td>
                      <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
                    </td>
                    <td>
                      <input
                        type="number"
                        step="0.1"
                        value={editWeight}
                        onChange={(e) => setEditWeight(e.target.value)}
                        style={{ width: "90px" }}
                      />
                    </td>
                    <td>
                      <input type="text" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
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
                    <td>{prettyDate(entry.entryDate)}</td>
                    <td>
                      {showWeight(entry.weightKg, unit).toFixed(1)} {weightUnit(unit)}
                    </td>
                    <td>{entry.notes}</td>
                    <td className="actions">
                      <button className="btn btn-small btn-outline" onClick={() => startEdit(entry)}>
                        Edit
                      </button>
                      <button className="btn btn-small btn-danger" onClick={() => deleteEntry(entry.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
