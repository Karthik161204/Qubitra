import os
import sys
import uuid
import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from quantum.qrng_circuit import build_qrng_circuit, render_circuit_diagram
from quantum.backend_runner import execute_qrng_experiment
from analysis.stats_validator import run_full_statistical_validation
from processing.post_processor import apply_von_neumann_extraction
from processing.integer_generator import generate_bounded_integers
from processing.token_generator import generate_hex_from_bitstream


def test_qrng_circuit_and_ideal_execution():
    qc = build_qrng_circuit(3)
    assert qc.num_qubits == 3
    assert qc.num_clbits == 3
    diagram = render_circuit_diagram(qc)
    assert "q_0" in diagram

    res = execute_qrng_experiment(qubit_count=3, shot_count=50, backend_type="ideal_simulator")
    assert res["total_bits"] == 150
    assert len(res["raw_bitstream"]) == 150
    assert set(res["raw_bitstream"]).issubset({"0", "1"})
    assert res["zero_count"] + res["one_count"] == 150


def test_noisy_simulator_bias():
    res = execute_qrng_experiment(
        qubit_count=2,
        shot_count=200,
        backend_type="noisy_simulator",
        noise_config={"p_1_given_0": 0.45, "p_0_given_1": 0.0},
    )
    assert res["total_bits"] == 400
    assert res["one_count"] > res["zero_count"]


def test_statistical_tests_and_small_sample_handling():
    small = run_full_statistical_validation("010101")
    assert small["chi_square"]["status"] == "INCONCLUSIVE"
    assert small["runs_test"]["status"] == "INCONCLUSIVE"

    biased = run_full_statistical_validation("0" * 180 + "1" * 20)
    assert biased["chi_square"]["status"] == "FAIL"
    assert biased["overall_status"] == "FAIL"


def test_post_processing_utilities():
    ext = apply_von_neumann_extraction("0110001101")
    assert ext["corrected_bitstream"] == "010"
    assert ext["retained_pair_count"] == 3
    assert ext["discarded_pair_count"] == 2

    ints = generate_bounded_integers("011010110011100101101011", 1, 6, 3)
    assert len(ints["integers"]) == 3
    assert all(1 <= v <= 6 for v in ints["integers"])

    hx = generate_hex_from_bitstream("101011110001", 3)
    assert hx["hex_string"] == "af1"


def test_auth_and_end_to_end_isolation():
    app = create_app()
    app.config["TESTING"] = True
    client = app.test_client()

    # 1. Public health check remains accessible
    r = client.get("/api/health")
    assert r.status_code == 200

    # 2. Protected routes reject unauthenticated requests
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/experiments").status_code == 401
    assert client.post("/api/quantum/execute", json={"qubit_count": 2, "shot_count": 10}).status_code == 401

    # 3. Register User A & reject duplicate email
    email_a = f"usera_{uuid.uuid4().hex[:8]}@qubitra.test"
    email_b = f"userb_{uuid.uuid4().hex[:8]}@qubitra.test"
    r = client.post("/api/auth/register", json={
        "full_name": "Researcher A",
        "email": email_a,
        "password": "Password123",
        "confirm_password": "Password123",
    })
    assert r.status_code == 201
    assert "password_hash" not in r.get_json()["user"]

    dup = client.post("/api/auth/register", json={
        "full_name": "Researcher A Dup",
        "email": email_a,
        "password": "Password123",
        "confirm_password": "Password123",
    })
    assert dup.status_code == 409

    # 4. Invalid login rejected
    bad_login = client.post("/api/auth/login", json={"email": email_a, "password": "WrongPassword1"})
    assert bad_login.status_code == 401

    # 5. Valid login for User A
    login_a = client.post("/api/auth/login", json={"email": email_a, "password": "Password123"})
    assert login_a.status_code == 200
    token_a = login_a.get_json()["token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    assert client.get("/api/auth/me", headers=headers_a).status_code == 200

    # 6. User A executes an experiment
    r = client.post(
        "/api/quantum/execute",
        headers=headers_a,
        json={
            "qubit_count": 4,
            "shot_count": 100,
            "backend_type": "ideal_simulator",
            "experiment_name": "User A Private Run",
        },
    )
    assert r.status_code == 201
    exp_a_id = r.get_json()["experiment"]["id"]

    # User A can access dashboard, bitstream, extraction, PDF/CSV/JSON
    assert client.get("/api/experiments/dashboard", headers=headers_a).status_code == 200
    assert client.get(f"/api/experiments/{exp_a_id}/bitstream?offset=0&limit=64", headers=headers_a).status_code == 200
    assert client.post("/api/processing/extract", headers=headers_a, json={"experiment_id": exp_a_id}).status_code == 200
    assert client.get(f"/api/reports/{exp_a_id}/pdf", headers=headers_a).status_code == 200
    assert client.get(f"/api/reports/{exp_a_id}/csv?type=summary", headers=headers_a).status_code == 200
    assert client.get(f"/api/reports/{exp_a_id}/json", headers=headers_a).status_code == 200

    # 7. Register & login User B -> must NOT access User A's experiments or reports
    client.post("/api/auth/register", json={
        "full_name": "Researcher B",
        "email": email_b,
        "password": "Password123",
        "confirm_password": "Password123",
    })
    token_b = client.post("/api/auth/login", json={"email": email_b, "password": "Password123"}).get_json()["token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    list_b = client.get("/api/experiments", headers=headers_b).get_json()["experiments"]
    assert all(e["id"] != exp_a_id for e in list_b)
    assert client.get(f"/api/experiments/{exp_a_id}", headers=headers_b).status_code == 403
    assert client.get(f"/api/reports/{exp_a_id}/pdf", headers=headers_b).status_code == 403
    assert client.delete(f"/api/experiments/{exp_a_id}", headers=headers_b).status_code == 403

    # 8. Guest access works, includes [DEMO DATA] experiments, & is isolated from User A
    guest_res = client.post("/api/auth/guest")
    assert guest_res.status_code == 200
    guest_headers = {"Authorization": f"Bearer {guest_res.get_json()['token']}"}
    assert client.get(f"/api/experiments/{exp_a_id}", headers=guest_headers).status_code == 403
    assert client.get(f"/api/reports/{exp_a_id}/pdf", headers=guest_headers).status_code == 403

    guest_list = client.get("/api/experiments", headers=guest_headers).get_json()["experiments"]
    assert len(guest_list) == 2
    assert all("[DEMO DATA]" in e["experiment_name"] for e in guest_list)
    assert client.get("/api/experiments/dashboard", headers=guest_headers).get_json()["empty"] is False

    guest_exec = client.post(
        "/api/quantum/execute",
        headers=guest_headers,
        json={"qubit_count": 2, "shot_count": 20, "backend_type": "ideal_simulator"},
    )
    assert guest_exec.status_code == 201
    guest_exp_id = guest_exec.get_json()["experiment"]["id"]
    assert guest_exec.get_json()["experiment"]["is_guest"] is True

    # Cleanup User A and Guest experiments
    assert client.delete(f"/api/experiments/{exp_a_id}", headers=headers_a).status_code == 200
    assert client.delete(f"/api/experiments/{guest_exp_id}", headers=guest_headers).status_code == 200

    # 9. Logout invalidates token
    assert client.post("/api/auth/logout", headers=headers_a).status_code == 200
    assert client.get("/api/auth/me", headers=headers_a).status_code == 401
