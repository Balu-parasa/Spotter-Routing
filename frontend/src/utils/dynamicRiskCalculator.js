/**
 * Dynamic Risk Recalculator for 0-48 Hour Forecast Slider.
 * Recomputes checkpoint weather variables, risk classifications, and load-weight rules
 * in real-time as the user slides across forecast hours.
 */

export const RISK_COLORS = {
  'Low': '#16A34A',
  'Moderate': '#EAB308',
  'High': '#F97316',
  'Severe': '#DC2626',
  'No Travel': '#7F1D1D'
};

const SEVERITY_RANK = {
  'Low': 1,
  'Moderate': 2,
  'High': 3,
  'Severe': 4,
  'No Travel': 5
};

export function classifyWind(windMph) {
  if (windMph === null || windMph === undefined) return ['Low', 'No wind data'];
  const w = Number(windMph);
  if (w >= 55) return ['No Travel', `Wind ${w} mph >= 55 mph No-Travel limit.`];
  if (w >= 45) return ['Severe', `Wind ${w} mph is in severe range (45–54 mph).`];
  if (w >= 35) return ['High', `Wind ${w} mph is in high range (35–44 mph).`];
  if (w >= 25) return ['Moderate', `Wind ${w} mph is in moderate range (25–34 mph).`];
  return ['Low', `Wind ${w} mph is in low range (< 25 mph).`];
}

export function classifyRain(rainIn) {
  if (rainIn === null || rainIn === undefined) return ['Low', 'No rain data'];
  const r = Number(rainIn);
  if (r > 1.00) return ['No Travel', `Rain ${r.toFixed(2)} in/hr > 1.00 in/hr No-Travel limit.`];
  if (r > 0.50) return ['Severe', `Rain ${r.toFixed(2)} in/hr is severe (0.50–1.00 in/hr).`];
  if (r > 0.25) return ['High', `Rain ${r.toFixed(2)} in/hr is high (0.25–0.50 in/hr).`];
  if (r >= 0.10) return ['Moderate', `Rain ${r.toFixed(2)} in/hr is moderate (0.10–0.25 in/hr).`];
  return ['Low', `Rain ${r.toFixed(2)} in/hr is low (< 0.10 in/hr).`];
}

export function classifySnow(snowIn) {
  if (snowIn === null || snowIn === undefined) return ['Low', 'No snow data'];
  const s = Number(snowIn);
  if (s > 3.0) return ['No Travel', `Snow ${s.toFixed(2)} in/hr > 3.0 in/hr No-Travel limit.`];
  if (s > 2.0) return ['Severe', `Snow ${s.toFixed(2)} in/hr is severe (2.0–3.0 in/hr).`];
  if (s > 1.0) return ['High', `Snow ${s.toFixed(2)} in/hr is high (1.0–2.0 in/hr).`];
  if (s >= 0.5) return ['Moderate', `Snow ${s.toFixed(2)} in/hr is moderate (0.5–1.0 in/hr).`];
  return ['Low', `Snow ${s.toFixed(2)} in/hr is low (< 0.5 in/hr).`];
}

export function computeDynamicCheckpointRisk(weather, loadWeightLbs) {
  const [wRisk, wExp] = classifyWind(weather.wind_speed_mph);
  const [rRisk, rExp] = classifyRain(weather.rain_in_per_hr);
  const [sRisk, sExp] = classifySnow(weather.snow_in_per_hr);

  // Maximum weather component severity
  const components = [
    { name: 'Wind', risk: wRisk, rank: SEVERITY_RANK[wRisk], exp: wExp },
    { name: 'Rain', risk: rRisk, rank: SEVERITY_RANK[rRisk], exp: rExp },
    { name: 'Snow', risk: sRisk, rank: SEVERITY_RANK[sRisk], exp: sExp },
  ].sort((a, b) => b.rank - a.rank);

  const rawWeatherRisk = components[0].risk;
  let finalRisk = rawWeatherRisk;
  let loadRuleApplied = null;

  const wind = Number(weather.wind_speed_mph || 0);
  const weight = Number(loadWeightLbs || 0);

  // Rule 1: Wind >= 55 mph -> No Travel for any load
  if (wind >= 55) {
    finalRisk = 'No Travel';
    loadRuleApplied = 'Rule 1: Wind >= 55 mph triggers mandatory No Travel.';
  }
  // Rule 2: Wind 45–54 mph AND load > 30,000 lbs -> No Travel
  else if (wind >= 45 && wind < 55 && weight > 30000) {
    finalRisk = 'No Travel';
    loadRuleApplied = `Rule 2: Severe wind (${wind} mph) + heavy load (${weight.toLocaleString()} lbs > 30,000 lbs) triggers No Travel.`;
  }
  // Rule 3: Wind 35–44 mph AND load > 40,000 lbs -> Severe
  else if (wind >= 35 && wind < 45 && weight > 40000) {
    if (SEVERITY_RANK[finalRisk] < SEVERITY_RANK['Severe']) {
      finalRisk = 'Severe';
      loadRuleApplied = `Rule 3: High wind (${wind} mph) + heavy load (${weight.toLocaleString()} lbs > 40,000 lbs) escalates to Severe.`;
    }
  }

  const isNoTravel = finalRisk === 'No Travel';
  const explanation = loadRuleApplied ? `${components[0].exp} ${loadRuleApplied}` : components[0].exp;

  return {
    raw_weather_risk: rawWeatherRisk,
    final_risk: finalRisk,
    is_no_travel: isNoTravel,
    color: RISK_COLORS[finalRisk],
    explanation: explanation
  };
}

export function getDynamicCheckpointsForHour(checkpoints, forecastMatrix, hourOffset, loadWeightLbs) {
  if (!checkpoints) return [];
  if (hourOffset === 0 || !forecastMatrix?.matrix) {
    return checkpoints; // Return baseline arrival-time checkpoints
  }

  return checkpoints.map((cp) => {
    const hourlyList = forecastMatrix.matrix[cp.checkpoint_id] || [];
    const hourWeather = hourlyList[hourOffset];

    if (!hourWeather) {
      return cp;
    }

    const dynamicRisk = computeDynamicCheckpointRisk(hourWeather, loadWeightLbs);

    return {
      ...cp,
      weather: {
        ...cp.weather,
        wind_speed_mph: hourWeather.wind_speed_mph,
        rain_in_per_hr: hourWeather.rain_in_per_hr,
        snow_in_per_hr: hourWeather.snow_in_per_hr,
        temperature_f: hourWeather.temperature_f,
        condition: hourWeather.condition,
        forecast_time: hourWeather.timestamp,
      },
      risk: {
        ...cp.risk,
        ...dynamicRisk,
      },
      risk_level: dynamicRisk.final_risk,
      is_no_travel: dynamicRisk.is_no_travel,
      risk_color: dynamicRisk.color,
    };
  });
}
