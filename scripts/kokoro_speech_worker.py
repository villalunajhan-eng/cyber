import argparse
import base64
from contextlib import redirect_stdout
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path


def synthesize(pipeline, numpy, soundfile, text, rhubarb_path):
    chunks = []
    for _, _, audio in pipeline(text, voice=os.environ.get("KOKORO_VOICE", "af_heart")):
        if hasattr(audio, "detach"):
            audio = audio.detach().cpu().numpy()
        samples = numpy.asarray(audio, dtype=numpy.float32).reshape(-1)
        if samples.size:
            chunks.append(samples)
    if not chunks:
        raise RuntimeError("Kokoro returned no audio.")

    audio = numpy.concatenate(chunks)
    with tempfile.TemporaryDirectory(prefix="cyberwise-speech-") as temporary_dir:
        temporary_path = Path(temporary_dir)
        audio_path = temporary_path / "speech.wav"
        dialog_path = temporary_path / "dialog.txt"
        cues_path = temporary_path / "mouth-cues.json"
        dialog_path.write_text(text, encoding="utf-8")
        soundfile.write(audio_path, audio, 24000)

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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rhubarb", required=True)
    arguments = parser.parse_args()

    try:
        with redirect_stdout(sys.stderr):
            import numpy
            import soundfile
            from kokoro import KPipeline

            pipeline = KPipeline(lang_code="a")
    except Exception as error:
        print(json.dumps({"ready": False, "error": f"Kokoro failed to initialize ({type(error).__name__})."}), flush=True)
        print(f"Kokoro initialization failed: {type(error).__name__}", file=sys.stderr, flush=True)
        return 1

    print(json.dumps({"ready": True}), flush=True)
    for line in sys.stdin:
        request = None
        try:
            request = json.loads(line)
            request_id = request.get("id")
            text = request.get("text")
            if not isinstance(text, str) or not text.strip() or len(text) > 3000:
                raise ValueError("Speech text must be between 1 and 3000 characters.")
            with redirect_stdout(sys.stderr):
                response = synthesize(pipeline, numpy, soundfile, text.strip(), arguments.rhubarb)
            response["id"] = request_id
        except Exception as error:
            response = {
                "id": request.get("id") if isinstance(request, dict) else None,
                "error": f"Speech generation failed ({type(error).__name__}).",
            }
            print(f"Kokoro request failed: {type(error).__name__}: {error}", file=sys.stderr, flush=True)
        print(json.dumps(response, separators=(",", ":")), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
