/** Module：精听播放与句子定位。Flow：原生音频与 WebVTT → 激活当前句、按句重听和错误反馈。 */
type Translate = (zh: string, en: string) => string;

/** Function：绑定精听区。In：面板与双语函数。Out：加载、暂停和复位操作。
 * Side Effects：用户开始精听后才加载音频；播放失败仍能读原文。 */
export function listeningPlayer(panel: HTMLElement, t: Translate) {
  const audio = panel.querySelector('audio')!;
  const track = panel.querySelector('track')!;
  const details = panel.querySelector('details')!;
  const lines = details.querySelectorAll('button');
  const error = panel.querySelector<HTMLElement>('#audio-error')!;
  const unavailable = t('音频暂时无法播放，请重试或查看原文。', 'Audio unavailable. Retry or read the transcript.');
  const noCues = t('逐句定位暂时不可用，可使用播放器进度条。', 'Sentence timing unavailable. Use the audio controls.');

  /** Function：按播放器实际时间点亮当前句。In：字幕轨道状态。Out：无。Side Effects：结束时取消高亮。 */
  function follow() {
    const cue = audio.ended || (audio.paused && !audio.currentTime) ? null : track.track.activeCues?.[0];
    lines.forEach((line, index) => {
      if (cue?.id === String(index)) line.setAttribute('aria-current', 'true');
      else line.removeAttribute('aria-current');
    });
  }
  /** Function：从指定句或起点重播。In：起始秒数。Out：播放尝试完成。
   * Errors / Side Effects：浏览器拒绝时给出替代操作，不把切换面板造成的暂停当成失败。 */
  async function replay(time: number) {
    try {
      if (audio.error) audio.load();
      audio.currentTime = time;
      await audio.play();
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) error.textContent = unavailable;
    }
  }
  /** Function：连接原文和时间轴。In：媒体元数据与字幕就绪状态。Out：无。Side Effects：只启用已能准确定位的句子。 */
  function connect() {
    error.textContent = audio.error ? unavailable : track.readyState === 3 ? noCues : '';
    lines.forEach((line, index) => {
      const cue = track.track.cues?.[index];
      line.disabled = !cue || audio.readyState < 1 || !!audio.error;
      if (cue) line.onclick = () => replay(cue.startTime);
    });
    follow();
  }
  track.track.mode = 'hidden';
  track.oncuechange = audio.onended = audio.onplaying = follow;
  track.onload = track.onerror = audio.onloadedmetadata = audio.onerror = connect;
  panel.querySelector<HTMLButtonElement>('#replay')!.onclick = () => replay(0);
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); });
  return {
    prepare() {
      audio.preload = 'metadata';
      connect();
    },
    pause() { audio.pause(); },
    reset() {
      audio.pause();
      if (audio.readyState) audio.currentTime = 0;
      details.open = false;
      error.textContent = '';
      follow();
    },
  };
}
