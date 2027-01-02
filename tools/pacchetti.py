# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Build both packages and run the tests against their installed contents."""

import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent


def build():
    with TemporaryDirectory() as folder:
        work = Path(folder)
        subprocess.run(["npm", "pack", "--silent", "--pack-destination", work], cwd=ROOT, check=True)
        subprocess.run(["uv", "build", "--wheel", "--out-dir", work], cwd=ROOT, check=True)
        archive, = work.glob("*.tgz")
        wheel, = work.glob("*.whl")

        (work / "package.json").write_text('{"private":true,"type":"module"}\n')
        shutil.copytree(ROOT / "test", work / "test", ignore=shutil.ignore_patterns("__pycache__"))
        subprocess.run(["npm", "install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", archive],
                       cwd=work, check=True)
        subprocess.run(["node", "--test", *sorted(work.glob("test/*.test.mjs"))], cwd=work, check=True)
        subprocess.run(["uv", "run", "--isolated", "--no-project", "--with", wheel,
                        "python", "-I", "-m", "unittest", "discover", "-s", "test"], cwd=work, check=True)

        out = ROOT / "dist"
        out.mkdir(exist_ok=True)
        for package in (archive, wheel):
            print(shutil.copyfile(package, out / package.name))


if __name__ == "__main__":
    build()
