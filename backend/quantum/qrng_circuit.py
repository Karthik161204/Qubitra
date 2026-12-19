from qiskit import ClassicalRegister, QuantumCircuit, QuantumRegister

from config import Config


def validate_circuit_params(qubit_count: int, shot_count: int) -> None:
    if not isinstance(qubit_count, int) or isinstance(qubit_count, bool):
        raise ValueError("qubit_count must be an integer.")
    if not isinstance(shot_count, int) or isinstance(shot_count, bool):
        raise ValueError("shot_count must be an integer.")
    if qubit_count < Config.MIN_QUBITS or qubit_count > Config.MAX_QUBITS:
        raise ValueError(
            f"qubit_count must be between {Config.MIN_QUBITS} and {Config.MAX_QUBITS}."
        )
    if shot_count < Config.MIN_SHOTS or shot_count > Config.MAX_SHOTS:
        raise ValueError(
            f"shot_count must be between {Config.MIN_SHOTS} and {Config.MAX_SHOTS}."
        )
    if qubit_count * shot_count > Config.MAX_TOTAL_BITS:
        raise ValueError(
            f"Total generated bits (qubits * shots) cannot exceed {Config.MAX_TOTAL_BITS}."
        )


def build_qrng_circuit(qubit_count: int) -> QuantumCircuit:
    """Build an n-qubit Quantum Random Number Generator circuit using Hadamard gates."""
    if not isinstance(qubit_count, int) or qubit_count < Config.MIN_QUBITS or qubit_count > Config.MAX_QUBITS:
        raise ValueError(
            f"qubit_count must be an integer between {Config.MIN_QUBITS} and {Config.MAX_QUBITS}."
        )

    qreg = QuantumRegister(qubit_count, "q")
    creg = ClassicalRegister(qubit_count, "c")
    qc = QuantumCircuit(qreg, creg, name=f"QRNG_{qubit_count}q")

    for i in range(qubit_count):
        qc.h(qreg[i])

    qc.measure(qreg, creg)
    return qc


def render_circuit_diagram(qc: QuantumCircuit) -> str:
    """Render an ASCII text representation of the quantum circuit."""
    return str(qc.draw(output="text"))
