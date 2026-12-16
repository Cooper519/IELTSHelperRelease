/** Module：官网原创练习和单题复盘。
 * Flow：固定题面与本次作答 → 核对证据 → 可复制的 Markdown。
 * Invariants：不连接学习库，不保存访问者输入，不将未答题判为用户错误。 */
import { text, type Lang } from '../i18n.ts';

export const passage = [
  ['Each autumn, young seabirds leave their nests on the cliffs above Port Ellis.',
    'They usually head for the open sea, but on cloudy nights some fly straight into town.'],
  ['Volunteers suspected that the bright lights along the harbour were confusing the birds.',
    'For two weeks, they fitted metal shades to the lamps so that the light fell only on the pavement.'],
  ['The paths stayed bright enough for people to walk safely.',
    'Yet the volunteers found half as many lost birds in town as they had the previous autumn.',
    'They plan to repeat the trial next year to see whether the weather also played a part.'],
];

export const reading = [
  {
    prompt: 'Why did the volunteers change the harbour lights?',
    choices: ['To save electricity in town', 'To help young birds find their way',
      'To make the paths safer for walkers', 'To attract more birds to the cliffs'],
    answer: 'B', evidence: passage[1][0],
  },
  {
    prompt: 'What did the metal shades do?',
    choices: ['They changed the colour of the lamps.', 'They switched the lights off at midnight.',
      'They directed the light downwards.', 'They made the cliffs easier to see.'],
    answer: 'C', evidence: passage[1][1],
  },
  {
    prompt: 'Why will the volunteers repeat the trial?',
    choices: ['To check the effect of the weather', 'To test a different type of lamp',
      'To count nests on the cliffs', 'To compare two different towns'],
    answer: 'A', evidence: passage[2][2],
  },
];
export const listening = {
  prompt: 'Meet the guide outside the ______ at 7:30 pm.',
  answer: 'lighthouse',
};
export const letters = ['A', 'B', 'C', 'D'];

/** Function：按单词或选项核对答卷。In：用户作答、标准答案。Out：空白与大小写不影响匹配，空答案不匹配。 */
export function correct(value: string, answer: string) {
  return value.trim().toLowerCase() === answer.toLowerCase();
}

export interface Review {
  label: string;
  prompt: string;
  value: string;
  answer: string;
  evidence: string;
  reason: string;
  reflection: string;
  choices?: string[];
}

/** Function：将当前题的真实答案和想法整理为笔记正文。In：界面语言、已交卷的一题。Out：纯文本 Markdown，不生成文件。 */
export function markdown(lang: Lang, item: Review) {
  const t = text(lang);
  const answerText = (key: string) => item.choices ? `${key}. ${item.choices[letters.indexOf(key)]}` : key;
  return [
    `# ${item.label}`, '', item.prompt, '',
    `- ${t('我的答案', 'My answer')}: ${answerText(item.value)}`,
    `- ${t('正确答案', 'Correct answer')}: ${answerText(item.answer)}`,
    '', `## ${t('定位句', 'Evidence')}`, `> ${item.evidence}`,
    '', `## ${t('个人复盘', 'My review')}`,
    ...(item.reason ? [`${t('错因', 'Reason')}: ${item.reason}`, ''] : []),
    item.reflection.trim(),
  ].join('\n');
}
