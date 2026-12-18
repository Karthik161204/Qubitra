from flask import Flask, jsonify
from flask_cors import CORS

from config import Config, ensure_directories
from database.db import init_db
from quantum.backend_runner import get_software_versions
from routes import (
    analysis_bp,
    auth_bp,
    experiments_bp,
    noise_bp,
    processing_bp,
    quantum_bp,
    reports_bp,
)


def create_app() -> Flask:
    ensure_directories()
    init_db()

    app = Flask(__name__)
    app.config.from_object(Config)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    app.register_blueprint(auth_bp)
    app.register_blueprint(quantum_bp)
    app.register_blueprint(analysis_bp)
    app.register_blueprint(noise_bp)
    app.register_blueprint(processing_bp)
    app.register_blueprint(experiments_bp)
    app.register_blueprint(reports_bp)

    @app.route("/api/health", methods=["GET"])
    def health_check():
        return jsonify({
            "status": "ok",
            "service": "Quantum Entropy Intelligence Platform API",
            "versions": get_software_versions(),
            "limits": {
                "min_qubits": Config.MIN_QUBITS,
                "max_qubits": Config.MAX_QUBITS,
                "min_shots": Config.MIN_SHOTS,
                "max_shots": Config.MAX_SHOTS,
                "max_total_bits": Config.MAX_TOTAL_BITS,
            },
        }), 200

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(host="0.0.0.0", port=5000, debug=True)
