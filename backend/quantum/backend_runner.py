import platform
import secrets
from collections import Counter
from typing import Any, Dict, List

import numpy as np
import qiskit
import qiskit_aer
import scipy
from qiskit.primitives import StatevectorSampler
from qiskit_aer import AerSimulator

from config import Config
from .noise_model import build_readout_noise_model, validate_noise_config
from .qrng_circuit import (
    build_qrng_circuit,
    render_circuit_diagram,
    validate_circuit_params,
)


SUPPORTED_BACKENDS = {
    "ideal_simulator": "Ideal Quantum Simulator (Qiskit StatevectorSampler)",
    "noisy_simulator": "Noisy Quantum Simulator (Qiskit Aer Readout NoiseModel)",
    "ibm_quantum": "IBM Quantum Hardware (Optional)",
}


def get_software_versions() -> Dict[str, str]:
    return {
        "python": platform.python_version(),
        "qiskit": getattr(qiskit, "__version__", "unknown"),
        "qiskit_aer": getattr(qiskit_aer, "__version__", "unknown"),
        "numpy": getattr(np, "__version__", "unknown"),
        "scipy": getattr(scipy, "__version__", "unknown"),
    }


def get_backend_status() -> Dict[str, Any]:
    ibm_available = False
    ibm_reason = "IBM_QUANTUM_TOKEN is not configured."
    if Config.IBM_QUANTUM_TOKEN:
        try:
            import qiskit_ibm_runtime  # noqa: F401
            ibm_available = True
            ibm_reason = "qiskit-ibm-runtime installed and token configured."
        except ImportError:
            ibm_reason = "qiskit-ibm-runtime package is not installed."

    return {
        "ideal_simulator": {
            "available": True,
            "label": SUPPORTED_BACKENDS["ideal_simulator"],
            "description": "Exact statevector sampling via Qiskit StatevectorSampler. Note: classical pseudo-random sampling of quantum probabilities, not physical quantum hardware.",
        },
        "noisy_simulator": {
            "available": True,
            "label": SUPPORTED_BACKENDS["noisy_simulator"],
            "description": "Qiskit AerSimulator with configurable asymmetric readout noise model.",
        },
        "ibm_quantum": {
            "available": ibm_available,
            "label": SUPPORTED_BACKENDS["ibm_quantum"],
            "description": ibm_reason,
        },
    }


def _bitstrings_to_chronological_stream(bitstrings: List[str]) -> str:
    """Convert chronological shot bitstrings into a single binary stream.

    Qiskit bitstrings are ordered from MSB (highest qubit index) to LSB (qubit 0).
    For each shot, we reverse the bitstring so qubit 0 comes first in each shot,
    preserving exact shot-by-shot chronological order.
    """
    return "".join(bs[::-1] for bs in bitstrings)


def execute_qrng_experiment(
    qubit_count: int,
    shot_count: int,
    backend_type: str = "ideal_simulator",
    noise_config: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Execute a QRNG quantum circuit and return chronological shot-by-shot results."""
    validate_circuit_params(qubit_count, shot_count)

    if backend_type not in SUPPORTED_BACKENDS:
        raise ValueError(
            f"Unsupported backend_type '{backend_type}'. Must be one of: {', '.join(SUPPORTED_BACKENDS.keys())}."
        )

    qc = build_qrng_circuit(qubit_count)
    diagram = render_circuit_diagram(qc)
    validated_noise = validate_noise_config(noise_config)

    if backend_type == "ideal_simulator":
        sampler = StatevectorSampler()
        job = sampler.run([qc], shots=shot_count)
        result = job.result()
        # Preserves exact shot-by-shot chronological order (does not use aggregated get_counts)
        shot_bitstrings = list(result[0].data.c.get_bitstrings())
        execution_note = (
            "Executed via Qiskit StatevectorSampler. Simulates ideal quantum superposition "
            "probabilities; not a physical quantum entropy source."
        )
    elif backend_type == "noisy_simulator":
        noise_model = build_readout_noise_model(
            validated_noise["p_1_given_0"],
            validated_noise["p_0_given_1"],
        )
        simulator = AerSimulator(noise_model=noise_model)
        job = simulator.run(qc, shots=shot_count, memory=True)
        result = job.result()
        # get_memory() preserves exact chronological per-shot outcomes
        shot_bitstrings = list(result.get_memory(qc))
        execution_note = (
            "Executed via Qiskit AerSimulator with simulated asymmetric readout noise "
            f"(P(1|0)={validated_noise['p_1_given_0']}, P(0|1)={validated_noise['p_0_given_1']}). "
            "Models readout bit-flip noise only, not full hardware physics."
        )
    else:
        # ibm_quantum
        status = get_backend_status()["ibm_quantum"]
        if not status["available"]:
            raise RuntimeError(
                f"IBM Quantum hardware backend is unavailable: {status['description']}"
            )
        from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2 as IBMQSampler

        service = QiskitRuntimeService(channel="ibm_quantum", token=Config.IBM_QUANTUM_TOKEN)
        hw_backend = service.least_busy(operational=True, simulator=False)
        sampler = IBMQSampler(mode=hw_backend)
        job = sampler.run([qc], shots=shot_count)
        result = job.result()
        shot_bitstrings = list(result[0].data.c.get_bitstrings())
        execution_note = f"Executed on IBM Quantum hardware backend: {hw_backend.name}."

    raw_bitstream = _bitstrings_to_chronological_stream(shot_bitstrings)
    zero_count = raw_bitstream.count("0")
    one_count = raw_bitstream.count("1")
    total_bits = len(raw_bitstream)
    counts_summary = dict(Counter(shot_bitstrings))

    return {
        "qubit_count": qubit_count,
        "shot_count": shot_count,
        "backend_type": backend_type,
        "noise_configuration": validated_noise if backend_type == "noisy_simulator" else None,
        "circuit_diagram": diagram,
        "raw_bitstream": raw_bitstream,
        "zero_count": zero_count,
        "one_count": one_count,
        "total_bits": total_bits,
        "zero_percentage": round((zero_count / total_bits) * 100.0, 4) if total_bits else 0.0,
        "one_percentage": round((one_count / total_bits) * 100.0, 4) if total_bits else 0.0,
        "counts_summary": counts_summary,
        "shot_sample": shot_bitstrings[:50],
        "software_versions": get_software_versions(),
        "execution_note": execution_note,
    }


def generate_classical_prng_bitstream(length: int, seed: int | None = None) -> Dict[str, Any]:
    """Generate a classical pseudo-random binary stream using NumPy PCG64 (or secrets if unseeded)."""
    if not isinstance(length, int) or length < 1 or length > Config.MAX_TOTAL_BITS:
        raise ValueError(f"length must be between 1 and {Config.MAX_TOTAL_BITS}.")

    if seed is not None:
        rng = np.random.default_rng(seed)
        bits = rng.integers(0, 2, size=length)
        bitstream = "".join(str(int(b)) for b in bits)
        source = f"NumPy PCG64 (seed={seed})"
    else:
        rng = np.random.default_rng(secrets.randbits(64))
        bits = rng.integers(0, 2, size=length)
        bitstream = "".join(str(int(b)) for b in bits)
        source = "NumPy PCG64 (unseeded OS entropy init)"

    zero_count = bitstream.count("0")
    one_count = bitstream.count("1")
    return {
        "bitstream": bitstream,
        "total_bits": length,
        "zero_count": zero_count,
        "one_count": one_count,
        "zero_percentage": round((zero_count / length) * 100.0, 4),
        "one_percentage": round((one_count / length) * 100.0, 4),
        "source": source,
    }
