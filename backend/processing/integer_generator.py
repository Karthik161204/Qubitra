import math
from typing import Any, Dict, List

from analysis.stats_validator import validate_bitstream


def generate_bounded_integers(
    bitstream: str, min_val: int, max_val: int, count: int
) -> Dict[str, Any]:
    """Generate unbiased bounded integers in [min_val, max_val] using rejection sampling."""
    cleaned = validate_bitstream(bitstream)

    if not isinstance(min_val, int) or isinstance(min_val, bool):
        raise ValueError("min_val must be an integer.")
    if not isinstance(max_val, int) or isinstance(max_val, bool):
        raise ValueError("max_val must be an integer.")
    if not isinstance(count, int) or isinstance(count, bool):
        raise ValueError("count must be an integer.")
    if min_val > max_val:
        raise ValueError("min_val cannot be greater than max_val.")
    if count < 1 or count > 1000:
        raise ValueError("count must be between 1 and 1000.")

    range_size = max_val - min_val + 1
    if range_size == 1:
        return {
            "integers": [min_val] * count,
            "min_val": min_val,
            "max_val": max_val,
            "count": count,
            "bits_per_candidate": 0,
            "bits_consumed": 0,
            "bits_available": len(cleaned),
            "candidates_tested": count,
            "rejected_count": 0,
            "method": "Degenerate single-value range",
        }

    bits_needed_per_candidate = math.ceil(math.log2(range_size))
    results: List[int] = []
    pos = 0
    total_bits = len(cleaned)
    candidates_tested = 0
    rejected_count = 0

    while len(results) < count:
        if pos + bits_needed_per_candidate > total_bits:
            raise ValueError(
                f"Insufficient random bits: generated {len(results)} of {count} requested integers "
                f"(consumed {pos} of {total_bits} available bits; each candidate requires {bits_needed_per_candidate} bits). "
                "Generate a larger bitstream or reduce the requested count/range."
            )
        chunk = cleaned[pos : pos + bits_needed_per_candidate]
        pos += bits_needed_per_candidate
        candidates_tested += 1
        candidate = int(chunk, 2)
        if candidate < range_size:
            results.append(min_val + candidate)
        else:
            rejected_count += 1

    return {
        "integers": results,
        "min_val": min_val,
        "max_val": max_val,
        "count": count,
        "bits_per_candidate": bits_needed_per_candidate,
        "bits_consumed": pos,
        "bits_available": total_bits,
        "candidates_tested": candidates_tested,
        "rejected_count": rejected_count,
        "method": "Unbiased rejection sampling (no modulo bias)",
    }
