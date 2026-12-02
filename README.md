# Spotter Weather-Aware Truck Routing Platform

A production-style full-stack web application that helps heavy commercial truck drivers and fleet dispatchers select the safest highway route based on real-time weather forecasts, vehicle load weight, travel distance, and cumulative hazard exposure.

---

## 1. Project Overview & Architecture

Long-haul commercial vehicles are exceptionally susceptible to hazardous weather conditions:
- High crosswinds cause catastrophic trailer blow-overs, particularly when operating below or above critical weight thresholds.
- Torrential rain diminishes braking friction and induces hydroplaning.
- Heavy snow and freezing precipitation cause traction loss, road closures, and jackknifing.

This platform generates up to **three alternative heavy-vehicle corridors**, samples real hourly weather from **Open-Meteo** at equidistant intervals (10, 25, or 50 miles) based on the truck's kinematic arrival time, calculates localized hazard risk incorporating vehicle load weight, and executes a **strict lexicographic recommendation algorithm** to select the safest route.

### Architecture Diagram
```
                     +-----------------------------------------------------------+
                     |                 REACT + VITE FRONTEND                     |
                     |  - Location Autocomplete (Pelias / Nominatim Fallback)    |
                     |  - Interactive Leaflet Map (All 3 Routes & Checkpoints)   |
                     |  - Corridor Heatmap & Real-Time 0-48h Forecast Slider     |
                     |  - Route Comparison Cards & Lexicographic Best Route      |
                     |  - Saved Trip History & One-Click Analysis Reopening      |
                     +-----------------------------+-----------------------------+
                                                   | JSON REST API
                                                   v
                     +-----------------------------------------------------------+
                     |                  DJANGO REST BACKEND                      |
                     |  Endpoints:                                               |
                     |   - POST /api/routes/analyze/                             |
                     |   - GET  /api/routes/geocode/autocomplete/?text=...       |
                     |   - GET  /api/routes/history/                             |
                     |   - GET  /api/routes/<id>/                                |
                     |   - GET  /api/health/                                     |
                     +-----------------------------+-----------------------------+
                                                   |
                             +---------------------+---------------------+
                             |                                           |
                             v                                           v
               +---------------------------+               +---------------------------+
               |    MODULAR SERVICE LAYER  |               |      DATABASE LAYER       |
               |  1. Geocoding Service     |               |  - SQLite (Local Dev)     |
               |  2. Routing Service (ORS) |               |  - PostgreSQL (Render)    |
               |  3. Checkpoint Interpolator|              |  - Models:                |
               |  4. Kinematic ETA Service |               |    * Trip                 |
               |  5. Open-Meteo Weather    |               |    * Route                |
               |  6. Risk & Load Engine    |               |    * Checkpoint           |
               |  7. Lexicographic Engine  |               +---------------------------+
               +---------------------------+
```

---

## 2. Mandatory Technology Stack

### Frontend
- **React.js 19** with **Vite**
- **Tailwind CSS** (Restrained enterprise theme: `#F8FAFC` base, `#0F172A` typography, forest green `#16A34A` and royal blue `#2563EB` actions, zero AI neon)
- **React-Leaflet & Leaflet** (OpenStreetMap tile rendering, custom vector markers, segmented risk polylines)
- **React Router DOM v7** (Multi-page navigation: Overview, Plan a Trip, Route Analysis, Weather Analysis, History, Settings)
- **Axios** (Configured HTTP client with interceptors and timeout management)
- **Lucide React** (Clean logistics iconography)
- **Framer Motion & Recharts**

### Backend
- **Python 3.11**
- **Django 5.1 & Django REST Framework (DRF)**
- **Django CORS Headers**
- **Requests & Python-Dotenv**
- **SQLite** for local development, **PostgreSQL**-compatible ORM schema for production deployment.

### External APIs
- **OpenRouteService (ORS)**: Directions API (`/v2/directions/driving-hgv`) with alternative routes support.
- **Open-Meteo Forecast API**: Real hourly weather forecasts (`wind_speed_10m`, `rain`, `snowfall`, `temperature_2m`).
- **OpenStreetMap & Nominatim**: Map tiles and reliable geocoding fallback.

---

## 3. Weather Risk & Heavy Vehicle Load Rules

The risk engine classifies weather at each checkpoint and applies heavy vehicle load-weight escalations:

### Thresholds
| Condition | Low | Moderate | High | Severe | No Travel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Wind Speed** | $< 25\text{ mph}$ | $25\text{--}34\text{ mph}$ | $35\text{--}44\text{ mph}$ | $45\text{--}54\text{ mph}$ | $\ge 55\text{ mph}$ |
| **Rainfall** | $< 0.10\text{ in/hr}$ | $0.10\text{--}0.25$ | $0.25\text{--}0.50$ | $0.50\text{--}1.00$ | $> 1.00\text{ in/hr}$ |
| **Snowfall** | $< 0.5\text{ in/hr}$ | $0.5\text{--}1.0$ | $1.0\text{--}2.0$ | $2.0\text{--}3.0$ | $> 3.0\text{ in/hr}$ |

### Heavy Vehicle Load Rules
1. **Rule 1**: $\text{Wind} \ge 55\text{ mph} \rightarrow$ **No Travel** for any load weight.
2. **Rule 2**: $\text{Wind } 45\text{--}54\text{ mph} \text{ AND } \text{load} > 30,000\text{ lbs} \rightarrow$ **No Travel** (prohibits high rollover risk).
3. **Rule 3**: $\text{Wind } 35\text{--}44\text{ mph} \text{ AND } \text{load} > 40,000\text{ lbs} \rightarrow$ **Severe** (escalates risk from High due to stopping distance and momentum hazard).

### Lexicographic Recommendation Priority
1. **Fewest Severe miles**
2. **Fewest High miles**
3. **Lowest average numerical risk** (1.0 to 4.0 scale)
4. **Shortest travel time**

*Strict Rule:* Any route containing a **No-Travel segment** is marked unsafe and disqualified. If all alternative corridors cross a No-Travel hazard, dispatch is explicitly warned that **No Safe Route is Available**.

---

## 4. Local Installation & Setup

### Prerequisites
- Python 3.11+
- Node.js v20+ and npm

### 1. Clone & Setup Backend
```powershell
# Navigate to backend directory
cd d:\Spotter\backend

# Activate the virtual environment
.\venv\Scripts\Activate.ps1

# Install dependencies (if not already installed)
pip install -r requirements.txt

# Run migrations
python manage.py migrate

# Start the Django development server
python manage.py runserver 127.0.0.1:8000
```
*Backend is accessible at `http://127.0.0.1:8000/api/health/`*

### 2. Setup Frontend
```powershell
# In a new terminal, navigate to frontend directory
cd d:\Spotter\frontend

# Install dependencies (if not already installed)
npm install

# Start Vite dev server
npm run dev
```
*Frontend will open at `http://localhost:5173/`*

---

## 5. API Key Configuration

1. Create or edit `backend/.env`:
   ```env
   DJANGO_SECRET_KEY=your_secret_key_here
   DEBUG=True
   ALLOWED_HOSTS=localhost,127.0.0.1
   CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   OPENROUTESERVICE_API_KEY=your_openrouteservice_api_key_here
   ```
2. You can register for a free API key at [openrouteservice.org/dev/#/signup](https://openrouteservice.org/dev/#/signup).
3. *Note on Open-Meteo:* Completely free and open under 10,000 calls/day without requiring an API key.

---

## 6. Automated Testing

Run the full Django test suite (60 automated unit, integration, and boundary tests):
```powershell
cd d:\Spotter\backend
.\venv\Scripts\python.exe manage.py test routing
```
Output:
```
Ran 60 tests in 0.069s
OK
```

Verify frontend production build:
```powershell
cd d:\Spotter\frontend
npm run build
```
Output:
```
✓ built in 2.67s (0 errors, 0 warnings)
```

---
## 7. Deployment Configuration

### Frontend (Vercel)
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variables:
  - `VITE_API_BASE_URL`: URL of your deployed Render backend (e.g. `https://spotter-backend.onrender.com/api`)

### Backend (Render)
- Environment: Python 3.11
- Build Command: `pip install -r backend/requirements.txt && python backend/manage.py migrate && python backend/manage.py collectstatic --noinput`
- Start Command: `cd backend && gunicorn config.wsgi:application`
- Environment Variables:
  - `DJANGO_SECRET_KEY`: Production secret key
  - `DEBUG`: False
  - `ALLOWED_HOSTS`: `.onrender.com`
  - `CORS_ALLOWED_ORIGINS`: Your Vercel frontend URL
  - `OPENROUTESERVICE_API_KEY`: Your ORS API key


