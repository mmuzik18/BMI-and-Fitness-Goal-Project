"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { client } from "@/lib/client";
import { CM_PER_INCH, HEIGHT_MIN_CM, HEIGHT_MAX_CM, calcBMI, bmiCategory, showWeight, weightUnit } from "@/lib/units";
import { errorMessage } from "@/lib/errors";
import Loading from "@/components/Loading";

// BMI scale drawn from 15 to 40 so the marker has room on both ends
const SCALE_MIN = 15;
const SCALE_MAX = 40;
const BANDS = [
  { label: "Underweight", range: "Below 18.5", from: SCALE_MIN, to: 18.5 },
  { label: "Healthy weight", range: "18.5 – 24.9", from: 18.5, to: 25 },
  { label: "Overweight", range: "25 – 29.9", from: 25, to: 30 },
  { label: "Obese", range: "30 and above", from: 30, to: SCALE_MAX },
];

// split a height in cm into the feet and inches boxes
function toFeetInches(heightCm: number) {
  const totalInches = Math.round(heightCm / CM_PER_INCH);
  return { feet: String(Math.floor(totalInches / 12)), inches: String(totalInches % 12) };
}

function scalePos(bmi: number) {
  const clamped = Math.max(SCALE_MIN, Math.min(SCALE_MAX, bmi));
  return ((clamped - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
}

export default function ProfilePage() {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("imperial");
  const [feet, setFeet] = useState("");
  const [inches, setInches] = useState("");
  const [cm, setCm] = useState("");
  const [latestKg, setLatestKg] = useState<number | null>(null);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const [profileRes, entriesRes] = await Promise.all([
          client.queries.getProfile(),
          client.queries.listWeightEntries({}),
        ]);

        const p = profileRes.data;
        if (p) {
          setName(p.displayName ?? "");
          setUnit(p.unitPreference ?? "imperial");
          if (p.heightCm) {
            setHeightCm(p.heightCm);
            setCm(String(p.heightCm));
            const fi = toFeetInches(p.heightCm);
            setFeet(fi.feet);
            setInches(fi.inches);
          }
        }

        const list = entriesRes.data ?? [];
        if (list.length > 0) setLatestKg(list[list.length - 1].weightKg);
      } catch (err) {
        console.log(err);
        setError(errorMessage(err, "Could not load your profile."));
      }
      setLoading(false);
    }
    loadProfile();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (unit === "imperial" && inches !== "" && (Number(inches) < 0 || Number(inches) >= 12)) {
      setError("Inches should be between 0 and 11.");
      return;
    }
    const newHeight = heightFromInputs(unit);
    if (newHeight === undefined) {
      setError("Enter your height as a number.");
      return;
    }
    if (newHeight !== null && (newHeight < HEIGHT_MIN_CM || newHeight > HEIGHT_MAX_CM)) {
      setError(
        unit === "metric"
          ? "Enter a height between " + HEIGHT_MIN_CM + " and " + HEIGHT_MAX_CM + " cm."
          : "Enter a height between 3 ft and 8 ft 2 in."
      );
      return;
    }
    const rounded = newHeight === null ? null : Math.round(newHeight * 10) / 10;

    setSaving(true);
    try {
      const { errors } = await client.mutations.saveProfile({
        displayName: name.trim(),
        heightCm: rounded,
        unitPreference: unit,
      });
      if (errors) {
        setError(errorMessage(errors, "Could not save your profile."));
        return;
      }
    } catch (err) {
      console.log(err);
      setError(errorMessage(err, "Could not save your profile."));
      return;
    } finally {
      setSaving(false);
    }
    setName(name.trim());
    setHeightCm(rounded);
    setMessage("Profile saved.");
  }

  // height in cm from whichever inputs are showing.
  // null means the boxes are empty, undefined means they don't hold a number.
  function heightFromInputs(which: string): number | null | undefined {
    if (which === "metric") {
      if (cm.trim() === "") return null;
      const n = Number(cm);
      return isNaN(n) ? undefined : n;
    }
    if (feet.trim() === "" && inches.trim() === "") return null;
    const total = Number(feet || 0) * 12 + Number(inches || 0);
    return isNaN(total) ? undefined : total * CM_PER_INCH;
  }

  // carry the height over when switching units so it doesn't get lost
  function switchUnit(next: string) {
    if (next === unit) return;
    const h = heightFromInputs(unit);
    if (typeof h === "number" && h > 0) {
      if (next === "metric") {
        setCm(String(Math.round(h * 10) / 10));
      } else {
        const fi = toFeetInches(h);
        setFeet(fi.feet);
        setInches(fi.inches);
      }
    }
    setUnit(next);
  }

  if (loading) return <Loading rows={1} />;

  const bmi = latestKg && heightCm ? calcBMI(latestKg, heightCm) : null;
  const category = bmi ? bmiCategory(bmi) : null;

  return (
    <div>
      <div className="page-header">
        <h1>Profile</h1>
        <p>Your height is used to work out your BMI. Units change how every page shows weight and distance.</p>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}

      <div className="split">
        <section className="panel">
          <h2>Your info</h2>
          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label htmlFor="name">Display name</label>
              <input id="name" type="text" maxLength={100} autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <fieldset className="form-group">
              <legend>Units</legend>
              <div className="segmented">
                <label>
                  <input type="radio" name="unit" value="imperial" checked={unit === "imperial"} onChange={() => switchUnit("imperial")} />
                  <span>Imperial · lbs, ft/in, mi</span>
                </label>
                <label>
                  <input type="radio" name="unit" value="metric" checked={unit === "metric"} onChange={() => switchUnit("metric")} />
                  <span>Metric · kg, cm, km</span>
                </label>
              </div>
            </fieldset>

            {unit === "imperial" ? (
              <fieldset className="form-group">
                <legend>Height</legend>
                <div className="form-row tight">
                  <div className="input-suffix">
                    <input id="feet" type="number" min="3" max="8" inputMode="numeric" aria-label="Feet" className="input-num input-tiny" value={feet} onChange={(e) => setFeet(e.target.value)} />
                    <span>ft</span>
                  </div>
                  <div className="input-suffix">
                    <input id="inches" type="number" min="0" max="11" inputMode="numeric" aria-label="Inches" className="input-num input-tiny" value={inches} onChange={(e) => setInches(e.target.value)} />
                    <span>in</span>
                  </div>
                </div>
              </fieldset>
            ) : (
              <div className="form-group">
                <label htmlFor="cm">Height (cm)</label>
                <input id="cm" type="number" min={HEIGHT_MIN_CM} max={HEIGHT_MAX_CM} step="any" inputMode="decimal" className="input-num input-short" value={cm} onChange={(e) => setCm(e.target.value)} />
              </div>
            )}

            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Saving…" : "Save profile"}
            </button>
          </form>
        </section>

        <section className="panel">
          <h2>Your BMI</h2>
          {bmi ? (
            <div className="bmi-now">
              <p className="stat-value">{bmi.toFixed(1)}</p>
              <p>
                <strong>{category}</strong>
                <span className="muted">
                  {" "}
                  · from your latest weight of {showWeight(latestKg!, unit).toFixed(1)} {weightUnit(unit)}
                </span>
              </p>
            </div>
          ) : (
            <p className="empty-hint">
              {heightCm ? (
                <>
                  <Link href="/weight">Log a weight</Link> to see your BMI.
                </>
              ) : (
                "Add your height to see your BMI."
              )}
            </p>
          )}

          <div className="bmi-scale" aria-hidden={!bmi}>
            <div className="bmi-bands">
              {BANDS.map((b) => (
                <span
                  key={b.label}
                  className={"bmi-band" + (category === b.label ? " current" : "")}
                  style={{ flexGrow: b.to - b.from }}
                />
              ))}
            </div>
            {bmi && <span className="bmi-marker" style={{ left: scalePos(bmi) + "%" }} />}
          </div>

          <table className="data-table bmi-table">
            <thead>
              <tr>
                <th>BMI</th>
                <th>Category</th>
              </tr>
            </thead>
            <tbody>
              {BANDS.map((b) => (
                <tr key={b.label} className={category === b.label ? "current" : ""}>
                  <td className="num-left">{b.range}</td>
                  <td>{b.label}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="form-note">BMI doesn&apos;t account for muscle mass, so treat it as a rough guide. Categories are the CDC adult ranges.</p>
        </section>
      </div>
    </div>
  );
}
