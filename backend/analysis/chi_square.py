from typing import Any, Dict
from scipy.stats import chisquare

from config import Config


def perform_chi_square_test(
    bitstream: str, significance_level: float = Config.DEFAULT_SIGNIFICANCE_LEVEL
) -> Dict[str, Any]:
    """Perform Pearson Chi-Square goodness-of-fit test against equal 0/1 frequencies."""
    n = len(bitstream)
    zero_count = bitstream.count("0")
    one_count = bitstream.count("1")

    if n < 10:
        return {
            "chi_square_statistic": None,
            "p_value": None,
            "significance_level": significance_level,
            "expected_count": n / 2.0,
            "zero_count": zero_count,
            "one_count": one_count,
            "status": "INCONCLUSIVE",
            "interpretation": (
                f"Sample size ({n} bits) is insufficient for the Chi-Square test "
                "(expected frequency per category must be at least 5, requiring >= 10 bits)."
            ),
        }

    expected = n / 2.0
    stat, p_value = chisquare(f_obs=[zero_count, one_count], f_exp=[expected, expected])
    stat_val = float(stat)
    p_val = float(p_value)

    if p_val >= significance_level:
        status = "PASS"
        interpretation = (
            f"Chi-Square statistic = {stat_val:.4f}, p-value = {p_val:.4f} (>= {significance_level}). "
            "No statistically significant deviation from equal 0/1 frequencies was detected."
        )
    else:
        status = "FAIL"
        interpretation = (
            f"Chi-Square statistic = {stat_val:.4f}, p-value = {p_val:.4f} (< {significance_level}). "
            "Statistically significant imbalance between 0 and 1 counts detected; null hypothesis rejected."
        )

    return {
        "chi_square_statistic": round(stat_val, 6),
        "p_value": round(p_val, 6),
        "significance_level": significance_level,
        "expected_count": expected,
        "zero_count": zero_count,
        "one_count": one_count,
        "status": status,
        "interpretation": interpretation,
    }
