from typing import Any, Dict

from analysis.stats_validator import validate_bitstream


def generate_hex_from_bitstream(
    bitstream: str, hex_length: int, source_label: str = "Experiment bitstream"
) -> Dict[str, Any]:
    """Convert a slice of the binary bitstream into a hexadecimal string."""
    cleaned = validate_bitstream(bitstream)

    if not isinstance(hex_length, int) or isinstance(hex_length, bool):
        raise ValueError("hex_length must be an integer.")
    if hex_length < 1 or hex_length > 4096:
        raise ValueError("hex_length must be between 1 and 4096 characters.")

    bits_required = hex_length * 4
    if len(cleaned) < bits_required:
        raise ValueError(
            f"Insufficient bits: {hex_length} hex characters require {bits_required} bits, "
            f"but only {len(cleaned)} bits are available."
        )

    used_bits = cleaned[:bits_required]
    hex_chars = []
    for i in range(0, bits_required, 4):
        nibble = used_bits[i : i + 4]
        hex_chars.append(format(int(nibble, 2), "x"))

    hex_string = "".join(hex_chars)
    return {
        "hex_string": hex_string,
        "hex_length": hex_length,
        "bits_consumed": bits_required,
        "bits_available": len(cleaned),
        "source": source_label,
        "security_note": (
            "Hexadecimal output is derived from the selected bitstream. "
            "If the source is a quantum simulator, this output is NOT a physically generated "
            "cryptographic key and must not be used for production security."
        ),
    }
