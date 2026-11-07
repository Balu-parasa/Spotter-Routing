# 5–10 Minute Loom Walkthrough Script
## Spotter Full Stack Developer Assessment: Weather-Aware Truck Routing

Use this structured script to record your demonstration video. It is designed to cover 100% of the grading criteria across the four evaluation areas:
- **40%**: Routes, Weather, Risk & Recommendation Logic
- **40%**: UI, Map, Heatmap Smoothness and Performance
- **15%**: Code Quality & Architecture
- **5%**: Documentation & Presentation

---

## 1. Introduction & Overview (1:00 min)
- **What to show on screen**: The **Fleet Overview Page** (`http://localhost:5173/`).
- **What to say**:
  > *"Hello, my name is [Your Name], and this is my presentation of the Weather-Aware Truck Routing platform for Spotter. The core goal of this application is to solve a critical freight safety challenge: helping commercial truck drivers and dispatchers choose the safest highway route by combining real-time weather forecasting, vehicle load weight dynamics, travel time, and risk modeling across multiple alternative corridors."*
- **Key points to highlight**:
  - Full-stack architecture: React 19 + Vite + Tailwind CSS frontend with a Python Django REST Framework backend.
  - Zero mock or fake data: real OpenRouteService routing, real Open-Meteo hourly weather, and real OpenStreetMap tiles.

---

## 2. Trip Planning & Geocoding Autocomplete (1:30 min)
- **What to show on screen**: Navigate to **Plan a Trip** (`/plan`).
- **What to do**:
  1. Type `"Denver"` into the Origin input. Show the real autocomplete dropdown returning localities with precise coordinates.
  2. Type `"Cheyenne"` into the Destination input.
  3. Show the **Departure Date & Time** input (explain that weather forecasts will match the truck's arrival time, not current weather).
  4. Show the **Load Weight Input** and click the preset **`45,000 lbs (Heavy / Rule 3)`**.
  5. Explain the **Assessment Load Rules**:
     - Wind $\ge 55\text{ mph} \rightarrow$ No Travel for any load.
     - Wind $45\text{--}54\text{ mph}$ on loads $> 30,000\text{ lbs} \rightarrow$ No Travel.
     - Wind $35\text{--}44\text{ mph}$ on loads $> 40,000\text{ lbs} \rightarrow$ Severe risk.
  6. Click **`Every 25 mi`** checkpoint interval.
  7. Click **"Generate & Analyze Routes"** and point out the loading spinner.

---

## 3. Interactive Map & Alternative Routes (2:00 min)
- **What to show on screen**: The **Route Analysis Page** (`/route-analysis`).
- **What to do**:
  1. Show that the backend generated **all three alternative corridors** rendered simultaneously in distinct colors (Blue, Teal, Purple).
  2. Click on Route 2 and Route 3 cards or polylines, showing that the map highlights the selected path smoothly and auto-fits bounds.
  3. Zoom in on the checkpoints along the route:
     - Point out the color-coded risk badges: Green (Low), Yellow (Moderate), Orange (High), Red (Severe), Dark Red (No Travel).
  4. Click on a checkpoint to open the **Popup Card**:
     - Show milestone distance (e.g. *Mile 50.0*).
     - Show the kinematic **ETA** calculated from departure.
     - Show real wind speed ($\text{mph}$), rain rate ($\text{in/hr}$), and snow rate ($\text{in/hr}$).
     - Show **Dual Classification**: Raw Weather Risk vs Load-Adjusted Risk.
     - Point out the **Plain-Language Risk Explanation**.

---

## 4. Real Weather Heatmap & 0–48 Hour Forecast Slider (2:00 min)
- **What to do**:
  1. In the top-right **Layer Controls** toolbar on the map:
     - Toggle between **Overall Risk**, **Wind Speed**, **Rain**, and **Snow**.
     - Explain that the heat circles are calculated from actual physical weather data with calibrated opacities ($0.12$ Low to $0.65$ No Travel), not random canvas colors.
  2. Focus on the **0–48 Hour Corridor Forecast Timeline Slider** right above the map:
     - Drag the slider from $+0\text{h}$ to $+12\text{h}$ and $+24\text{h}$.
     - Point out how the map polylines, heatmap circles, and marker colors dynamically adapt in real-time as the forecast changes.
     - Click **"Auto Play"** to show the automated radar-like playback.

---

## 5. Route Recommendation Engine & Lexicographical Priority (1:30 min)
- **What to show on screen**: The **Recommendation Banner** and the **Lexicographical Comparison Table**.
- **What to explain**:
  > *"Rather than relying on arbitrary weighted formulas, our backend recommendation engine strictly evaluates routes in the exact lexicographical priority required by Spotter:*
  > *1. Fewest Severe miles*
  > *2. Fewest High miles*
  > *3. Lowest average numerical risk*
  > *4. Shortest travel time*
  > *Any route containing a No-Travel segment is strictly disqualified as unsafe. If all routes contain No-Travel hazards, the user is warned that no safe route is available."*
- Point out the **Delta Comparison Table** showing severe miles difference, high miles difference, and travel time deltas vs the winning route.

---

## 6. Weather Analysis, Database History & Code Architecture (1:30 min)
- **What to show on screen**:
  1. Navigate to **Weather Analysis** (`/weather-analysis`): Show the complete tabular timeline with hourly weather variables.
  2. Navigate to **Trip History** (`/history`): Show saved trips in the database and click **"Reopen Analysis"** to demonstrate one-click reload.
  3. Briefly show the codebase in VS Code / Antigravity:
     - Clean modular backend services (`routing_service.py`, `checkpoint_service.py`, `weather_service.py`, `risk_service.py`, `recommendation_service.py`).
     - Point out that **60 automated tests** pass with 0 failures (`python manage.py test routing`).
- **Closing**:
  > *"Thank you for your time and for reviewing my Full Stack Developer assessment for Spotter!"*

