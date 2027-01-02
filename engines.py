"""Translate public source text locally on the function CPU. No inference service."""

import hashlib, io, os, re, tempfile, zipfile
from pathlib import Path
from functools import lru_cache
import requests

models = {
    "ar": (
        "ar_en-1_0",
        "bc98cd4e27ca1cebfae9b7086b2ebc635e4dbed45e7cb5f0891cb7d22feacfad",
    ),
    "fr": (
        "fr_en-1_9",
        "3b3052fee6bb1e8e8e632a26a723eb2a2c7710dfe73ba61ffd9b83e85d4f14c1",
    ),
    "en": (
        "en_zh-1_9",
        "433e7c4f034d87fbe2353161e05f18646d7999452f801a4e1f0378522b9850ab",
    ),
}


@lru_cache(maxsize=3)
def get_model(lang):
    import ctranslate2, sentencepiece

    tag, sha = models[lang]
    root = Path(tempfile.mkdtemp(prefix="arabmt-"))
    local = Path(os.environ.get("ARGOS_DIR", "/tmp")) / (tag + ".zip")
    if local.is_file():
        data = local.read_bytes()
    else:
        r = requests.get(
            "https://argos-net.com/v1/translate-" + tag + ".argosmodel", timeout=(6, 45)
        )
        r.raise_for_status()
        data = r.content
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError("model checksum")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for n in z.namelist():
            if n.endswith("/") or not (
                "/model/" in n or n.endswith("/sentencepiece.model")
            ):
                continue
            (root / Path(n).name).write_bytes(z.read(n))
    sp = sentencepiece.SentencePieceProcessor(
        model_file=str(root / "sentencepiece.model")
    )
    translator = ctranslate2.Translator(
        str(root), device="cpu", compute_type="int8", intra_threads=2, inter_threads=1
    )
    for p in root.iterdir():
        p.unlink()
    root.rmdir()
    return sp, translator


def stage(lang, paragraphs):
    sp, engine = get_model(lang)
    spans = []
    indices = []
    for i, p in enumerate(paragraphs):
        for sentence in re.split(r"(?<=[.!?؟。])\s+", p):
            tokens = sp.encode(sentence, out_type=str)
            while tokens:
                end = min(len(tokens), 145)
                if end < len(tokens):
                    end = next(
                        (j for j in range(end, 90, -1) if tokens[j].startswith("▁")),
                        end,
                    )
                indices.append(i)
                spans.append(tokens[:end])
                tokens = tokens[end:]
    results = engine.translate_batch(
        spans,
        beam_size=1,
        max_batch_size=12,
        max_decoding_length=320,
        repetition_penalty=1.05,
    )
    out = [[] for _ in paragraphs]
    for i, r in zip(indices, results, strict=True):
        pieces = r.hypotheses[0]
        if len(pieces) >= 320:
            raise ValueError("output length")
        text = "".join(pieces).replace("▁", " ").strip()
        if not text:
            raise ValueError("missing translation")
        out[i].append(text)
    return [" ".join(a) for a in out]


def translate(lang, paragraphs):
    if lang != "en":
        paragraphs = stage(lang, paragraphs)
    return stage("en", paragraphs)
