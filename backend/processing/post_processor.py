from typing import Any, Dict

from analysis.stats_validator import validate_bitstream


def apply_von_neumann_extraction(bitstream: str) -> Dict[str, Any]:
    """Apply Von Neumann debiasing to non-overlapping bit pairs.

    Mapping:
      01 -> 0
      10 -> 1
      00 -> Discard
      11 -> Discard
    """
    cleaned = validate_bitstream(bitstream)
    input_len = len(cleaned)
    usable_len = input_len - (input_len % 2)
    trailing_ignored = input_len % 2

    pair_counts = {"00": 0, "01": 0, "10": 0, "11": 0}
    output_bits = []

    for i in range(0, usable_len, 2):
        pair = cleaned[i : i + 2]
        pair_counts[pair] += 1
        if pair == "01":
            output_bits.append("0")
        elif pair == "10":
            output_bits.append("1")

    corrected = "".join(output_bits)
    total_pairs = usable_len // 2
    retained = pair_counts["01"] + pair_counts["10"]
    discarded = pair_counts["00"] + pair_counts["11"]
    output_len = len(corrected)
    efficiency = (output_len / input_len) * 100.0 if input_len else 0.0

    return {
        "input_bit_count": input_len,
        "output_bit_count": output_len,
        "total_pairs": total_pairs,
        "retained_pair_count": retained,
        "discarded_pair_count": discarded,
        "trailing_bit_ignored": trailing_ignored,
        "pair_counts": pair_counts,
        "extraction_efficiency": round(efficiency, 4),
        "corrected_bitstream": corrected,
        "raw_zero_count": cleaned.count("0"),
        "raw_one_count": cleaned.count("1"),
        "corrected_zero_count": corrected.count("0"),
        "corrected_one_count": corrected.count("1"),
        "limitation_note": (
            "Von Neumann extraction discards equal pairs (00 and 11), which reduces output length "
            "(theoretical maximum 25% for unbiased independent bits, lower when biased). "
            "It assumes bit independence across pairs and does not eliminate arbitrary noise, "
            "temporal correlations, or guarantee cryptographic security."
        ),
    }
