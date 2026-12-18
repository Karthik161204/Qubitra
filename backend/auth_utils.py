import re
import uuid
from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Any, Dict, Optional

from flask import g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config
from database.db import get_db
from database.models import Experiment, User, UserSession

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


def _serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(Config.SECRET_KEY, salt="qubitra-auth-session")


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def validate_email(email: str) -> str:
    cleaned = (email or "").strip().lower()
    if not cleaned or not EMAIL_REGEX.match(cleaned):
        raise ValueError("Please enter a valid email address.")
    return cleaned


def validate_password_strength(password: str) -> None:
    if not password or len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if not any(ch.isalpha() for ch in password) or not any(ch.isdigit() for ch in password):
        raise ValueError("Password must contain at least one letter and one number.")


def create_session_token(
    db,
    user_id: Optional[str] = None,
    is_guest: bool = False,
    guest_id: Optional[str] = None,
) -> str:
    jti = uuid.uuid4().hex
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(hours=Config.SESSION_TTL_HOURS)

    session_row = UserSession(
        token_jti=jti,
        user_id=user_id,
        is_guest=is_guest,
        guest_id=guest_id,
        created_at=now,
        expires_at=expires_at,
        revoked=False,
    )
    db.add(session_row)
    db.flush()

    payload = {
        "jti": jti,
        "user_id": user_id,
        "is_guest": is_guest,
        "guest_id": guest_id,
    }
    return _serializer().dumps(payload)


def extract_bearer_token() -> Optional[str]:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if token:
            return token
    query_token = request.args.get("token", "").strip()
    if query_token:
        return query_token
    return None


def resolve_auth_context() -> Optional[Dict[str, Any]]:
    token = extract_bearer_token()
    if not token:
        return None

    try:
        data = _serializer().loads(
            token, max_age=Config.SESSION_TTL_HOURS * 3600
        )
    except (BadSignature, SignatureExpired):
        return None

    jti = data.get("jti")
    if not jti:
        return None

    now = datetime.now(timezone.utc)
    with get_db() as db:
        sess = db.query(UserSession).filter(UserSession.token_jti == jti).first()
        if not sess or sess.revoked:
            return None
        expires = sess.expires_at
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires <= now:
            return None

        if sess.is_guest:
            return {
                "authenticated": True,
                "is_guest": True,
                "user_id": None,
                "guest_id": sess.guest_id,
                "jti": jti,
                "user": {
                    "id": sess.guest_id,
                    "full_name": "Guest Researcher",
                    "email": "guest@session.local",
                    "is_guest": True,
                },
            }

        user = db.query(User).filter(User.id == sess.user_id).first()
        if not user:
            return None

        return {
            "authenticated": True,
            "is_guest": False,
            "user_id": user.id,
            "guest_id": None,
            "jti": jti,
            "user": {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "is_guest": False,
                "created_at": user.created_at.isoformat() if user.created_at else None,
            },
        }


def require_auth(allow_guest: bool = True):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            ctx = resolve_auth_context()
            if not ctx:
                return jsonify({
                    "status": "error",
                    "error": "Authentication required. Please log in or continue as guest.",
                }), 401
            if not allow_guest and ctx["is_guest"]:
                return jsonify({
                    "status": "error",
                    "error": "Registered user account required for this resource.",
                }), 403
            g.auth = ctx
            return fn(*args, **kwargs)

        return wrapper

    return decorator


def filter_experiments_for_auth(query, auth_ctx: Dict[str, Any]):
    if auth_ctx["is_guest"]:
        return query.filter(
            Experiment.is_guest.is_(True),
            Experiment.guest_id == auth_ctx["guest_id"],
        )
    return query.filter(Experiment.user_id == auth_ctx["user_id"])


def check_experiment_ownership(exp: Experiment, auth_ctx: Dict[str, Any]) -> bool:
    if auth_ctx["is_guest"]:
        return bool(exp.is_guest and exp.guest_id == auth_ctx["guest_id"])
    return exp.user_id == auth_ctx["user_id"]
