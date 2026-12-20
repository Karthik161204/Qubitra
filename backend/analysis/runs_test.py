import math
from typing import Any, Dict
from scipy.stats import norm

from config import Config


def count_runs(bitstream: str) -> int:
    if not bitstream:
        return 0
    runs = 1
    for i in range(1, len(bitstream)):
        if bitstream[i] != bitstream[i - 1]:
            runs += 1
    return runs


def perform_runs_test(
    bitstream: str, significance_level: float = Config.DEFAULT_SIGNIFICANCE_LEVEL
) -> Dict[str, Any]:
    """Perform the Wald-Wolfowitz Runs Test for sequential independence of 0s and 1s."""
    n = len(bitstream)
    n0 = bitstream.count("0")
    n1 = bitstream.count("1")
    observed_runs = count_runs(bitstream)

    if n < 20:
        return {
            "observed_runs": observed_runs,
            "expected_runs": None,
            "z_statistic": None,
            "p_value": None,
            "significance_level": significance_level,
            "status": "INCONCLUSIVE",
            "interpretation": (
                f"Sample size ({n} bits) is too small for the normal-approximation "
                "Wald-Wolfowitz Runs Test (minimum 20 bits required)."
            ),
        }

    if n0 == 0 or n1 == 0:
        return {
            "observed_runs": observed_runs,
            "expected_runs": 1.0,
            "z_statistic": None,
            "p_value": 0.0,
            "significance_level": significance_level,
            "status": "FAIL",
            "interpretation": (
                "Bitstream contains only a single symbol (all 0s or all 1s); "
                "runs test fails due to complete lack of transitions."
            ),
        }

    expected_runs = (2.0 * n0 * n1) / n + 1.0
    variance = (2.0 * n0 * n1 * (2.0 * n0 * n1 - n)) / ((n**2) * (n - 1))

    if variance <= 0:
        return {
            "observed_runs": observed_runs,
            "expected_runs": round(expected_runs, 4),
            "z_statistic": None,
            "p_value": None,
            "significance_level": significance_level,
            "status": "INCONCLUSIVE",
            "interpretation": "Runs variance is non-positive; test cannot be evaluated.",
        }

    std_dev = math.sqrt(variance)
    z_stat = (observed_runs - expected_runs) / std_dev
    p_value = float(2.0 * norm.sf(abs(z_stat)))

    if p_value >= significance_level:
        status = "PASS"
        interpretation = (
            f"Observed runs ({observed_runs}) vs expected ({expected_runs:.2f}), "
            f"Z = {z_stat:.4f}, p-value = {p_value:.4f} (>= {significance_level}). "
            "No statistically significant clustering or oscillation detected."
        )
    else:
        status = "FAIL"
        direction = "fewer runs (clustering)" if z_stat < 0 else "more runs (oscillation)"
        interpretation = (
            f"Observed runs ({observed_runs}) vs expected ({expected_runs:.2f}), "
            f"Z = {z_stat:.4f}, p-value = {p_value:.4f} (< {significance_level}). "
            f"Sequence exhibits {direction} inconsistent with independent bit generation."
        )

    return {
        "observed_runs": observed_runs,
        "expected_runs": round(expected_runs, 4),
        "z_statistic": round(z_stat, 6),
        "p_value": round(p_value, 6),
        "significance_level": significance_level,
        "status": status,
        "interpretation": interpretation,
    }
