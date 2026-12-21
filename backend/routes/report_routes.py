from flask import Blueprint, Response, g, jsonify, request, send_file

from auth_utils import check_experiment_ownership, require_auth
from database.db import get_db
from database.models import Experiment, Report
from reports.report_generator import (
    build_diagnostics,
    export_experiment_csv,
    export_experiment_json,
    generate_pdf_report,
)

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.route("/<exp_id>/diagnostics", methods=["GET"])
@require_auth(allow_guest=True)
def get_diagnostics(exp_id: str):
    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to access this experiment."}), 403
        observations = build_diagnostics(exp)
        return jsonify({
            "status": "ok",
            "experiment_id": exp.id,
            "diagnostics": observations,
        }), 200


@reports_bp.route("/<exp_id>/pdf", methods=["GET"])
@require_auth(allow_guest=True)
def download_pdf(exp_id: str):
    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to access this report."}), 403
        pdf_path = generate_pdf_report(exp)
        report_row = Report(
            experiment_id=exp.id,
            report_type="PDF",
            file_location=pdf_path,
        )
        db.add(report_row)
        db.flush()

    return send_file(
        pdf_path,
        as_attachment=True,
        download_name=f"{exp_id}_report.pdf",
        mimetype="application/pdf",
    )


@reports_bp.route("/<exp_id>/csv", methods=["GET"])
@require_auth(allow_guest=True)
def download_csv(exp_id: str):
    export_type = request.args.get("type", "summary")
    if export_type not in ("summary", "stats", "bitstream"):
        return jsonify({"status": "error", "error": "type must be summary, stats, or bitstream."}), 400

    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to access this report."}), 403
        csv_content = export_experiment_csv(exp, export_type=export_type)

    return Response(
        csv_content,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={exp_id}_{export_type}.csv"},
    )


@reports_bp.route("/<exp_id>/json", methods=["GET"])
@require_auth(allow_guest=True)
def download_json(exp_id: str):
    with get_db() as db:
        exp = db.query(Experiment).filter(Experiment.id == exp_id).first()
        if not exp:
            return jsonify({"status": "error", "error": f"Experiment '{exp_id}' not found."}), 404
        if not check_experiment_ownership(exp, g.auth):
            return jsonify({"status": "error", "error": "You do not have permission to access this report."}), 403
        json_content = export_experiment_json(exp)

    return Response(
        json_content,
        mimetype="application/json",
        headers={"Content-Disposition": f"attachment; filename={exp_id}_export.json"},
    )
