"use client";

import { useEffect, useState } from "react";
import { client } from "@/lib/client";
import { CM_PER_INCH, calcBMI, bmiCategory, showWeight, weightUnit } from "@/lib/units";

export default function ProfilePage() {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("imperial");
  const [feet, setFeet] = useState("");
  const [inches, setInches] = useState("");
  const [cm, setCm] = useState("");
  const [latestKg, setLatestKg] = useState<number | null>(null);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadProfile() {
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
          // split cm into feet and inches for the imperial inputs
          const totalInches = Math.round(p.heightCm / CM_PER_INCH);
          setFeet(String(Math.floor(totalInches / 12)));
          setInches(String(totalInches % 12));
        }
      }

      const list = entriesRes.data ?? [];
      if (list.length > 0) setLatestKg(list[list.length - 1].weightKg);
    }
    loadProfile();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    let newHeight;
    if (unit === "metric") {
      newHeight = Number(cm);
    } else {
      newHeight = (Number(feet) * 12 + Number(inches)) * CM_PER_INCH;
    }

    const { errors } = await client.mutations.saveProfile({
      displayName: name,
      heightCm: newHeight ? Math.round(newHeight * 10) / 10 : null,
      unitPreference: unit,
    });

    if (errors) {
      setError(errors[0].message);
      return;
    }
    setHeightCm(newHeight);
    setMessage("Profile saved.");
  }

  let bmi = null;
  if (latestKg && heightCm) {
    bmi = calcBMI(latestKg, heightCm);
  }

  return (
    <div>
      <div className="page-header">
        <h1>Profile</h1>
        <p>Your height is used to work out your BMI.</p>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="two-col">
        <div className="card">
          <h2>Your info</h2>
          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label htmlFor="name">Display name</label>
              <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="form-group">
              <label htmlFor="unit">Units</label>
              <select id="unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="imperial">Imperial (lbs, ft/in, miles)</option>
                <option value="metric">Metric (kg, cm, km)</option>
              </select>
            </div>

            {unit === "imperial" ? (
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="feet">Height (ft)</label>
                  <input id="feet" type="number" value={feet} onChange={(e) => setFeet(e.target.value)} style={{ width: "80px" }} />
                </div>
                <div className="form-group">
                  <label htmlFor="inches">(in)</label>
                  <input id="inches" type="number" value={inches} onChange={(e) => setInches(e.target.value)} style={{ width: "80px" }} />
                </div>
              </div>
            ) : (
              <div className="form-group">
                <label htmlFor="cm">Height (cm)</label>
                <input id="cm" type="number" step="0.1" value={cm} onChange={(e) => setCm(e.target.value)} />
              </div>
            )}

            <button type="submit" className="btn">
              Save profile
            </button>
          </form>
        </div>

        <div className="card">
          <h2>Your BMI</h2>
          {bmi ? (
            <div>
              <p className="stat-value">{bmi.toFixed(1)}</p>
              <p>
                Category: <strong>{bmiCategory(bmi)}</strong>
              </p>
              <p className="stat-sub">
                Based on your latest weight of {showWeight(latestKg!, unit).toFixed(1)} {weightUnit(unit)}.
              </p>
            </div>
          ) : (
            <p className="empty">Add your height and log a weight to see your BMI.</p>
          )}

          <table style={{ marginTop: "15px" }}>
            <thead>
              <tr>
                <th>BMI</th>
                <th>Category</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Below 18.5</td>
                <td>Underweight</td>
              </tr>
              <tr>
                <td>18.5 - 24.9</td>
                <td>Healthy weight</td>
              </tr>
              <tr>
                <td>25 - 29.9</td>
                <td>Overweight</td>
              </tr>
              <tr>
                <td>30 and above</td>
                <td>Obese</td>
              </tr>
            </tbody>
          </table>
          <p className="stat-sub">BMI doesn&apos;t account for muscle mass, so treat it as a rough guide.</p>
        </div>
      </div>
    </div>
  );
}
