/** Module：机考样题的作答、判分、标记与复盘。
 * Flow：浏览器原生控件 → 当前页内的答卷 → 定位句与 Markdown 预览。
 * Invariants：不发送或持久化输入；精听播放与定位只依赖同站音轨和时间轴。 */
import { correct, letters, listening, markdown, reading, type Review } from '../data/demo';
import { text } from '../i18n';
import transcript from '../data/listening.json';
import { listeningPlayer } from './player';
import { markPassage } from './marks';

const root = document.querySelector<HTMLElement>('#demo')!;
const lang = document.documentElement.lang === 'en' ? 'en' : 'zh';
const t = text(lang);
const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
const buttons = (selector: string) => Array.from(root.querySelectorAll<HTMLButtonElement>(selector));
const tabs = buttons('[role=tab]');
const panels = Array.from(root.querySelectorAll<HTMLElement>('[role=tabpanel]'));
const fields = Array.from(root.querySelectorAll<HTMLFieldSetElement>('[data-question]'));
const jumps = buttons('[data-jump]');
const grade = get<HTMLButtonElement>('#grade');
const next = get<HTMLButtonElement>('#next');
const word = get<HTMLInputElement>('#dictation');
const check = get<HTMLButtonElement>('#check-word');
const picker = get<HTMLSelectElement>('#review-item');
const reason = get<HTMLSelectElement>('#reason');
const reflection = get<HTMLTextAreaElement>('#reflection');
const note = get<HTMLTextAreaElement>('#markdown');
const copyLabel = get('#copy-note span');
const play = listeningPlayer(get('#listening'), t);
const clearMarks = markPassage(get('#reading'), t);
const reviews = new Map<number, Review>();
const reviewLabel = t('查看复盘', 'Review');
const listeningId = reading.length;
let current = 0;
let submitted = false;
let copyTimer = 0;

/** Function：激活一项练习。In：面板标识，是否移入焦点。Out：无。
 * Side Effects：停止离开的音轨，更新键盘顺序及选中指示。 */
function showPanel(id: string, focus = false) {
  if (id !== 'listening') play.pause();
  else play.prepare();
  panels.forEach((panel, index) => {
    const active = panel.id === id;
    panel.hidden = !active;
    tabs[index].tabIndex = active ? 0 : -1;
    tabs[index].setAttribute('aria-selected', String(active));
    if (active) {
      root.style.setProperty('--tab', String(index));
      if (focus) tabs[index].focus({ preventScroll: true });
    }
  });
  if (id === 'review') showReview();
  if (focus && root.getBoundingClientRect().top < 60) root.scrollIntoView({ block: 'start' });
}
tabs.forEach((tab, index) => {
  tab.onclick = () => showPanel(tab.getAttribute('aria-controls')!);
  tab.onkeydown = event => {
    const targets: Record<string, number> = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const target = tabs[targets[event.key]];
    target.focus();
    target.click();
  };
});
get('#start-reading').onclick = () => showPanel('reading', true);

/** Function：在窄屏原文与题目之间切换。In：目标视图。Out：无。Side Effects：同步切换键与当前视图。 */
function setView(view: string) {
  get('#reading').dataset.view = view;
  for (const b of buttons('.view-switch button')) b.setAttribute('aria-pressed', String(view === b.dataset.view));
}
for (const button of buttons('[data-view]')) button.onclick = () => {
  setView(button.dataset.view!);
  if (button.classList.contains('mobile-answer')) {
    get('.view-switch [aria-pressed=true]').focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start' });
  }
};

const valueAt = (i: number) => fields[i].querySelector<HTMLInputElement>('input:checked')?.value ?? '';
const verdict = (value: string, answer: string) => !value ? t('未作答', 'Unanswered') :
  correct(value, answer) ? t('正确', 'Correct') : t('错误', 'Incorrect');

/** Function：显示已交卷的正误与证据。In：结果区、答案及原文。Out：无。Side Effects：只写纯文本。 */
function showResult(box: HTMLElement, value: string, answer: string, evidence: string) {
  box.dataset.correct = String(correct(value, answer));
  box.querySelector('strong')!.textContent = `${verdict(value, answer)} · ${t('正确答案', 'Answer')}: ${answer}`;
  box.querySelector('p')!.textContent = evidence;
  box.hidden = false;
}

/** Function：只刷新题号、当前题与证据，不重新生成原文。In：当前答卷。Out：无。
 * Side Effects：交卷前不暴露正误，未作答不计入复盘。 */
function refreshReading() {
  const values = fields.map((_, index) => valueAt(index));
  const count = values.filter(Boolean).length;
  const question = reading[current];
  let score = 0;
  fields.forEach((field, index) => {
    field.hidden = index !== current;
    field.disabled = submitted;
    const value = values[index];
    const { answer } = reading[index];
    const right = correct(value, answer);
    if (right) score++;
    const button = jumps[index];
    button.classList.toggle('answered', !!value);
    if (current === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
    const status = submitted ? verdict(value, answer) : value ? t('已答', 'Answered') : t('未答', 'Unanswered');
    button.setAttribute('aria-label', `${index + 1} ${status}`);
    button.classList.toggle('missed', submitted && !!value && !right);
    field.querySelectorAll('label').forEach((label, j) => {
      label.classList.toggle('key', submitted && letters[j] === answer);
      label.classList.toggle('wrong', submitted && !right && letters[j] === value);
    });
  });
  get('#progress').textContent = submitted
    ? `${t('答对', 'Correct')} ${score} / ${count}` +
      (count < values.length ? ` · ${t('未答', 'Skipped')} ${values.length - count}` : '')
    : `${t('已答', 'Answered')} ${count} / ${values.length}`;
  next.hidden = current === fields.length - 1 && (submitted || count === fields.length);
  next.textContent = current === fields.length - 1 ? t('找未答题', 'Unanswered') : t('下一题', 'Next');
  grade.disabled = count === 0;
  grade.textContent = submitted ? reviewLabel : t('交卷', 'Submit');
  const box = get('#reading-result');
  box.hidden = !submitted;
  if (submitted) showResult(box, values[current], question.answer, question.evidence);
  for (const line of root.querySelectorAll('[data-line]')) {
    line.classList.toggle('evidence', submitted && line.textContent === question.evidence);
  }
}
fields.forEach(field => field.onchange = refreshReading);
jumps.forEach((jump, index) => jump.onclick = () => {
  current = index;
  refreshReading();
});
next.onclick = () => {
  current = current + 1 < fields.length ? current + 1 : fields.findIndex((_, i) => !valueAt(i));
  refreshReading();
  if (next.hidden) jumps[current].focus();
};

/** Function：登记一份已提交的作答。In：题目标识、答案与证据。Out：无。Side Effects：添加独立复盘，保留其他题目的手写内容。 */
function record(id: number, item: Omit<Review, 'reason' | 'reflection'>) {
  reviews.set(id, { ...item, reason: '', reflection: '' });
  picker.add(new Option(`${item.label} · ${verdict(item.value, item.answer)}`, String(id)));
}
grade.onclick = () => {
  if (submitted) {
    picker.value = String(reviews.has(current) ? current : reading.findIndex((_, i) => reviews.has(i)));
    showPanel('review', true);
    return;
  }
  submitted = true;
  reading.forEach(({ prompt, answer, evidence, choices }, id) => {
    const value = valueAt(id);
    if (value) record(id, { label: `${t('阅读', 'Reading')} ${id + 1}`, prompt, value, answer, evidence, choices });
  });
  if (!reviews.has(current)) current = reading.findIndex((_, i) => reviews.has(i));
  picker.value = String(current);
  refreshReading();
};
word.oninput = () => check.disabled = !word.value.trim();
word.onkeydown = event => {
  if (event.key === 'Enter' && !event.isComposing) check.click();
};
check.onclick = () => {
  if (word.readOnly) {
    picker.value = String(listeningId);
    showPanel('review', true);
    return;
  }
  const value = word.value.trim();
  const evidence = transcript.find(line => line.includes(listening.answer))!;
  record(listeningId, { ...listening, label: t('精听', 'Listening'), value, evidence });
  picker.value = String(listeningId);
  word.readOnly = true;
  check.textContent = reviewLabel;
  showResult(get('#listening-result'), value, listening.answer, evidence);
  get<HTMLDetailsElement>('#transcript').open = true;
};

/** Function：切换已提交的题目。In：选中的复盘项。Out：无。Side Effects：恢复此题的笔记草稿。 */
function showReview() {
  const item = reviews.get(Number(picker.value));
  get('#review-empty').hidden = !!item;
  get('#review-sheet').hidden = !item;
  if (!item) return;
  get('#review-prompt').textContent = item.prompt;
  get('#review-outcome').textContent = `${t('我的答案', 'My answer')}: ${item.value} · ${t('正确答案', 'Answer')}: ${item.answer}`;
  get('#evidence').textContent = item.evidence;
  reason.value = item.reason;
  reflection.value = item.reflection;
  preview();
  note.scrollTop = 0;
}
/** Function：同步当前笔记。In：错因和手写想法。Out：无。Side Effects：刷新纯文本预览并撤销过期的复制提示。 */
function preview() {
  const item = reviews.get(Number(picker.value));
  if (!item) return;
  item.reason = reason.value;
  item.reflection = reflection.value;
  note.value = markdown(lang, item);
  clearNotice();
}
/** Function：重置复制操作。In：无。Out：无。Side Effects：取消定时器并恢复按钮。 */
function clearNotice() {
  window.clearTimeout(copyTimer);
  get('#copy-hint').textContent = '';
  copyLabel.textContent = t('复制 Markdown', 'Copy Markdown');
}
picker.onchange = showReview;
reason.onchange = preview;
reflection.oninput = preview;
get('#copy-note').onclick = async () => {
  const content = note.value;
  try {
    await navigator.clipboard.writeText(content);
    if (note.value !== content) return;
    clearNotice();
    copyLabel.textContent = t('已复制', 'Copied');
    copyTimer = window.setTimeout(clearNotice, 1800);
  } catch {
    if (note.value !== content) return;
    note.select();
    get('#copy-hint').textContent = t('已选中笔记，请手动复制。', 'Note selected. Copy it manually.');
  }
};

/** Function：恢复初始状态。In：无。Out：无。Side Effects：清除控件、复盘文本、标记与播放进度。 */
function reset() {
  play.reset();
  clearMarks();
  clearNotice();
  reviews.clear();
  picker.replaceChildren();
  for (const el of root.querySelectorAll<HTMLInputElement>('input[type=radio]')) el.checked = false;
  for (const el of root.querySelectorAll('#review-prompt, #review-outcome, #evidence, .result > *')) el.textContent = '';
  reflection.value = note.value = reason.value = word.value = '';
  word.readOnly = false;
  check.disabled = true;
  check.textContent = t('核对答案', 'Check answer');
  get('#listening-result').hidden = true;
  current = 0;
  submitted = false;
  setView('passage');
  showPanel('reading');
  refreshReading();
  showReview();
}
get('#reset-demo').onclick = reset;
reset();
