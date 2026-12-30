"""Fetch pinned public TinyASR artifacts once; local inference needs no Hugging Face token."""
from hashlib import file_digest, sha256
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1] / "public/tinyasr"
HF_REVISION = "0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239"
WASM_REVISION = "c2e03f26442ab2e4b9e14c3919a85eede2f86d84"
HF_BASE = f"https://huggingface.co/TelegramMessenger/TinyASR/resolve/{HF_REVISION}/models/"
ARTIFACTS = {
    "tinyasr.wasm": (
        f"https://raw.githubusercontent.com/dkaraush/tinyasr/{WASM_REVISION}/web/tinyasr.wasm",
        "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7",
    ),
    "en-ru-uk.tzf.gz": (HF_BASE + "en-ru-uk.tzf.gz",
        "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53"),
    "am.tzf.gz": (
        HF_BASE + "am.tzf.gz",
        "51a75b6df8bdc1b1d220015c5a9849499dfe63b8e1c59b7e9d4fa5777f6bb827",
    ),
    "tinylid.bin.gz": (
        HF_BASE + "tinylid.bin.gz",
        "40237963d6012b31ac8a62a3efe887f0a1a1a07ed6dd99bf0b3e48b739029876",
    ),
    "silero_vad.onnx.gz": (HF_BASE + "silero_vad.onnx.gz",
        "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"),
}


def digest(path: Path) -> str:
    with path.open("rb") as handle:
        return file_digest(handle, "sha256").hexdigest()


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    for name, (url, expected) in ARTIFACTS.items():
        path = ROOT / name
        if path.is_file() and digest(path) == expected:
            print(f"Verified {name}", flush=True)
            continue
        partial = path.with_suffix(path.suffix + ".part")
        print(f"Downloading {name} ...", flush=True)
        try:
            size = 0
            checksum = sha256()
            with urlopen(url, timeout=120) as response, partial.open("wb") as destination:
                while chunk := response.read(1024 * 1024):
                    size += len(chunk)
                    if size > 60 * 1024 * 1024:
                        raise ValueError(f"Unexpectedly large artifact: {name}")
                    checksum.update(chunk)
                    destination.write(chunk)
            if checksum.hexdigest() != expected:
                raise ValueError(f"SHA-256 mismatch: {name}")
            partial.replace(path)
        finally:
            partial.unlink(missing_ok=True)
    print("TinyASR prepared. No login required.", flush=True)


if __name__ == "__main__":
    main()
