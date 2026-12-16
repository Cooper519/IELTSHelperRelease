/** Module：样题与笔记回归。Flow：原创题面、模拟答案 → 判分和笔记正文 → 验证对应关系。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { correct, letters, listening, markdown, passage, reading } from '../src/data/demo.ts';

test('每道阅读题有唯一定位句，只有正确选项命中', () => {
  for (const item of reading) {
    assert.equal(passage.flat().filter(s => s === item.evidence).length, 1);
    assert.equal(item.choices.length, letters.length);
    assert.deepEqual(letters.filter(key => correct(key, item.answer)), [item.answer]);
  }
});

test('精听答案在通知中只出现一次，允许大小写和首尾空格，不接受部分拼写', () => {
  const lines: string[] = JSON.parse(readFileSync('src/data/listening.json', 'utf8'));
  assert.equal(lines.filter(line => line.includes(listening.answer)).length, 1);
  assert.ok(correct('  LIGHTHOUSE ', listening.answer));
  assert.ok(!correct('light', listening.answer));
  assert.ok(!correct('', listening.answer));
});

test('复盘区区分作答与正确答案，没有错因时不添加虚构内容', () => {
  const sample = { ...reading[0], label: 'Reading 1', value: 'C', reason: '', reflection: '' };
  const note = markdown('en', sample);
  assert.ok(note.includes(`My answer: C. ${sample.choices[2]}`));
  assert.ok(note.includes(`Correct answer: B. ${sample.choices[1]}`));
  assert.ok(note.includes(sample.evidence));
  assert.doesNotMatch(note, /Reason:|\p{Script=Han}/u);
  const edited = markdown('zh', { ...sample, reason: '审题', reflection: '先看清问题。' });
  assert.ok(edited.includes('错因: 审题') && edited.endsWith('先看清问题。'));
});
