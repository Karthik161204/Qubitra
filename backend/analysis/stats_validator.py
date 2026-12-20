from typing import Any, Dict

from config import Config
from .chi_square import perform_chi_square_test
from .entropy import calculate_shannon_entropy
from .runs_test import perform_runs_test


def validate_bitstream(bitstream: str) -> str:
    if not isinstance(bitstream, str):
        raise ValueError("bitstream must be a string of '0' and '1' characters.")
    cleaned = bitstream.strip()
    if not cleaned:
        raise ValueError("bitstream cannot be empty.")
    invalid_chars = set(cleaned) - {"0", "1"}
    if invalid_chars:
        raise ValueError(
            f"bitstream contains invalid characters: {', '.join(sorted(invalid_chars))}. Only '0' and '1' are allowed."
        )
    return cleaned


def run_full_statistical_validation(
    bitstream: str, significance_level: float = Config.DEFAULT_SIGNIFICANCE_LEVEL
) -> Dict[str, Any]:
    cleaned = validate_bitstream(bitstream)
    if not (0.001 <= significance_level <= 0.2):
        raise ValueError("significance_level must be between 0.001 and 0.2.")

    entropy_res = calculate_shannon_entropy(cleaned)
    chi_res = perform_chi_square_test(cleaned, significance_level)
    runs_res = perform_runs_test(cleaned, significance_level)

    statuses = [entropy_res["status"], chi_res["status"], runs_res["status"]]
    if all(s == "PASS" for s in statuses):
        overall_status = "PASS"
        overall_interpretation = (
            "All three statistical tests (Shannon Entropy, Pearson Chi-Square, and Wald-Wolfowitz Runs) "
            "did not find sufficient evidence against their respective null hypotheses. "
            "Note: Passing these tests does not prove true physical randomness or cryptographic security."
        )
    elif "FAIL" in statuses:
        overall_status = "FAIL"
        failed = [
            name
            for name, st in [
                ("Shannon Entropy", entropy_res["status"]),
                ("Pearson Chi-Square", chi_res["status"]),
                ("Wald-Wolfowitz Runs", runs_res["status"]),
            ]
            if st == "FAIL"
        ]
        overall_interpretation = (
            f"Statistical anomalies detected in: {', '.join(failed)}. "
            "The bitstream shows measurable bias or non-random sequential structure."
        )
    else:
        overall_status = "INCONCLUSIVE"
        overall_interpretation = (
            "One or more tests returned INCONCLUSIVE (typically due to small sample size). "
            "Generate a larger bitstream (>= 100 bits recommended) for reliable evaluation."
        )

    return {
        "total_bits": len(cleaned),
        "zero_count": cleaned.count("0"),
        "one_count": cleaned.count("1"),
        "significance_level": significance_level,
        "shannon_entropy": entropy_res,
        "chi_square": chi_res,
        "runs_test": runs_res,
        "overall_status": overall_status,
        "overall_interpretation": overall_interpretation,
        "scientific_disclaimer": (
            "A statistical PASS indicates that the test did not reject its null hypothesis at "
            f"alpha={significance_level}. It does not prove true randomness, full independence, "
            "or suitability for cryptographic applications."
        ),
    }
