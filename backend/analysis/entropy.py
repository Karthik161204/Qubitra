import math
from typing import Any, Dict


def calculate_shannon_entropy(bitstream: str) -> Dict[str, Any]:
    """Calculate binary Shannon entropy H = -p(0)log2(p(0)) - p(1)log2(p(1))."""
    n = len(bitstream)
    if n == 0:
        return {
            "entropy": 0.0,
            "max_theoretical_entropy": 1.0,
            "entropy_difference": 1.0,
            "p_zero": 0.0,
            "p_one": 0.0,
            "status": "INCONCLUSIVE",
            "interpretation": "Empty bitstream; entropy cannot be evaluated.",
        }

    zero_count = bitstream.count("0")
    one_count = bitstream.count("1")
    p0 = zero_count / n
    p1 = one_count / n

    entropy = 0.0
    if p0 > 0:
        entropy -= p0 * math.log2(p0)
    if p1 > 0:
        entropy -= p1 * math.log2(p1)

    max_entropy = 1.0
    diff = max(0.0, max_entropy - entropy)

    if n < 20:
        status = "INCONCLUSIVE"
        interpretation = (
            f"Sample size ({n} bits) is too small for reliable entropy estimation. "
            f"Measured H = {entropy:.6f} bits/bit."
        )
    elif entropy >= 0.99:
        status = "PASS"
        interpretation = (
            f"Measured binary Shannon entropy ({entropy:.6f}) is close to the theoretical "
            "maximum of 1.000000 bits/bit, indicating near-balanced 0/1 proportions."
        )
    elif entropy >= 0.95:
        status = "PASS"
        interpretation = (
            f"Measured binary Shannon entropy ({entropy:.6f}) shows slight deviation "
            f"({diff:.6f}) from the theoretical maximum of 1.0."
        )
    else:
        status = "FAIL"
        interpretation = (
            f"Measured binary Shannon entropy ({entropy:.6f}) deviates substantially from 1.0, "
            "indicating significant bias between 0 and 1 frequencies."
        )

    return {
        "entropy": round(entropy, 6),
        "max_theoretical_entropy": max_entropy,
        "entropy_difference": round(diff, 6),
        "p_zero": round(p0, 6),
        "p_one": round(p1, 6),
        "status": status,
        "interpretation": interpretation,
    }
