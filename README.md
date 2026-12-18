# Quantum Entropy Intelligence Platform

An interactive full-stack research platform for **True Quantum Random Number Generation (QRNG)**, **Statistical Randomness Validation**, **Quantum Readout Noise Simulation**, and **Post-Processing Extraction**, built with Python (Flask, Qiskit 2.x, Qiskit Aer, SciPy, SQLAlchemy, ReportLab) and React.js (Tailwind CSS, Recharts, Axios).

---

## Project Folder Structure

```text
Qubitra/
├── backend/
│   ├── app.py                     # Flask application factory & /api/health
│   ├── config.py                  # Paths, validation limits, SQLite URI
│   ├── requirements.txt           # Python dependencies
│   ├── quantum/
│   │   ├── qrng_circuit.py        # Hadamard QRNG circuit builder & ASCII diagram
│   │   ├── noise_model.py         # Qiskit Aer asymmetric ReadoutError builder
│   │   └── backend_runner.py      # StatevectorSampler, AerSimulator, classical PRNG
│   ├── analysis/
│   │   ├── entropy.py             # Binary Shannon entropy
│   │   ├── chi_square.py          # SciPy Pearson Chi-Square goodness-of-fit
│   │   ├── runs_test.py           # Wald-Wolfowitz Runs Test
│   │   └── stats_validator.py     # Unified statistical validation
│   ├── processing/
│   │   ├── post_processor.py      # Von Neumann randomness extractor
│   │   ├── integer_generator.py   # Unbiased bounded integer rejection sampling
│   │   └── token_generator.py     # Hexadecimal converter
│   ├── database/
│   │   ├── db.py                  # SQLAlchemy engine & session management
│   │   └── models.py              # Experiment, Measurement, Statistics, Extraction, Report
│   ├── reports/
│   │   └── report_generator.py    # ReportLab PDF, CSV, JSON exports & diagnostics
│   ├── routes/
│   │   ├── helpers.py             # Persistence & serialization helpers
│   │   ├── quantum_routes.py      # /api/quantum/*
│   │   ├── analysis_routes.py     # /api/analysis/*
│   │   ├── noise_routes.py        # /api/noise/*
│   │   ├── processing_routes.py   # /api/processing/*
│   │   ├── experiment_routes.py   # /api/experiments/*
│   │   └── report_routes.py       # /api/reports/*
│   └── tests/
│       └── test_platform.py       # Unit & Flask API integration tests
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js             # Vite + Tailwind v4 + /api proxy
    └── src/
        ├── App.jsx                # React Router routes
        ├── index.css              # Tailwind CSS import & typography
        ├── layouts/MainLayout.jsx
        ├── components/            # Sidebar, Topbar, MetricCard, ChartCard, DataTable, etc.
        ├── charts/                # Recharts components
        ├── services/              # Axios API service layer
        └── pages/                 # All 8 core modules + Settings
```

---

## Installation Instructions

### Prerequisites
- **Python 3.10+** (verified on Python 3.13.4)
- **Node.js 18+** & **npm** (verified on Node v24.12.0, npm 11.6.2)

### 1. Backend Setup
```bash
cd backend
python -m venv .venv

# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Frontend Setup
```bash
cd frontend
npm install
```

---

## Running the Application

### Start Backend (Port 5000)
```bash
cd backend
.venv\Scripts\python.exe app.py
```

### Start Frontend (Port 5173)
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies all `/api/*` requests to `http://127.0.0.1:5000`.

---

## Database Setup

SQLite is initialized automatically on backend startup via `init_db()` in `backend/database/db.py`.
- Database file: `backend/data/qeip.db`
- Large bitstreams (>16,384 bits) are stored in `backend/data/bitstreams/` with file paths tracked in SQLite.
- Generated PDF reports are stored in `backend/data/reports/`.

---

## Testing Instructions

Run the backend unit and API integration tests:
```bash
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
```

Verify the frontend production build:
```bash
cd frontend
npm run build
```

---

## API Endpoint Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service status, package versions, and execution limits |
| `GET` | `/api/quantum/backends` | Availability of Ideal, Noisy Aer, and IBM Quantum backends |
| `POST` | `/api/quantum/circuit` | Preview ASCII circuit diagram for `qubit_count` |
| `POST` | `/api/quantum/execute` | Execute QRNG circuit, validate statistics, and save to SQLite |
| `POST` | `/api/quantum/classical` | Generate classical NumPy PCG64 bitstream |
| `POST` | `/api/analysis/validate` | Run Shannon entropy, Chi-Square, and Runs test |
| `POST` | `/api/analysis/compare-classical` | Compare quantum stream against matching classical PRNG |
| `POST` | `/api/noise/compare` | Run ideal vs noisy Aer readout simulation comparison |
| `POST` | `/api/processing/extract` | Apply Von Neumann extraction & re-run statistical tests |
| `POST` | `/api/processing/integers` | Generate bounded integers via unbiased rejection sampling |
| `POST` | `/api/processing/hex` | Convert bitstream slice to hexadecimal string |
| `GET` | `/api/experiments/dashboard` | Real aggregated metrics and chart data from SQLite |
| `GET` | `/api/experiments` | List/search/filter saved experiments |
| `GET` | `/api/experiments/<id>` | Retrieve full experiment details |
| `GET` | `/api/experiments/<id>/bitstream` | Paginated bitstream block & consecutive run highlights |
| `POST` | `/api/experiments/compare` | Compare multiple saved experiments |
| `POST` | `/api/experiments/<id>/rerun` | Rerun a saved simulator configuration |
| `DELETE` | `/api/experiments/<id>` | Delete experiment and associated bitstream files |
| `GET` | `/api/reports/<id>/diagnostics` | Rule-based randomness diagnostics |
| `GET` | `/api/reports/<id>/pdf` | Download ReportLab PDF report |
| `GET` | `/api/reports/<id>/csv?type=summary\|stats\|bitstream` | Export CSV |
| `GET` | `/api/reports/<id>/json` | Export structured JSON |

---

## Scientific Limitations

1. **Quantum Simulators vs Physical Hardware:** Local Qiskit simulators (`StatevectorSampler` and `AerSimulator`) sample quantum measurement probabilities using classical algorithms and are not physical quantum entropy sources.
2. **Statistical Tests:** Passing Shannon Entropy, Pearson Chi-Square, and Wald-Wolfowitz Runs tests indicates no detected evidence against the tested null hypotheses; it does not prove true randomness or cryptographic security.
3. **Von Neumann Extraction:** Discards equal pairs (`00`, `11`), which reduces output length and assumes independence across bits; it does not eliminate arbitrary noise or temporal correlations.
4. **Optional IBM Quantum Hardware:** Disabled unless `IBM_QUANTUM_TOKEN` is set in the environment and `qiskit-ibm-runtime` is installed.
