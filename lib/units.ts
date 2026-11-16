// Helper functions for converting units and calculating BMI.
// Everything is saved in the database as metric (kg, cm, km) so we convert
// to pounds/inches/miles only when showing it to the user.

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;
export const KM_PER_MILE = 1.609344;

// convert kg from the database into whatever unit the user picked
export function showWeight(kg: number, unit: string) {
  if (unit === "metric") {
    return kg;
  }
  return kg / KG_PER_LB;
}

// convert what the user typed back into kg before saving
export function toKg(value: number, unit: string) {
  if (unit === "metric") {
    return value;
  }
  return value * KG_PER_LB;
}

export function weightUnit(unit: string) {
  return unit === "metric" ? "kg" : "lbs";
}

export function showDistance(km: number, unit: string) {
  return unit === "metric" ? km : km / KM_PER_MILE;
}

export function toKm(value: number, unit: string) {
  return unit === "metric" ? value : value * KM_PER_MILE;
}

export function distanceUnit(unit: string) {
  return unit === "metric" ? "km" : "mi";
}

// BMI = weight (kg) / height (m) squared
export function calcBMI(weightKg: number, heightCm: number) {
  const meters = heightCm / 100;
  return weightKg / (meters * meters);
}

// categories from the CDC adult BMI chart
export function bmiCategory(bmi: number) {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Healthy weight";
  if (bmi < 30) return "Overweight";
  return "Obese";
}

// returns todays date as YYYY-MM-DD in local time
// (toISOString uses UTC which gave us the wrong day at night)
export function todayString() {
  return new Date().toLocaleDateString("en-CA");
}

// "2026-11-03" -> "Nov 3, 2026"
export function prettyDate(date: string) {
  const d = new Date(date + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
