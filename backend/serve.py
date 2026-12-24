import os
from waitress import serve

from app import create_app

if __name__ == "__main__":
    application = create_app()
    port = int(os.environ.get("PORT", "5000"))
    print(f"Serving QUBITRA production server on http://0.0.0.0:{port}")
    serve(application, host="0.0.0.0", port=port, threads=8)
