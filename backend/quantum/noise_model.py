from typing import Dict, Any
from qiskit_aer.noise import NoiseModel, ReadoutError


def validate_noise_config(noise_config: Dict[str, Any] | None) -> Dict[str, float]:
    """Validate asymmetric readout error probabilities.

    p_1_given_0: P(measured 1 | true state 0)
    p_0_given_1: P(measured 0 | true state 1)
    """
    if not noise_config:
        return {"p_1_given_0": 0.0, "p_0_given_1": 0.0}

    p_1_given_0 = float(noise_config.get("p_1_given_0", 0.0))
    p_0_given_1 = float(noise_config.get("p_0_given_1", 0.0))

    if not (0.0 <= p_1_given_0 <= 1.0):
        raise ValueError("p_1_given_0 must be between 0.0 and 1.0.")
    if not (0.0 <= p_0_given_1 <= 1.0):
        raise ValueError("p_0_given_1 must be between 0.0 and 1.0.")

    return {
        "p_1_given_0": round(p_1_given_0, 6),
        "p_0_given_1": round(p_0_given_1, 6),
    }


def build_readout_noise_model(p_1_given_0: float, p_0_given_1: float) -> NoiseModel:
    """Construct a Qiskit Aer NoiseModel with asymmetric readout error on all qubits.

    Note: This models simulated readout/measurement bit-flip errors only and does not
    represent a complete physical model of a quantum processor (e.g. gate errors,
    decoherence T1/T2, or crosstalk).
    """
    validated = validate_noise_config(
        {"p_1_given_0": p_1_given_0, "p_0_given_1": p_0_given_1}
    )
    p01 = validated["p_1_given_0"]
    p10 = validated["p_0_given_1"]

    noise_model = NoiseModel()
    # Matrix rows: [P(0|0), P(1|0)], [P(0|1), P(1|1)]
    readout_error = ReadoutError([[1.0 - p01, p01], [p10, 1.0 - p10]])
    noise_model.add_all_qubit_readout_error(readout_error)
    return noise_model
