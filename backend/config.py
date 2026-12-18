import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
BITSTREAM_DIR = os.path.join(DATA_DIR, "bitstreams")
REPORTS_DIR = os.path.join(DATA_DIR, "reports")
DB_PATH = os.path.join(DATA_DIR, "qeip.db")


class Config:
    SECRET_KEY = os.environ.get("QUBITRA_SECRET_KEY") or "qubitra-dev-secret-key-change-in-production"
    SESSION_TTL_HOURS = int(os.environ.get("QUBITRA_SESSION_TTL_HOURS", "24"))
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{DB_PATH}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    MAX_QUBITS = 16
    MIN_QUBITS = 1
    MAX_SHOTS = 10000
    MIN_SHOTS = 1
    MAX_TOTAL_BITS = 100000
    LARGE_BITSTREAM_THRESHOLD = 16384
    DEFAULT_SIGNIFICANCE_LEVEL = 0.05
    BITSTREAM_DIR = BITSTREAM_DIR
    REPORTS_DIR = REPORTS_DIR
    DATA_DIR = DATA_DIR
    IBM_QUANTUM_TOKEN = os.environ.get("IBM_QUANTUM_TOKEN", "")


def ensure_directories():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(BITSTREAM_DIR, exist_ok=True)
    os.makedirs(REPORTS_DIR, exist_ok=True)
