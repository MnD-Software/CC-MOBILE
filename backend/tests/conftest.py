import os
import secrets
import tempfile
from pathlib import Path

_test_database = tempfile.TemporaryDirectory(prefix="cakecity-tests-")
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(_test_database.name) / "test.db").as_posix()
os.environ["JWT_SECRET"] = secrets.token_urlsafe(48)
os.environ["ENVIRONMENT"] = "test"


def pytest_runtest_logreport(report):
    """Identify failing tests in the GitHub checks view without dumping fixture data."""
    if report.failed and os.environ.get("GITHUB_ACTIONS") == "true":
        path, line, name = report.location
        test = name.split("[", 1)[0]
        print(f"\n::error file=backend/{path},line={(line or 0) + 1}::{test} failed during {report.when}", flush=True)


def pytest_sessionfinish(session, exitstatus):
    from app.db import engine
    engine.dispose()
    _test_database.cleanup()
