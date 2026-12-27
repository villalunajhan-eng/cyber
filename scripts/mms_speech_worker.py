import argparse
import base64
from contextlib import redirect_stdout
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path


MODEL_ID = os.environ.get("MMS_MODEL_ID", "facebook/mms-tts-fil")


def synthesize(model, tokenizer, numpy, torch, soundfile, text, rhubarb_path):
    inputs = tokenizer(text, return_tensors="pt")
    with torch.no_grad():
        output = model(**inputs).waveform
    samples = numpy.asarray(output.squeeze().detach().cpu().numpy(), dtype=numpy.float32).reshape(-1)
    if not samples.size:
        raise RuntimeError("Meta MMS-TTS returned no audio.")

    with tempfile.TemporaryDirectory(prefix="cyberwise-mms-") as temporary_dir:
        temporary_path = Path(temporary_dir)
        audio_path = temporary_path / "speech.wav"
        dialog_path = temporary_path / "dialog.txt"
        cues_path = temporary_path / "mouth-cues.json"
        dialog_path.write_text(text, encoding="utf-8")
        soundfile.write(audio_path, samples, model.config.sampling_rate)

        result = subprocess.run(
            [
                rhubarb_path,
                "--exportFormat",
                "json",
                "--dialogFile",
                str(dialog_path),
                "--output",
                str(cues_path),
                str(audio_path),
            ],
            capture_output=True,
            text=True,
            timeout=45,
            check=False,
        )
        if result.returncode:
            if result.stderr:
                print(result.stderr[-2000:].strip(), file=sys.stderr, flush=True)
            raise RuntimeError(f"Rhubarb exited with code {result.returncode}.")

        cues = json.loads(cues_path.read_text(encoding="utf-8")).get("mouthCues")
        if not isinstance(cues, list) or not cues:
            raise RuntimeError("Rhubarb returned no mouth cues.")
        return {
            "audio_base64": base64.b64encode(audio_path.read_bytes()).decode("ascii"),
            "audio_mime_type": "audio/wav",
            "mouth_cues": cues,
        }


def container_memory_limit_bytes():
    for memory_limit_file in (
        Path("/sys/fs/cgroup/memory.max"),
        Path("/sys/fs/cgroup/memory/memory.limit_in_bytes"),
    ):
        try:
            value = memory_limit_file.read_text(encoding="ascii").strip()
            if value.isdigit():
                limit = int(value)
                if 0 < limit < 2**60:
                    return limit
        except (OSError, ValueError):
            continue
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rhubarb", required=True)
    arguments = parser.parse_args()

    try:
        minimum_memory_mb = max(0, int(os.environ.get("MMS_MIN_MEMORY_MB", "768")))
    except ValueError:
        minimum_memory_mb = 768
    memory_limit = container_memory_limit_bytes()
    minimum_memory = minimum_memory_mb * 1024 * 1024
    if memory_limit is not None and memory_limit < minimum_memory:
        message = (
            f"Meta MMS-TTS needs at least {minimum_memory_mb} MiB of container memory; "
            f"this service has {memory_limit // (1024 * 1024)} MiB."
        )
        print(json.dumps({"ready": False, "error": message}), flush=True)
        print(message, file=sys.stderr, flush=True)
        return 1

    try:
        with redirect_stdout(sys.stderr):
            import numpy
            import soundfile
            import torch
            from transformers import VitsModel, VitsTokenizer

            tokenizer = VitsTokenizer.from_pretrained(MODEL_ID)
            model = VitsModel.from_pretrained(MODEL_ID)
            model.eval()
    except Exception as error:
        print(json.dumps({"ready": False, "error": f"MMS-TTS failed to initialize ({type(error).__name__})."}), flush=True)
        print(f"MMS-TTS initialization failed: {type(error).__name__}", file=sys.stderr, flush=True)
        return 1

    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        request = {}
        try:
            request = json.loads(line)
            request_id = request.get("id")
            text = request.get("text")
            if not isinstance(text, str) or not text.strip() or len(text) > 3000:
                raise ValueError("Speech text must be between 1 and 3000 characters.")
            with redirect_stdout(sys.stderr):
                response = synthesize(
                    model, tokenizer, numpy, torch, soundfile, text.strip(), arguments.rhubarb
                )
            response["id"] = request_id
        except Exception as error:
            response = {
                "id": request.get("id") if isinstance(request, dict) else None,
                "error": f"Speech generation failed ({type(error).__name__}).",
            }
            print(f"MMS-TTS request failed: {type(error).__name__}: {error}", file=sys.stderr, flush=True)
        print(json.dumps(response, separators=(",", ":")), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
