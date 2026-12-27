import json
import sys


def emit(value):
    sys.stdout.write(json.dumps(value, ensure_ascii=False) + "\n")
    sys.stdout.flush()


try:
    from argostranslate import package, settings, translate

    packages = package.get_installed_packages()
    pairs = [(item.from_code, item.to_code) for item in packages]
    if ("en", "tl") not in pairs:
        raise RuntimeError(
            f"English-to-Tagalog model is not installed; "
            f"package_dirs={settings.package_dirs}, installed_pairs={pairs}"
        )
    source = translate.get_language_from_code("en")
    target = translate.get_language_from_code("tl")
    if source is None or target is None:
        raise RuntimeError(f"Argos did not load installed languages; installed_pairs={pairs}")
    route = source.get_translation(target)
    if route is None:
        raise RuntimeError(
            f"Argos lists installed_pairs={pairs}, but did not load an en->tl route; "
            f"package_dirs={settings.package_dirs}, model_provider={settings.model_provider}, "
            f"chunk_type={settings.chunk_type}"
        )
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
