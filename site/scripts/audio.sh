#!/usr/bin/env bash
# Module：为 Pages 构建准备隔离的离线朗读工具。
# Flow：固定版本的工具和英语声音 → 本地缓存 → 生成音频与配套字幕。
set -eu
cd "$(dirname "$0")/.."
cache=.cache/narration
python3 -m venv "$cache"
python="$cache/bin/python"
if [[ -x "$cache/Scripts/python.exe" ]]; then python="$cache/Scripts/python.exe"; fi
"$python" -m pip install --only-binary=:all: --disable-pip-version-check -q piper-tts==1.9.1
voice=en_US-ljspeech-medium.onnx
revision=58a8b9408e89ae616f72cdef2df05ebce43aa58d
for file in "$voice" "$voice.json"; do
  if [[ ! -s "$cache/$file" ]]; then
    curl --fail --silent --show-error --location --retry 3 --connect-timeout 15 \
      "https://huggingface.co/rhasspy/piper-voices/resolve/$revision/en/en_US/ljspeech/medium/$file" \
      -o "$cache/$file.part"
    mv "$cache/$file.part" "$cache/$file"
  fi
done
"$python" scripts/narrate.py "$cache/$voice"
