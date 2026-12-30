"""Print the version shared by a component's build and publish jobs."""

import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def application_version(component):
    if component == "ui":
        version = json.loads(Path("package.json").read_text())["version"]
    elif component == "backend":
        # Read the project's direct child, skipping Spring Boot's parent version.
        version = ET.parse("pom.xml").findtext("{*}version")
    else:
        raise ValueError(f"Unknown component: {component}")

    number = r"(?:0|[1-9][0-9]*)"
    if not re.fullmatch(rf"{number}\.{number}\.{number}", version or ""):
        raise ValueError(f"Expected {component} version MAJOR.MINOR.PATCH, got {version!r}")
    return version


def build_version(version, run, attempt, commit):
    build = run if attempt == "1" else f"{run}.{attempt}"
    return f"{version}-build.{build}-{commit[:12]}"


if __name__ == "__main__":
    print(build_version(
        application_version(sys.argv[1]),
        os.environ["GITHUB_RUN_NUMBER"],
        os.environ["GITHUB_RUN_ATTEMPT"],
        os.environ["GITHUB_SHA"],
    ))
