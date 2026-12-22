import csv
import io
import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, List

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from config import Config
from database.models import Experiment


def build_diagnostics(exp: Experiment) -> List[Dict[str, str]]:
    """Generate rule-based randomness diagnostics from actual experiment results."""
    observations: List[Dict[str, str]] = []
    meas = exp.measurement
    stats = exp.statistics
    ext = exp.extraction

    if not meas:
        return [
            {
                "severity": "warning",
                "title": "Missing Measurement Data",
                "detail": "No measurement bitstream is attached to this experiment.",
            }
        ]

    total = meas.total_bits
    if total < 100:
        observations.append(
            {
                "severity": "warning",
                "title": "Small Sample Size",
                "detail": (
                    f"Only {total} bits were generated. Statistical tests (Chi-Square, Runs) "
                    "have low statistical power on small samples; >= 1,000 bits is recommended."
                ),
            }
        )

    p0 = (meas.zero_count / total) if total else 0.0
    imbalance = abs(p0 - 0.5)
    if imbalance > 0.05:
        observations.append(
            {
                "severity": "warning" if imbalance < 0.15 else "error",
                "title": "Zero/One Frequency Imbalance",
                "detail": (
                    f"Observed 0-bit proportion is {p0*100:.2f}% (deviation of {imbalance*100:.2f}% "
                    "from expected 50.00%)."
                ),
            }
        )

    if stats:
        if stats.chi_square_status == "FAIL":
            observations.append(
                {
                    "severity": "error",
                    "title": "Chi-Square Goodness-of-Fit Rejection",
                    "detail": (
                        f"Chi-Square p-value ({stats.chi_square_p_value}) is below 0.05, "
                        "rejecting the null hypothesis of equal 0/1 frequencies."
                    ),
                }
            )
        if stats.runs_status == "FAIL":
            observations.append(
                {
                    "severity": "error",
                    "title": "Sequential Pattern Anomaly (Runs Test)",
                    "detail": (
                        f"Observed {stats.runs_observed} runs vs {stats.runs_expected:.2f} expected "
                        f"(p={stats.runs_p_value}). This indicates clustering or oscillation."
                    ),
                }
            )
        if stats.chi_square_status == "PASS" and stats.runs_status == "PASS":
            observations.append(
                {
                    "severity": "info",
                    "title": "No Statistical Anomalies Detected",
                    "detail": (
                        "Shannon entropy, Chi-Square, and Runs tests did not detect significant "
                        "deviations. Note: passing these tests does not prove cryptographic security."
                    ),
                }
            )

    if ext:
        if ext.extraction_efficiency < 15.0:
            observations.append(
                {
                    "severity": "warning",
                    "title": "High Von Neumann Extraction Loss",
                    "detail": (
                        f"Extraction retained only {ext.extraction_efficiency:.2f}% of bits "
                        f"({ext.output_bit_count} of {ext.input_bit_count} bits), indicating "
                        "substantial bias or equal-pair clustering in the raw stream."
                    ),
                }
            )
        else:
            observations.append(
                {
                    "severity": "info",
                    "title": "Post-Processing Applied",
                    "detail": (
                        f"Von Neumann extraction produced {ext.output_bit_count} bits "
                        f"({ext.extraction_efficiency:.2f}% efficiency)."
                    ),
                }
            )

    if exp.backend_type == "noisy_simulator" and exp.noise_configuration:
        p01 = exp.noise_configuration.get("p_1_given_0", 0.0)
        p10 = exp.noise_configuration.get("p_0_given_1", 0.0)
        if p01 != p10:
            observations.append(
                {
                    "severity": "info",
                    "title": "Asymmetric Readout Noise Configured",
                    "detail": (
                        f"Configured P(1|0)={p01} and P(0|1)={p10}. Asymmetric readout error "
                        "introduces directional bit bias into measured outcomes."
                    ),
                }
            )

    return observations


def _create_distribution_chart(exp: Experiment, chart_path: str) -> None:
    meas = exp.measurement
    if not meas:
        return
    fig, ax = plt.subplots(figsize=(5.2, 2.6), dpi=150)
    labels = ["0 Bits", "1 Bits"]
    values = [meas.zero_count, meas.one_count]
    bars = ax.bar(labels, values, color=["#315B85", "#537A78"], width=0.45)
    expected = meas.total_bits / 2.0
    ax.axhline(expected, color="#C58A32", linestyle="--", linewidth=1.2, label=f"Expected ({expected:.1f})")
    ax.set_title("Measured Bit Distribution", fontsize=10, color="#202B38")
    ax.set_ylabel("Count", fontsize=9, color="#202B38")
    ax.tick_params(colors="#687586", labelsize=8)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.legend(fontsize=8, frameon=False)
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width() / 2.0, h, f"{int(h)}", ha="center", va="bottom", fontsize=8)
    plt.tight_layout()
    plt.savefig(chart_path)
    plt.close(fig)


def generate_pdf_report(exp: Experiment) -> str:
    os.makedirs(Config.REPORTS_DIR, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    pdf_path = os.path.join(Config.REPORTS_DIR, f"{exp.id}_report_{timestamp}.pdf")
    chart_path = os.path.join(Config.REPORTS_DIR, f"{exp.id}_chart_{timestamp}.png")

    _create_distribution_chart(exp, chart_path)

    doc = SimpleDocTemplate(
        pdf_path,
        pagesize=A4,
        rightMargin=0.6 * inch,
        leftMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleCustom",
        parent=styles["Heading1"],
        fontSize=16,
        textColor=colors.HexColor("#18212F"),
        spaceAfter=6,
    )
    h2_style = ParagraphStyle(
        "H2Custom",
        parent=styles["Heading2"],
        fontSize=11,
        textColor=colors.HexColor("#315B85"),
        spaceBefore=12,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "BodyCustom",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#202B38"),
        leading=13,
    )

    story = []
    story.append(Paragraph("Quantum Entropy Intelligence Platform — Experiment Report", title_style))
    story.append(Paragraph(f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}", body_style))
    story.append(Spacer(1, 10))

    # 1. Experiment Metadata
    story.append(Paragraph("1. Experiment Configuration", h2_style))
    meta_rows = [
        ["Experiment ID", exp.id],
        ["Experiment Name", exp.experiment_name],
        ["Backend Type", exp.backend_type],
        ["Qubits / Shots", f"{exp.qubit_count} qubits / {exp.shot_count} shots"],
        ["Created At", exp.created_at.strftime("%Y-%m-%d %H:%M:%S UTC") if exp.created_at else "N/A"],
        ["Status", exp.execution_status],
    ]
    if exp.noise_configuration:
        meta_rows.append([
            "Readout Noise Config",
            f"P(1|0) = {exp.noise_configuration.get('p_1_given_0', 0.0)}, P(0|1) = {exp.noise_configuration.get('p_0_given_1', 0.0)}",
        ])

    meta_table = Table(meta_rows, colWidths=[2.0 * inch, 4.8 * inch])
    meta_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F5F6F8")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#202B38")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E1E5EA")),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("PADDING", (0, 0), (-1, -1), 5),
        ])
    )
    story.append(meta_table)

    # 2. Measurement Summary
    meas = exp.measurement
    if meas:
        story.append(Paragraph("2. Measurement Results", h2_style))
        total = meas.total_bits or 1
        meas_rows = [
            ["Total Bits Generated", str(meas.total_bits)],
            ["Zero Count (0)", f"{meas.zero_count} ({(meas.zero_count / total) * 100:.2f}%)"],
            ["One Count (1)", f"{meas.one_count} ({(meas.one_count / total) * 100:.2f}%)"],
        ]
        meas_table = Table(meas_rows, colWidths=[2.0 * inch, 4.8 * inch])
        meas_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F5F6F8")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E1E5EA")),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(meas_table)
        if os.path.exists(chart_path):
            story.append(Spacer(1, 8))
            story.append(Image(chart_path, width=4.8 * inch, height=2.4 * inch))

    # 3. Statistical Validation
    stats = exp.statistics
    if stats:
        story.append(Paragraph("3. Statistical Randomness Tests", h2_style))
        stat_rows = [
            ["Test", "Statistic / Value", "P-Value", "Status"],
            ["Shannon Entropy", f"{stats.entropy:.6f} (max 1.0)", "N/A", "Evaluated"],
            [
                "Pearson Chi-Square",
                f"{stats.chi_square_statistic:.4f}" if stats.chi_square_statistic is not None else "N/A",
                f"{stats.chi_square_p_value:.4f}" if stats.chi_square_p_value is not None else "N/A",
                stats.chi_square_status or "N/A",
            ],
            [
                "Wald-Wolfowitz Runs",
                f"Obs: {stats.runs_observed} / Exp: {stats.runs_expected:.2f}" if stats.runs_expected is not None else str(stats.runs_observed),
                f"{stats.runs_p_value:.4f}" if stats.runs_p_value is not None else "N/A",
                stats.runs_status or "N/A",
            ],
        ]
        stat_table = Table(stat_rows, colWidths=[1.8 * inch, 2.2 * inch, 1.4 * inch, 1.4 * inch])
        stat_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#18212F")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E1E5EA")),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(stat_table)
        story.append(Spacer(1, 6))
        story.append(Paragraph(f"Interpretation: {stats.overall_interpretation or ''}", body_style))

    # 4. Extraction Results
    ext = exp.extraction
    if ext:
        story.append(Paragraph("4. Von Neumann Randomness Extraction", h2_style))
        ext_rows = [
            ["Input Bits", str(ext.input_bit_count)],
            ["Output Bits", str(ext.output_bit_count)],
            ["Retained / Discarded Pairs", f"{ext.retained_pair_count} / {ext.discarded_pair_count}"],
            ["Extraction Efficiency", f"{ext.extraction_efficiency:.2f}%"],
        ]
        ext_table = Table(ext_rows, colWidths=[2.2 * inch, 4.6 * inch])
        ext_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F5F6F8")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E1E5EA")),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("PADDING", (0, 0), (-1, -1), 5),
            ])
        )
        story.append(ext_table)

    # 5. Diagnostics & Limitations
    story.append(Paragraph("5. Diagnostics & Scientific Limitations", h2_style))
    for obs in build_diagnostics(exp):
        story.append(Paragraph(f"• [{obs['severity'].upper()}] {obs['title']}: {obs['detail']}", body_style))

    story.append(Spacer(1, 8))
    story.append(
        Paragraph(
            "Disclaimer: Local quantum simulators sample quantum probabilities using classical algorithms "
            "and are not physical quantum entropy sources. Passing Shannon entropy, Chi-Square, and Runs "
            "tests does not prove true randomness or cryptographic security.",
            body_style,
        )
    )

    doc.build(story)
    if os.path.exists(chart_path):
        os.remove(chart_path)
    return pdf_path


def export_experiment_csv(exp: Experiment, export_type: str = "summary") -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    meas = exp.measurement
    stats = exp.statistics

    if export_type == "bitstream":
        writer.writerow(["bit_index", "bit_value"])
        bitstream = meas.get_bitstream() if meas else ""
        for idx, bit in enumerate(bitstream):
            writer.writerow([idx, bit])
    elif export_type == "stats":
        writer.writerow(["metric", "value"])
        if stats:
            writer.writerow(["entropy", stats.entropy])
            writer.writerow(["chi_square_statistic", stats.chi_square_statistic])
            writer.writerow(["chi_square_p_value", stats.chi_square_p_value])
            writer.writerow(["chi_square_status", stats.chi_square_status])
            writer.writerow(["runs_observed", stats.runs_observed])
            writer.writerow(["runs_expected", stats.runs_expected])
            writer.writerow(["runs_statistic", stats.runs_statistic])
            writer.writerow(["runs_p_value", stats.runs_p_value])
            writer.writerow(["runs_status", stats.runs_status])
            writer.writerow(["overall_interpretation", stats.overall_interpretation])
    else:
        writer.writerow([
            "experiment_id",
            "experiment_name",
            "backend_type",
            "qubit_count",
            "shot_count",
            "total_bits",
            "zero_count",
            "one_count",
            "entropy",
            "chi_square_p_value",
            "chi_square_status",
            "runs_p_value",
            "runs_status",
            "created_at",
        ])
        writer.writerow([
            exp.id,
            exp.experiment_name,
            exp.backend_type,
            exp.qubit_count,
            exp.shot_count,
            meas.total_bits if meas else 0,
            meas.zero_count if meas else 0,
            meas.one_count if meas else 0,
            stats.entropy if stats else "",
            stats.chi_square_p_value if stats else "",
            stats.chi_square_status if stats else "",
            stats.runs_p_value if stats else "",
            stats.runs_status if stats else "",
            exp.created_at.isoformat() if exp.created_at else "",
        ])

    return output.getvalue()


def export_experiment_json(exp: Experiment) -> str:
    meas = exp.measurement
    stats = exp.statistics
    ext = exp.extraction

    payload = {
        "experiment": {
            "id": exp.id,
            "experiment_name": exp.experiment_name,
            "description": exp.description,
            "backend_type": exp.backend_type,
            "qubit_count": exp.qubit_count,
            "shot_count": exp.shot_count,
            "created_at": exp.created_at.isoformat() if exp.created_at else None,
            "execution_status": exp.execution_status,
            "noise_configuration": exp.noise_configuration,
            "software_versions": exp.software_versions,
        },
        "measurement": {
            "total_bits": meas.total_bits if meas else 0,
            "zero_count": meas.zero_count if meas else 0,
            "one_count": meas.one_count if meas else 0,
            "raw_bitstream": meas.get_bitstream() if meas else "",
            "counts_summary": meas.counts_summary if meas else {},
        },
        "statistics": stats.details_json if stats and stats.details_json else None,
        "extraction": {
            "input_bit_count": ext.input_bit_count,
            "output_bit_count": ext.output_bit_count,
            "retained_pair_count": ext.retained_pair_count,
            "discarded_pair_count": ext.discarded_pair_count,
            "extraction_efficiency": ext.extraction_efficiency,
            "corrected_bitstream": ext.get_corrected_bitstream(),
            "corrected_stats": ext.corrected_stats,
        } if ext else None,
        "diagnostics": build_diagnostics(exp),
    }
    return json.dumps(payload, indent=2)
