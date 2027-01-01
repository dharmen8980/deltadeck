"""install.sh against a fake release folder (file:// URLs, no network): option parsing, platform
refusals, SHA256SUMS verification before anything is installed, the Linux install and uninstall,
temp cleanup. `uname` is faked on PATH so the Linux path runs on any host (no hdiutil needed)."""

import hashlib
import os
import shutil
import subprocess
from pathlib import Path

import pytest

INSTALL_SH = Path(__file__).resolve().parents[3] / "install.sh"
ASSET = "deltadeck-9.9.9-linux-x86_64.AppImage"

pytestmark = pytest.mark.skipif(not (shutil.which("bash") and shutil.which("curl")), reason="needs bash and curl")


def _fake_uname(bin_dir: Path, os_name: str, machine: str) -> None:
    bin_dir.mkdir(parents=True, exist_ok=True)
    uname = bin_dir / "uname"
    uname.write_text(f'#!/bin/sh\ncase "$1" in -s) echo {os_name} ;; -m) echo {machine} ;; *) echo {os_name} ;; esac\n')
    uname.chmod(0o755)


def _release(tmp_path: Path, sums: str | None = None, payload: bytes = b"#!/bin/sh\nexit 1\n") -> Path:
    """A release folder holding the AppImage (a script that fails --appimage-extract) and SHA256SUMS.txt."""
    rel = tmp_path / "release"
    rel.mkdir()
    (rel / ASSET).write_bytes(payload)
    if sums is None:
        sums = f"{hashlib.sha256(payload).hexdigest()}  {ASSET}\n"
    (rel / "SHA256SUMS.txt").write_text(f"{'0' * 64}  deltadeck-9.9.9-mac-arm64.dmg\n" + sums)
    return rel


def run(tmp_path: Path, *args: str, os_name="Linux", machine="x86_64", release: Path | None = None):
    fake_bin, home, tmpdir = tmp_path / "fakebin", tmp_path / "home", tmp_path / "tmp"
    home.mkdir(exist_ok=True)
    tmpdir.mkdir(exist_ok=True)
    _fake_uname(fake_bin, os_name, machine)
    env = {
        "PATH": f"{fake_bin}{os.pathsep}{os.environ.get('PATH', '')}",
        "HOME": str(home),
        "TMPDIR": str(tmpdir),
        "DELTADECK_PREFIX": str(tmp_path / "prefix"),
        "DELTADECK_NO_OPEN": "1",
    }
    if release is not None:
        env["DELTADECK_RELEASE_BASE"] = release.as_uri() + "/"
    return subprocess.run(["bash", str(INSTALL_SH), *args], check=False, env=env, capture_output=True, text=True, timeout=60)


def test_help_and_bad_options(tmp_path):
    r = run(tmp_path, "--help")
    assert r.returncode == 0 and "Usage:" in r.stdout and "--uninstall" in r.stdout
    assert run(tmp_path, "-h").returncode == 0
    r = run(tmp_path, "--bogus")
    assert r.returncode != 0 and "unknown option: --bogus" in r.stderr
    r = run(tmp_path, "--version")
    assert r.returncode != 0 and "--version needs a tag" in r.stderr


def test_unsupported_platforms_refused(tmp_path):
    rel = _release(tmp_path)
    r = run(tmp_path, os_name="MINGW64_NT-10.0", release=rel)
    assert r.returncode != 0 and "Windows is not supported" in r.stderr
    r = run(tmp_path, machine="aarch64", release=rel)
    assert r.returncode != 0 and "no Linux build for aarch64" in r.stderr
    r = run(tmp_path, os_name="FreeBSD", release=rel)
    assert r.returncode != 0 and "unsupported OS: FreeBSD" in r.stderr
    assert not (tmp_path / "prefix").exists()


def test_verified_download_installs(tmp_path):
    payload = b"#!/bin/sh\nexit 1\n# build 42\n"
    rel = _release(tmp_path, payload=payload)
    r = run(tmp_path, release=rel)
    assert r.returncode == 0, r.stderr
    assert "Checksum OK" in r.stdout
    installed = tmp_path / "prefix" / "bin" / "deltadeck"
    assert installed.read_bytes() == payload and os.access(installed, os.X_OK)
    entry = (tmp_path / "prefix" / "share" / "applications" / "deltadeck.desktop").read_text()
    assert f'Exec="{installed}" %U' in entry and "StartupWMClass=deltadeck" in entry
    assert os.listdir(tmp_path / "tmp") == []  # EXIT trap removed the download dir


def test_binary_mode_checksum_line_accepted(tmp_path):
    payload = b"#!/bin/sh\nexit 1\n"
    rel = _release(tmp_path, sums=f"{hashlib.sha256(payload).hexdigest()} *{ASSET}\n", payload=payload)
    r = run(tmp_path, release=rel)
    assert r.returncode == 0, r.stderr
    assert (tmp_path / "prefix" / "bin" / "deltadeck").read_bytes() == payload


def test_checksum_mismatch_installs_nothing(tmp_path):
    rel = _release(tmp_path, sums=f"{'a' * 64}  {ASSET}\n")
    r = run(tmp_path, release=rel)
    assert r.returncode != 0
    assert "checksum mismatch" in r.stderr and "Nothing was installed" in r.stderr
    assert "Checksum OK" not in r.stdout
    assert not (tmp_path / "prefix").exists()
    assert os.listdir(tmp_path / "tmp") == []


def test_missing_sums_or_asset_aborts(tmp_path):
    rel = _release(tmp_path)
    (rel / "SHA256SUMS.txt").unlink()
    r = run(tmp_path, release=rel)
    assert r.returncode != 0 and "no published release found" in r.stderr
    shutil.rmtree(rel)
    rel = _release(tmp_path, sums="")  # only the mac line: nothing for this platform
    r = run(tmp_path, release=rel)
    assert r.returncode != 0 and "this release has no deltadeck-*-linux-x86_64.AppImage" in r.stderr
    assert not (tmp_path / "prefix").exists()


def test_uninstall_keeps_user_data(tmp_path):
    rel = _release(tmp_path)
    assert run(tmp_path, release=rel).returncode == 0
    data = tmp_path / "home" / ".config" / "DeltaDeck"
    data.mkdir(parents=True)
    (data / "settings.json").write_text("{}")
    r = run(tmp_path, "--uninstall")
    assert r.returncode == 0, r.stderr
    assert not (tmp_path / "prefix" / "bin" / "deltadeck").exists()
    assert not (tmp_path / "prefix" / "share" / "applications" / "deltadeck.desktop").exists()
    assert (data / "settings.json").exists() and "data are kept in ~/.config/DeltaDeck" in r.stdout
    r = run(tmp_path, "--uninstall")
    assert r.returncode == 0 and "is not installed under" in r.stdout
