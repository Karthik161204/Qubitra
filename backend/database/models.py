import os
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from config import Config
from .db import Base


def generate_experiment_id():
    return f"EXP-{uuid.uuid4().hex[:10].upper()}"


def generate_user_id():
    return f"USR-{uuid.uuid4().hex[:10].upper()}"


def utc_now():
    return datetime.now(timezone.utc)


def save_bitstream_to_file(experiment_id: str, suffix: str, bitstream: str) -> str:
    os.makedirs(Config.BITSTREAM_DIR, exist_ok=True)
    filename = f"{experiment_id}_{suffix}.txt"
    filepath = os.path.join(Config.BITSTREAM_DIR, filename)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(bitstream)
    return filepath


def load_bitstream_from_file(filepath: str) -> str:
    if not filepath or not os.path.exists(filepath):
        return ""
    with open(filepath, "r", encoding="utf-8") as f:
        return f.read()


class User(Base):
    __tablename__ = "users"

    id = Column(String(32), primary_key=True, default=generate_user_id)
    full_name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    experiments = relationship("Experiment", back_populates="user")
    sessions = relationship(
        "UserSession", back_populates="user", cascade="all, delete-orphan"
    )


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    token_jti = Column(String(64), unique=True, nullable=False, index=True)
    user_id = Column(
        String(32), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    is_guest = Column(Boolean, default=False, nullable=False)
    guest_id = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)

    user = relationship("User", back_populates="sessions")


class Experiment(Base):
    __tablename__ = "experiments"

    id = Column(String(32), primary_key=True, default=generate_experiment_id)
    user_id = Column(
        String(32), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    is_guest = Column(Boolean, default=False, nullable=False)
    guest_id = Column(String(64), nullable=True, index=True)
    experiment_name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    backend_type = Column(String(64), nullable=False)
    qubit_count = Column(Integer, nullable=False)
    shot_count = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    execution_status = Column(String(32), default="COMPLETED", nullable=False)
    noise_configuration = Column(JSON, nullable=True)
    software_versions = Column(JSON, nullable=True)
    circuit_diagram = Column(Text, nullable=True)

    user = relationship("User", back_populates="experiments")

    measurement = relationship(
        "MeasurementResult",
        back_populates="experiment",
        uselist=False,
        cascade="all, delete-orphan",
    )
    statistics = relationship(
        "StatisticalResult",
        back_populates="experiment",
        uselist=False,
        cascade="all, delete-orphan",
    )
    extraction = relationship(
        "ExtractionResult",
        back_populates="experiment",
        uselist=False,
        cascade="all, delete-orphan",
    )
    reports = relationship(
        "Report",
        back_populates="experiment",
        cascade="all, delete-orphan",
    )


class MeasurementResult(Base):
    __tablename__ = "measurement_results"

    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(
        String(32), ForeignKey("experiments.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    raw_bitstream = Column(Text, nullable=True)
    bitstream_file = Column(String(512), nullable=True)
    zero_count = Column(Integer, nullable=False)
    one_count = Column(Integer, nullable=False)
    total_bits = Column(Integer, nullable=False)
    counts_summary = Column(JSON, nullable=True)

    experiment = relationship("Experiment", back_populates="measurement")

    def set_bitstream(self, bitstream: str):
        if len(bitstream) > Config.LARGE_BITSTREAM_THRESHOLD:
            self.bitstream_file = save_bitstream_to_file(
                self.experiment_id, "raw", bitstream
            )
            self.raw_bitstream = None
        else:
            self.raw_bitstream = bitstream
            self.bitstream_file = None

    def get_bitstream(self) -> str:
        if self.raw_bitstream is not None:
            return self.raw_bitstream
        if self.bitstream_file:
            return load_bitstream_from_file(self.bitstream_file)
        return ""


class StatisticalResult(Base):
    __tablename__ = "statistical_results"

    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(
        String(32), ForeignKey("experiments.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    entropy = Column(Float, nullable=True)
    chi_square_statistic = Column(Float, nullable=True)
    chi_square_p_value = Column(Float, nullable=True)
    chi_square_status = Column(String(32), nullable=True)
    runs_observed = Column(Integer, nullable=True)
    runs_expected = Column(Float, nullable=True)
    runs_statistic = Column(Float, nullable=True)
    runs_p_value = Column(Float, nullable=True)
    runs_status = Column(String(32), nullable=True)
    overall_interpretation = Column(Text, nullable=True)
    details_json = Column(JSON, nullable=True)

    experiment = relationship("Experiment", back_populates="statistics")


class ExtractionResult(Base):
    __tablename__ = "extraction_results"

    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(
        String(32), ForeignKey("experiments.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    input_bit_count = Column(Integer, nullable=False)
    output_bit_count = Column(Integer, nullable=False)
    retained_pair_count = Column(Integer, nullable=False)
    discarded_pair_count = Column(Integer, nullable=False)
    extraction_efficiency = Column(Float, nullable=False)
    corrected_bitstream = Column(Text, nullable=True)
    corrected_bitstream_file = Column(String(512), nullable=True)
    corrected_stats = Column(JSON, nullable=True)

    experiment = relationship("Experiment", back_populates="extraction")

    def set_corrected_bitstream(self, bitstream: str):
        if len(bitstream) > Config.LARGE_BITSTREAM_THRESHOLD:
            self.corrected_bitstream_file = save_bitstream_to_file(
                self.experiment_id, "corrected", bitstream
            )
            self.corrected_bitstream = None
        else:
            self.corrected_bitstream = bitstream
            self.corrected_bitstream_file = None

    def get_corrected_bitstream(self) -> str:
        if self.corrected_bitstream is not None:
            return self.corrected_bitstream
        if self.corrected_bitstream_file:
            return load_bitstream_from_file(self.corrected_bitstream_file)
        return ""


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    experiment_id = Column(
        String(32), ForeignKey("experiments.id", ondelete="CASCADE"), nullable=False
    )
    report_type = Column(String(32), nullable=False)
    generated_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    file_location = Column(String(512), nullable=False)

    experiment = relationship("Experiment", back_populates="reports")
