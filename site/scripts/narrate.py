"""Module：只在制作官网素材时把原创通知朗读为音轨。
Flow：固定的英文脚本与本地语音模型 → 分句合成 → 同一批采样的 WAV 和 WebVTT。
Invariants：模型与工具留在构建环境，只将公开的短音频和时间轴交给 Pages。
"""
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
import wave

from piper_tts import PiperVoice, SynthesisConfig


def stamp(samples: int, rate: int) -> str:
    """Function：将短音频采样位置换算成字幕时间。In：帧数、采样率。Out：WebVTT 时间。"""
    seconds, millis = divmod(round(samples * 1000 / rate), 1000)
    return f"00:00:{seconds:02}.{millis:03}"


def narrate(model: Path) -> None:
    """Function：制作精听素材。In：语音模型路径。Out：无。
    Errors / Side Effects：写入忽略的静态资源目录；合成失败、空句或时长越界时终止构建。
    """
    site = Path(__file__).resolve().parents[1]
    lines = json.loads((site / 'src/data/listening.json').read_text(encoding='utf-8'))
    voice = PiperVoice.load(model)
    rate = voice.config.sample_rate
    config = SynthesisConfig(length_scale=1.16, noise_scale=0.35, noise_w_scale=0.0, volume=0.92)
    captions = ['WEBVTT', '']
    audio = bytearray()
    for index, line in enumerate(lines):
        start = stamp(len(audio) // 2, rate)
        pcm = b''.join(chunk.audio_int16_bytes for chunk in voice.synthesize(line, syn_config=config))
        if len(pcm) < rate or not any(pcm):
            raise ValueError('合成句子缺失')
        audio.extend(pcm)
        audio.extend(bytes(round(rate * 0.32) * 2))
        end = stamp(len(audio) // 2, rate)
        captions.extend([str(index), f'{start} --> {end}', line, ''])
    duration = len(audio) / (2 * rate)
    if not 15 <= duration <= 25:
        raise ValueError(f'精听素材时长超出目标范围：{duration:.2f} 秒')
    target = site / 'public'
    with wave.open(str(target / 'harbour.wav'), 'wb') as output:
        output.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        output.writeframes(audio)
    (target / 'harbour.vtt').write_text('\n'.join(captions), encoding='utf-8')
    print(datetime.now(timezone.utc).isoformat(), f'生成精听素材：{len(lines)} 句，{duration:.2f} 秒')


if __name__ == '__main__':
    narrate(Path(sys.argv[1]))
