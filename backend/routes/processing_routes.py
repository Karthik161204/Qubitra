from flask import Blueprint, g, jsonify, request

from analysis.stats_validator import run_full_statistical_validation
from auth_utils import check_experiment_ownership, require_auth
from database.db import get_db
from database.models import Experiment, ExtractionResult
from processing.integer_generator import generate_bounded_integers
from processing.post_processor import apply_von_neumann_extraction
from processing.token_generator import generate_hex_from_bitstream

processing_bp = Blueprint("processing", __name__, url_prefix="/api/processing")


def _get_source_bitstream(data: dict) -> tuple[str, str, Experiment | None]:
    experiment_id = data.get("experiment_id")
    use_corrected = bool(data.get("use_corrected", False))

    if experiment_id:
        with get_db() as db:
            exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
            if not exp or not exp.measurement:
                raise LookupError(f"Experiment '{experiment_id}' not found.")
            if not check_experiment_ownership(exp, g.auth):
                raise PermissionError("You do not have permission to access this experiment.")
            if use_corrected:
                if not exp.extraction:
                    raise ValueError(
                        f"Experiment '{experiment_id}' does not have an extracted/corrected bitstream yet."
                    )
                return (
                    exp.extraction.get_corrected_bitstream(),
                    f"{exp.id} (Von Neumann corrected)",
                    exp,
                )
            return exp.measurement.get_bitstream(), f"{exp.id} (raw)", exp

    bitstream = data.get("bitstream", "")
    return bitstream, "Custom bitstream", None


@processing_bp.route("/extract", methods=["POST"])
@require_auth(allow_guest=True)
def extract_randomness():
    data = request.get_json(silent=True) or {}
    try:
        experiment_id = data.get("experiment_id")
        if experiment_id:
            with get_db() as db:
                exp = db.query(Experiment).filter(Experiment.id == experiment_id).first()
                if not exp or not exp.measurement:
                    return jsonify({
                        "status": "error",
                        "error": f"Experiment '{experiment_id}' not found.",
                    }), 404
                if not check_experiment_ownership(exp, g.auth):
                    return jsonify({
                        "status": "error",
                        "error": "You do not have permission to modify this experiment.",
                    }), 403

                raw_stream = exp.measurement.get_bitstream()
                extraction = apply_von_neumann_extraction(raw_stream)
                corrected_stream = extraction["corrected_bitstream"]

                raw_stats = run_full_statistical_validation(raw_stream)
                corrected_stats = (
                    run_full_statistical_validation(corrected_stream)
                    if corrected_stream
                    else None
                )

                ext_row = exp.extraction
                if not ext_row:
                    ext_row = ExtractionResult(
                        experiment_id=exp.id,
                        input_bit_count=extraction["input_bit_count"],
                        output_bit_count=extraction["output_bit_count"],
                        retained_pair_count=extraction["retained_pair_count"],
                        discarded_pair_count=extraction["discarded_pair_count"],
                        extraction_efficiency=extraction["extraction_efficiency"],
                        corrected_stats=corrected_stats,
                    )
                    ext_row.set_corrected_bitstream(corrected_stream)
                    db.add(ext_row)
                else:
                    ext_row.input_bit_count = extraction["input_bit_count"]
                    ext_row.output_bit_count = extraction["output_bit_count"]
                    ext_row.retained_pair_count = extraction["retained_pair_count"]
                    ext_row.discarded_pair_count = extraction["discarded_pair_count"]
                    ext_row.extraction_efficiency = extraction["extraction_efficiency"]
                    ext_row.corrected_stats = corrected_stats
                    ext_row.set_corrected_bitstream(corrected_stream)

                db.flush()

                return jsonify({
                    "status": "ok",
                    "experiment_id": exp.id,
                    "extraction": {
                        **extraction,
                        "corrected_bitstream_preview": corrected_stream[:512],
                    },
                    "raw_stats": raw_stats,
                    "corrected_stats": corrected_stats,
                }), 200
        else:
            raw_stream = str(data.get("bitstream", ""))
            extraction = apply_von_neumann_extraction(raw_stream)
            corrected_stream = extraction["corrected_bitstream"]
            raw_stats = run_full_statistical_validation(raw_stream)
            corrected_stats = (
                run_full_statistical_validation(corrected_stream)
                if corrected_stream
                else None
            )
            return jsonify({
                "status": "ok",
                "experiment_id": None,
                "extraction": {
                    **extraction,
                    "corrected_bitstream_preview": corrected_stream[:512],
                },
                "raw_stats": raw_stats,
                "corrected_stats": corrected_stats,
            }), 200
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"status": "error", "error": f"Extraction failed: {exc}"}), 500


@processing_bp.route("/integers", methods=["POST"])
@require_auth(allow_guest=True)
def generate_integers():
    data = request.get_json(silent=True) or {}
    try:
        min_val = int(data.get("min_val", 1))
        max_val = int(data.get("max_val", 100))
        count = int(data.get("count", 10))
        stream, source, _ = _get_source_bitstream(data)
        res = generate_bounded_integers(stream, min_val, max_val, count)
        res["source"] = source
        return jsonify({"status": "ok", "result": res}), 200
    except PermissionError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 403
    except LookupError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400


@processing_bp.route("/hex", methods=["POST"])
@require_auth(allow_guest=True)
def generate_hex():
    data = request.get_json(silent=True) or {}
    try:
        hex_length = int(data.get("hex_length", 32))
        stream, source, _ = _get_source_bitstream(data)
        res = generate_hex_from_bitstream(stream, hex_length, source_label=source)
        return jsonify({"status": "ok", "result": res}), 200
    except PermissionError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 403
    except LookupError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400
