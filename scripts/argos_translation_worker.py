import json
import sys


def emit(value):
    sys.stdout.write(json.dumps(value, ensure_ascii=False) + "\n")
    sys.stdout.flush()


try:
    from argostranslate import translate

    source = translate.get_language_from_code("en")
    target = translate.get_language_from_code("tl")
    if source is None or target is None:
        raise RuntimeError("English-to-Tagalog model is missing from the server image.")
    route = source.get_translation(target)
    if route is None:
        raise RuntimeError("English-to-Tagalog model is not installed on the server.")
except Exception as error:
    emit({"ready": False, "error": str(error)})
    sys.exit(1)

emit({"ready": True})
for line in sys.stdin:
    request = {}
    try:
        request = json.loads(line)
        text = str(request.get("text", ""))
        if not text.strip():
            raise ValueError("Translation text is empty.")
        emit({"id": request.get("id"), "translation": route.translate(text)})
    except Exception as error:
        emit({"id": request.get("id") if isinstance(request, dict) else None, "error": str(error)})
