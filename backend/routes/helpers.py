from typing import Any, Dict

from analysis.stats_validator import run_full_statistical_validation
from database.models import (
    Experiment,
    MeasurementResult,
    StatisticalResult,
    generate_experiment_id,
)


def persist_experiment_record(
    db,
    experiment_name: str,
    description: str,
    exec_result: Dict[str, Any],
    significance_level: float = 0.05,
    auth_ctx: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    """Save an executed QRNG experiment and its statistical results to SQLite."""
    exp_id = generate_experiment_id()
    raw_bitstream = exec_result["raw_bitstream"]
    stats = run_full_statistical_validation(raw_bitstream, significance_level)

    exp = Experiment(
        id=exp_id,
        user_id=auth_ctx.get("user_id") if auth_ctx else None,
        is_guest=bool(auth_ctx.get("is_guest", False)) if auth_ctx else False,
        guest_id=auth_ctx.get("guest_id") if auth_ctx else None,
        experiment_name=experiment_name,
        description=description,
        backend_type=exec_result["backend_type"],
        qubit_count=exec_result["qubit_count"],
        shot_count=exec_result["shot_count"],
        execution_status="COMPLETED",
        noise_configuration=exec_result.get("noise_configuration"),
        software_versions=exec_result.get("software_versions"),
        circuit_diagram=exec_result.get("circuit_diagram"),
    )

    meas = MeasurementResult(
        experiment_id=exp_id,
        zero_count=exec_result["zero_count"],
        one_count=exec_result["one_count"],
        total_bits=exec_result["total_bits"],
        counts_summary=exec_result.get("counts_summary"),
    )
    meas.set_bitstream(raw_bitstream)

    stat_row = StatisticalResult(
        experiment_id=exp_id,
        entropy=stats["shannon_entropy"]["entropy"],
        chi_square_statistic=stats["chi_square"]["chi_square_statistic"],
        chi_square_p_value=stats["chi_square"]["p_value"],
        chi_square_status=stats["chi_square"]["status"],
        runs_observed=stats["runs_test"]["observed_runs"],
        runs_expected=stats["runs_test"]["expected_runs"],
        runs_statistic=stats["runs_test"]["z_statistic"],
        runs_p_value=stats["runs_test"]["p_value"],
        runs_status=stats["runs_test"]["status"],
        overall_interpretation=stats["overall_interpretation"],
        details_json=stats,
    )

    db.add(exp)
    db.add(meas)
    db.add(stat_row)
    db.flush()

    return serialize_experiment(exp, include_bitstream_preview=True)


def serialize_experiment(
    exp: Experiment, include_bitstream_preview: bool = False
) -> Dict[str, Any]:
    meas = exp.measurement
    stats = exp.statistics
    ext = exp.extraction

    total_bits = meas.total_bits if meas else 0
    zero_count = meas.zero_count if meas else 0
    one_count = meas.one_count if meas else 0

    data: Dict[str, Any] = {
        "id": exp.id,
        "user_id": exp.user_id,
        "is_guest": bool(exp.is_guest),
        "experiment_name": exp.experiment_name,
        "description": exp.description,
        "backend_type": exp.backend_type,
        "qubit_count": exp.qubit_count,
        "shot_count": exp.shot_count,
        "created_at": exp.created_at.isoformat() if exp.created_at else None,
        "execution_status": exp.execution_status,
        "noise_configuration": exp.noise_configuration,
        "software_versions": exp.software_versions,
        "circuit_diagram": exp.circuit_diagram,
        "measurement": {
            "total_bits": total_bits,
            "zero_count": zero_count,
            "one_count": one_count,
            "zero_percentage": round((zero_count / total_bits) * 100.0, 4) if total_bits else 0.0,
            "one_percentage": round((one_count / total_bits) * 100.0, 4) if total_bits else 0.0,
            "counts_summary": meas.counts_summary if meas else {},
        },
        "statistics": stats.details_json if stats and stats.details_json else None,
        "extraction": {
            "input_bit_count": ext.input_bit_count,
            "output_bit_count": ext.output_bit_count,
            "retained_pair_count": ext.retained_pair_count,
            "discarded_pair_count": ext.discarded_pair_count,
            "extraction_efficiency": ext.extraction_efficiency,
            "corrected_stats": ext.corrected_stats,
        }
        if ext
        else None,
    }

    if include_bitstream_preview and meas:
        stream = meas.get_bitstream()
        data["measurement"]["bitstream_preview"] = stream[:512]
        data["measurement"]["is_truncated_preview"] = len(stream) > 512

    return data
