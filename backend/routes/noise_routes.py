from flask import Blueprint, g, jsonify, request

from auth_utils import require_auth
from database.db import get_db
from quantum.backend_runner import execute_qrng_experiment
from quantum.noise_model import validate_noise_config
from .helpers import persist_experiment_record

noise_bp = Blueprint("noise", __name__, url_prefix="/api/noise")


@noise_bp.route("/compare", methods=["POST"])
@require_auth(allow_guest=True)
def compare_ideal_and_noisy():
    data = request.get_json(silent=True) or {}
    try:
        qubit_count = int(data.get("qubit_count", 4))
        shot_count = int(data.get("shot_count", 256))
        noise_cfg = validate_noise_config({
            "p_1_given_0": data.get("p_1_given_0", 0.05),
            "p_0_given_1": data.get("p_0_given_1", 0.02),
        })
        save_experiments = bool(data.get("save_experiments", True))
        profile_name = str(data.get("profile_name", "")).strip() or "Noise Lab Comparison"

        ideal_exec = execute_qrng_experiment(
            qubit_count=qubit_count,
            shot_count=shot_count,
            backend_type="ideal_simulator",
        )
        noisy_exec = execute_qrng_experiment(
            qubit_count=qubit_count,
            shot_count=shot_count,
            backend_type="noisy_simulator",
            noise_config=noise_cfg,
        )

        if save_experiments:
            with get_db() as db:
                ideal_saved = persist_experiment_record(
                    db=db,
                    experiment_name=f"{profile_name} (Ideal)",
                    description="Ideal baseline executed in Noise Laboratory.",
                    exec_result=ideal_exec,
                    auth_ctx=g.auth,
                )
                noisy_saved = persist_experiment_record(
                    db=db,
                    experiment_name=f"{profile_name} (Noisy P1|0={noise_cfg['p_1_given_0']}, P0|1={noise_cfg['p_0_given_1']})",
                    description="Noisy readout simulation executed in Noise Laboratory.",
                    exec_result=noisy_exec,
                    auth_ctx=g.auth,
                )
        else:
            from analysis.stats_validator import run_full_statistical_validation

            ideal_saved = {
                "experiment_name": f"{profile_name} (Ideal)",
                "backend_type": "ideal_simulator",
                "qubit_count": qubit_count,
                "shot_count": shot_count,
                "measurement": {
                    "total_bits": ideal_exec["total_bits"],
                    "zero_count": ideal_exec["zero_count"],
                    "one_count": ideal_exec["one_count"],
                    "zero_percentage": ideal_exec["zero_percentage"],
                    "one_percentage": ideal_exec["one_percentage"],
                },
                "statistics": run_full_statistical_validation(ideal_exec["raw_bitstream"]),
            }
            noisy_saved = {
                "experiment_name": f"{profile_name} (Noisy)",
                "backend_type": "noisy_simulator",
                "qubit_count": qubit_count,
                "shot_count": shot_count,
                "noise_configuration": noise_cfg,
                "measurement": {
                    "total_bits": noisy_exec["total_bits"],
                    "zero_count": noisy_exec["zero_count"],
                    "one_count": noisy_exec["one_count"],
                    "zero_percentage": noisy_exec["zero_percentage"],
                    "one_percentage": noisy_exec["one_percentage"],
                },
                "statistics": run_full_statistical_validation(noisy_exec["raw_bitstream"]),
            }

        ideal_p1 = ideal_saved["measurement"]["one_percentage"]
        noisy_p1 = noisy_saved["measurement"]["one_percentage"]
        bias_shift = round(noisy_p1 - ideal_p1, 4)

        return jsonify({
            "status": "ok",
            "noise_configuration": noise_cfg,
            "ideal": ideal_saved,
            "noisy": noisy_saved,
            "comparison": {
                "one_percentage_shift": bias_shift,
                "entropy_delta": round(
                    noisy_saved["statistics"]["shannon_entropy"]["entropy"]
                    - ideal_saved["statistics"]["shannon_entropy"]["entropy"],
                    6,
                ),
                "limitation_note": (
                    "Readout noise models classical measurement bit-flip errors only "
                    "(P(1|0) and P(0|1)) and does not model gate errors or decoherence."
                ),
            },
        }), 200
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"status": "error", "error": f"Noise comparison failed: {exc}"}), 500
