from flask import Blueprint, g, jsonify, request

from analysis.stats_validator import run_full_statistical_validation
from auth_utils import check_experiment_ownership, require_auth
from config import Config
from database.db import get_db
from database.models import Experiment
from quantum.backend_runner import generate_classical_prng_bitstream

analysis_bp = Blueprint("analysis", __name__, url_prefix="/api/analysis")


def _resolve_bitstream(data: dict) -> tuple[str, str]:
    experiment_id = data.get("experiment_id")
    use_corrected = bool(data.get("use_corrected", False))
    if experiment_id:
        with get_db() as db:
            exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
            if not exp or not exp.measurement:
                raise LookupError(f"Experiment '{experiment_id}' not found.")
            if not check_experiment_ownership(exp, g.auth):
                raise PermissionError("You do not have permission to access this experiment.")
            if use_corrected and exp.extraction:
                return exp.extraction.get_corrected_bitstream(), f"{exp.id} (corrected)"
            return exp.measurement.get_bitstream(), f"{exp.id} (raw)"

    bitstream = data.get("bitstream", "")
    return bitstream, "Custom input bitstream"


@analysis_bp.route("/validate", methods=["POST"])
@require_auth(allow_guest=True)
def validate_stream():
    data = request.get_json(silent=True) or {}
    try:
        significance_level = float(
            data.get("significance_level", Config.DEFAULT_SIGNIFICANCE_LEVEL)
        )
        bitstream, source = _resolve_bitstream(data)
        results = run_full_statistical_validation(bitstream, significance_level)
        results["source"] = source
        return jsonify({"status": "ok", "analysis": results}), 200
    except PermissionError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 403
    except LookupError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400


@analysis_bp.route("/compare-classical", methods=["POST"])
@require_auth(allow_guest=True)
def compare_with_classical():
    data = request.get_json(silent=True) or {}
    try:
        significance_level = float(
            data.get("significance_level", Config.DEFAULT_SIGNIFICANCE_LEVEL)
        )
        q_stream, source = _resolve_bitstream(data)
        q_stats = run_full_statistical_validation(q_stream, significance_level)

        classical = generate_classical_prng_bitstream(length=len(q_stream))
        c_stats = run_full_statistical_validation(
            classical["bitstream"], significance_level
        )

        return jsonify({
            "status": "ok",
            "quantum": {
                "source": source,
                "analysis": q_stats,
            },
            "classical": {
                "source": classical["source"],
                "analysis": c_stats,
            },
        }), 200
    except PermissionError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 403
    except LookupError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400
