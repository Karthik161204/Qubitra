import uuid
from flask import Blueprint, g, jsonify, request

from analysis.stats_validator import run_full_statistical_validation
from auth_utils import (
    create_session_token,
    hash_password,
    require_auth,
    validate_email,
    validate_password_strength,
    verify_password,
)
from database.db import get_db
from database.models import Experiment, ExtractionResult, User, UserSession
from processing.post_processor import apply_von_neumann_extraction
from quantum.backend_runner import execute_qrng_experiment
from routes.helpers import persist_experiment_record

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    email_raw = str(data.get("email", ""))
    password = str(data.get("password", ""))
    confirm_password = str(data.get("confirm_password", ""))

    if not full_name or len(full_name) < 2:
        return jsonify({"status": "error", "error": "Full name must be at least 2 characters."}), 400

    try:
        email = validate_email(email_raw)
        validate_password_strength(password)
    except ValueError as exc:
        return jsonify({"status": "error", "error": str(exc)}), 400

    if password != confirm_password:
        return jsonify({"status": "error", "error": "Password and confirmation do not match."}), 400

    with get_db() as db:
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            return jsonify({
                "status": "error",
                "error": "An account with this email address already exists.",
            }), 409

        user = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
        )
        db.add(user)
        db.flush()

        return jsonify({
            "status": "ok",
            "message": "Account created successfully. Please log in.",
            "user": {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "created_at": user.created_at.isoformat() if user.created_at else None,
            },
        }), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email_raw = str(data.get("email", ""))
    password = str(data.get("password", ""))

    if not email_raw.strip() or not password:
        return jsonify({"status": "error", "error": "Email and password are required."}), 400

    try:
        email = validate_email(email_raw)
    except ValueError:
        return jsonify({"status": "error", "error": "Invalid email or password."}), 401

    with get_db() as db:
        user = db.query(User).filter(User.email == email).first()
        if not user or not verify_password(user.password_hash, password):
            return jsonify({"status": "error", "error": "Invalid email or password."}), 401

        token = create_session_token(db, user_id=user.id, is_guest=False)
        return jsonify({
            "status": "ok",
            "token": token,
            "user": {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "is_guest": False,
                "created_at": user.created_at.isoformat() if user.created_at else None,
            },
        }), 200


@auth_bp.route("/guest", methods=["POST"])
def guest_login():
    guest_id = f"GUEST-{uuid.uuid4().hex[:10].upper()}"
    guest_ctx = {
        "authenticated": True,
        "is_guest": True,
        "user_id": None,
        "guest_id": guest_id,
    }

    ideal_demo = execute_qrng_experiment(
        qubit_count=4,
        shot_count=128,
        backend_type="ideal_simulator",
    )
    noisy_demo = execute_qrng_experiment(
        qubit_count=4,
        shot_count=128,
        backend_type="noisy_simulator",
        noise_config={"p_1_given_0": 0.12, "p_0_given_1": 0.02},
    )

    with get_db() as db:
        token = create_session_token(db, user_id=None, is_guest=True, guest_id=guest_id)
        persist_experiment_record(
            db=db,
            experiment_name="[DEMO DATA] Ideal QRNG Baseline",
            description="Pre-loaded guest demonstration run on Qiskit StatevectorSampler.",
            exec_result=ideal_demo,
            auth_ctx=guest_ctx,
        )
        noisy_saved = persist_experiment_record(
            db=db,
            experiment_name="[DEMO DATA] Noisy Readout Simulation",
            description="Pre-loaded guest demonstration run with asymmetric readout noise (P(1|0)=0.12, P(0|1)=0.02).",
            exec_result=noisy_demo,
            auth_ctx=guest_ctx,
        )

        # Also apply Von Neumann extraction on the noisy demo so Correction & Bitstream Explorer show corrected data
        extraction = apply_von_neumann_extraction(noisy_demo["raw_bitstream"])
        corrected_stream = extraction["corrected_bitstream"]
        corrected_stats = (
            run_full_statistical_validation(corrected_stream)
            if corrected_stream
            else None
        )
        ext_row = ExtractionResult(
            experiment_id=noisy_saved["id"],
            input_bit_count=extraction["input_bit_count"],
            output_bit_count=extraction["output_bit_count"],
            retained_pair_count=extraction["retained_pair_count"],
            discarded_pair_count=extraction["discarded_pair_count"],
            extraction_efficiency=extraction["extraction_efficiency"],
            corrected_stats=corrected_stats,
        )
        ext_row.set_corrected_bitstream(corrected_stream)
        db.add(ext_row)
        db.flush()

    return jsonify({
        "status": "ok",
        "token": token,
        "user": {
            "id": guest_id,
            "full_name": "Guest Researcher",
            "email": "guest@session.local",
            "is_guest": True,
        },
    }), 200


@auth_bp.route("/logout", methods=["POST"])
@require_auth(allow_guest=True)
def logout():
    jti = g.auth["jti"]
    with get_db() as db:
        sess = db.query(UserSession).filter(UserSession.token_jti == jti).first()
        if sess:
            sess.revoked = True
    return jsonify({"status": "ok", "message": "Logged out successfully."}), 200


@auth_bp.route("/me", methods=["GET"])
@require_auth(allow_guest=True)
def me():
    return jsonify({"status": "ok", "user": g.auth["user"]}), 200
