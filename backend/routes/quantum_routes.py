from flask import Blueprint, g, jsonify, request

from auth_utils import require_auth
from database.db import get_db
from quantum.backend_runner import (
    execute_qrng_experiment,
    generate_classical_prng_bitstream,
    get_backend_status,
)
from quantum.qrng_circuit import build_qrng_circuit, render_circuit_diagram
from .helpers import persist_experiment_record

quantum_bp = Blueprint("quantum", __name__, url_prefix="/api/quantum")


@quantum_bp.route("/backends", methods=["GET"])
@require_auth(allow_guest=True)
def list_backends():
    return jsonify({"status": "ok", "backends": get_backend_status()}), 200


@quantum_bp.route("/circuit", methods=["POST"])
@require_auth(allow_guest=True)
def preview_circuit():
    data = request.get_json(silent=True) or {}
    try:
        qubit_count = int(data.get("qubit_count", 1))
        qc = build_qrng_circuit(qubit_count)
        diagram = render_circuit_diagram(qc)
        return jsonify({
            "status": "ok",
            "qubit_count": qubit_count,
            "circuit_diagram": diagram,
            "gate_count": dict(qc.count_ops()),
        }), 200
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400


@quantum_bp.route("/execute", methods=["POST"])
@require_auth(allow_guest=True)
def run_experiment():
    data = request.get_json(silent=True) or {}
    try:
        qubit_count = int(data.get("qubit_count", 4))
        shot_count = int(data.get("shot_count", 256))
        backend_type = str(data.get("backend_type", "ideal_simulator"))
        experiment_name = str(data.get("experiment_name", "")).strip()
        if not experiment_name:
            experiment_name = f"QRNG {qubit_count}q x {shot_count}s ({backend_type})"
        description = str(data.get("description", "")).strip()
        noise_config = data.get("noise_configuration")

        exec_result = execute_qrng_experiment(
            qubit_count=qubit_count,
            shot_count=shot_count,
            backend_type=backend_type,
            noise_config=noise_config,
        )

        with get_db() as db:
            saved = persist_experiment_record(
                db=db,
                experiment_name=experiment_name,
                description=description,
                exec_result=exec_result,
                auth_ctx=g.auth,
            )

        saved["execution_note"] = exec_result["execution_note"]
        saved["shot_sample"] = exec_result["shot_sample"]
        return jsonify({"status": "ok", "experiment": saved}), 201
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400
    except RuntimeError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 503
    except Exception as exc:
        return jsonify({"status": "error", "error": f"Execution failed: {exc}"}), 500


@quantum_bp.route("/classical", methods=["POST"])
@require_auth(allow_guest=True)
def run_classical():
    data = request.get_json(silent=True) or {}
    try:
        length = int(data.get("length", 1024))
        seed = data.get("seed")
        if seed is not None and seed != "":
            seed = int(seed)
        else:
            seed = None
        result = generate_classical_prng_bitstream(length=length, seed=seed)
        return jsonify({"status": "ok", "classical": result}), 200
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400
