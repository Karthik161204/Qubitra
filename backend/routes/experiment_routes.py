import os
from datetime import datetime
from flask import Blueprint, g, jsonify, request
from sqlalchemy import desc

from auth_utils import (
    check_experiment_ownership,
    filter_experiments_for_auth,
    require_auth,
)
from database.db import get_db
from database.models import Experiment
from quantum.backend_runner import execute_qrng_experiment, generate_classical_prng_bitstream
from analysis.stats_validator import run_full_statistical_validation
from .helpers import persist_experiment_record, serialize_experiment

experiments_bp = Blueprint("experiments", __name__, url_prefix="/api/experiments")


@experiments_bp.route("/dashboard", methods=["GET"])
@require_auth(allow_guest=True)
def get_dashboard_summary():
    with get_db() as db:
        query = filter_experiments_for_auth(
            db.query(Experiment).order_by(desc(Experiment.created_at)),
            g.auth,
        )
        experiments = query.all()

        if not experiments:
            return jsonify({
                "status": "ok",
                "empty": True,
                "metrics": {
                    "total_experiments": 0,
                    "total_executions": 0,
                    "total_bits": 0,
                    "average_entropy": None,
                    "tests_passed_count": 0,
                    "experiments_attention_count": 0,
                },
                "latest_experiment": None,
                "recent_activity": [],
                "charts": {
                    "quantum_vs_classical": [],
                    "ideal_vs_noisy": [],
                    "entropy_series": [],
                    "activity_series": [],
                    "test_summary": [],
                },
            }), 200

        total_experiments = len(experiments)
        total_executions = sum(e.shot_count for e in experiments)
        total_bits = sum(e.measurement.total_bits for e in experiments if e.measurement)

        entropies = [
            e.statistics.entropy
            for e in experiments
            if e.statistics and e.statistics.entropy is not None
        ]
        avg_entropy = round(sum(entropies) / len(entropies), 6) if entropies else None

        tests_passed = 0
        attention_count = 0
        chi_pass = chi_fail = chi_inc = 0
        runs_pass = runs_fail = runs_inc = 0

        for e in experiments:
            st = e.statistics
            if not st:
                continue
            if st.chi_square_status == "PASS":
                tests_passed += 1
                chi_pass += 1
            elif st.chi_square_status == "FAIL":
                chi_fail += 1
            else:
                chi_inc += 1

            if st.runs_status == "PASS":
                tests_passed += 1
                runs_pass += 1
            elif st.runs_status == "FAIL":
                runs_fail += 1
            else:
                runs_inc += 1

            if st.chi_square_status == "FAIL" or st.runs_status == "FAIL" or (st.entropy is not None and st.entropy < 0.95):
                attention_count += 1

        latest = serialize_experiment(experiments[0], include_bitstream_preview=False)
        recent_activity = [
            serialize_experiment(e, include_bitstream_preview=False)
            for e in experiments[:8]
        ]

        # Quantum vs Classical comparison using latest experiment's bit length
        latest_bits = experiments[0].measurement.total_bits if experiments[0].measurement else 256
        latest_zero_pct = latest["measurement"]["zero_percentage"]
        latest_one_pct = latest["measurement"]["one_percentage"]
        classical_ref = generate_classical_prng_bitstream(min(latest_bits, 4096))
        classical_stats = run_full_statistical_validation(classical_ref["bitstream"])

        quantum_vs_classical = [
            {
                "name": "0-Bit %",
                "Quantum": latest_zero_pct,
                "Classical": classical_ref["zero_percentage"],
            },
            {
                "name": "1-Bit %",
                "Quantum": latest_one_pct,
                "Classical": classical_ref["one_percentage"],
            },
            {
                "name": "Entropy (x100)",
                "Quantum": round((latest["statistics"]["shannon_entropy"]["entropy"] if latest["statistics"] else 0) * 100, 2),
                "Classical": round(classical_stats["shannon_entropy"]["entropy"] * 100, 2),
            },
        ]

        # Ideal vs Noisy averages from actual saved experiments
        ideal_exps = [e for e in experiments if e.backend_type == "ideal_simulator" and e.measurement]
        noisy_exps = [e for e in experiments if e.backend_type == "noisy_simulator" and e.measurement]
        ideal_vs_noisy = []
        if ideal_exps or noisy_exps:
            ideal_avg_zero = (
                sum((e.measurement.zero_count / e.measurement.total_bits) * 100 for e in ideal_exps) / len(ideal_exps)
                if ideal_exps else 0
            )
            ideal_avg_one = 100 - ideal_avg_zero if ideal_exps else 0
            noisy_avg_zero = (
                sum((e.measurement.zero_count / e.measurement.total_bits) * 100 for e in noisy_exps) / len(noisy_exps)
                if noisy_exps else 0
            )
            noisy_avg_one = 100 - noisy_avg_zero if noisy_exps else 0
            ideal_vs_noisy = [
                {"metric": "0-Bit %", "Ideal": round(ideal_avg_zero, 2), "Noisy": round(noisy_avg_zero, 2)},
                {"metric": "1-Bit %", "Ideal": round(ideal_avg_one, 2), "Noisy": round(noisy_avg_one, 2)},
            ]

        entropy_series = [
            {
                "id": e.id,
                "name": e.experiment_name[:18],
                "entropy": e.statistics.entropy if e.statistics else 0,
                "backend": e.backend_type,
            }
            for e in reversed(experiments[:12])
        ]

        activity_by_day = {}
        for e in experiments:
            day = e.created_at.strftime("%Y-%m-%d") if e.created_at else "Unknown"
            if day not in activity_by_day:
                activity_by_day[day] = {"date": day, "experiments": 0, "bits": 0}
            activity_by_day[day]["experiments"] += 1
            activity_by_day[day]["bits"] += e.measurement.total_bits if e.measurement else 0

        activity_series = sorted(activity_by_day.values(), key=lambda x: x["date"])[-14:]

        test_summary = [
            {"test": "Chi-Square", "PASS": chi_pass, "FAIL": chi_fail, "INCONCLUSIVE": chi_inc},
            {"test": "Runs Test", "PASS": runs_pass, "FAIL": runs_fail, "INCONCLUSIVE": runs_inc},
        ]

        return jsonify({
            "status": "ok",
            "empty": False,
            "metrics": {
                "total_experiments": total_experiments,
                "total_executions": total_executions,
                "total_bits": total_bits,
                "average_entropy": avg_entropy,
                "tests_passed_count": tests_passed,
                "experiments_attention_count": attention_count,
            },
            "latest_experiment": latest,
            "recent_activity": recent_activity,
            "charts": {
                "quantum_vs_classical": quantum_vs_classical,
                "ideal_vs_noisy": ideal_vs_noisy,
                "entropy_series": entropy_series,
                "activity_series": activity_series,
                "test_summary": test_summary,
            },
        }), 200


@experiments_bp.route("", methods=["GET"])
@require_auth(allow_guest=True)
def list_experiments():
    search = request.args.get("search", "").strip().lower()
    backend_type = request.args.get("backend_type", "").strip()
    date_from = request.args.get("date_from", "").strip()
    date_to = request.args.get("date_to", "").strip()
    limit = min(int(request.args.get("limit", 100)), 500)
    offset = max(int(request.args.get("offset", 0)), 0)

    with get_db() as db:
        query = filter_experiments_for_auth(
            db.query(Experiment).order_by(desc(Experiment.created_at)),
            g.auth,
        )

        if backend_type:
            query = query.filter(Experiment.backend_type == backend_type)
        if date_from:
            try:
                dt_from = datetime.fromisoformat(date_from)
                query = query.filter(Experiment.created_at >= dt_from)
            except ValueError:
                pass
        if date_to:
            try:
                dt_to = datetime.fromisoformat(date_to)
                query = query.filter(Experiment.created_at <= dt_to)
            except ValueError:
                pass

        all_rows = query.all()
        if search:
            all_rows = [
                e
                for e in all_rows
                if search in e.id.lower() or search in e.experiment_name.lower()
            ]

        total = len(all_rows)
        sliced = all_rows[offset : offset + limit]
        items = [serialize_experiment(e, include_bitstream_preview=False) for e in sliced]

        return jsonify({
            "status": "ok",
            "total": total,
            "limit": limit,
            "offset": offset,
            "experiments": items,
        }), 200


@experiments_bp.route("/<exp_id>", methods=["GET"])
@require_auth(allow_guest=True)
def get_experiment(exp_id: str):
    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to access this experiment."}), 403
        return jsonify({
            "status": "ok",
            "experiment": serialize_experiment(exp, include_bitstream_preview=True),
        }), 200


@experiments_bp.route("/<exp_id>/bitstream", methods=["GET"])
@require_auth(allow_guest=True)
def get_experiment_bitstream(exp_id: str):
    offset = max(int(request.args.get("offset", 0)), 0)
    limit = min(max(int(request.args.get("limit", 256)), 16), 2048)
    stream_type = request.args.get("stream_type", "raw")

    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp or not exp.measurement:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to access this experiment."}), 403

        if stream_type == "corrected":
            if not exp.extraction:
                return jsonify({
                    "status": "error",
                    "error": "No corrected bitstream exists for this experiment.",
                }), 404
            full_stream = exp.extraction.get_corrected_bitstream()
        else:
            full_stream = exp.measurement.get_bitstream()

        total_bits = len(full_stream)
        block = full_stream[offset : offset + limit]

        # Identify consecutive identical-bit runs >= 4 within the current block
        runs_in_block = []
        i = 0
        while i < len(block):
            j = i + 1
            while j < len(block) and block[j] == block[i]:
                j += 1
            run_len = j - i
            if run_len >= 4:
                runs_in_block.append({
                    "start": offset + i,
                    "end": offset + j - 1,
                    "length": run_len,
                    "bit": block[i],
                })
            i = j

        return jsonify({
            "status": "ok",
            "experiment_id": exp.id,
            "stream_type": stream_type,
            "total_bits": total_bits,
            "zero_count": full_stream.count("0"),
            "one_count": full_stream.count("1"),
            "offset": offset,
            "limit": limit,
            "block": block,
            "long_runs_in_block": runs_in_block,
        }), 200


@experiments_bp.route("/compare", methods=["POST"])
@require_auth(allow_guest=True)
def compare_experiments():
    data = request.get_json(silent=True) or {}
    ids = data.get("experiment_ids", [])
    if not isinstance(ids, list) or len(ids) < 2:
        return jsonify({"status": "error", "error": "Provide at least 2 experiment_ids to compare."}), 400

    with get_db() as db:
        exps = filter_experiments_for_auth(
            db.query(Experiment).filter(Experiment.id.in_(ids)),
            g.auth,
        ).all()
        if len(exps) < 2:
            return jsonify({"status": "error", "error": "Could not find at least 2 accessible matching experiments."}), 404
        items = [serialize_experiment(e, include_bitstream_preview=False) for e in exps]
        return jsonify({"status": "ok", "experiments": items}), 200


@experiments_bp.route("/<exp_id>/rerun", methods=["POST"])
@require_auth(allow_guest=True)
def rerun_experiment(exp_id: str):
    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to rerun this experiment."}), 403
        if exp.backend_type not in ("ideal_simulator", "noisy_simulator"):
            return jsonify({
                "status": "error",
                "error": "Only simulator experiments can be automatically rerun for configuration reproducibility.",
            }), 400

        exec_result = execute_qrng_experiment(
            qubit_count=exp.qubit_count,
            shot_count=exp.shot_count,
            backend_type=exp.backend_type,
            noise_config=exp.noise_configuration,
        )
        new_saved = persist_experiment_record(
            db=db,
            experiment_name=f"{exp.experiment_name} (Rerun)",
            description=f"Configuration rerun of {exp.id}. {exp.description}".strip(),
            exec_result=exec_result,
            auth_ctx=g.auth,
        )
        return jsonify({"status": "ok", "experiment": new_saved}), 201


@experiments_bp.route("/<exp_id>", methods=["DELETE"])
@require_auth(allow_guest=True)
def delete_experiment(exp_id: str):
    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to delete this experiment."}), 403

        # Clean up external bitstream files if present
        if exp.measurement and exp.measurement.bitstream_file and os.path.exists(exp.measurement.bitstream_file):
            os.remove(exp.measurement.bitstream_file)
        if exp.extraction and exp.extraction.corrected_bitstream_file and os.path.exists(exp.extraction.corrected_bitstream_file):
            os.remove(exp.extraction.corrected_bitstream_file)

        db.delete(exp)
        return jsonify({"status": "ok", "deleted_id": exp_id}), 200
