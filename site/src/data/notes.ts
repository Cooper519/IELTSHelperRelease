/** Module：公开版本的双语编辑摘要。Flow：正式标签 → 已审核的中英文文案；缺失时只给发布入口。
 * Invariants：不渲染聚合清单原文，不包含题量、来源或本机数据。 */
export const summaries: Record<string, [string, string]> = {
  'v4.0.9': [
    '听读匹配题可重复选择同一选项，不再清空之前的答案。同一部分的不同题组各自显示选项和释义。',
    'Reusing a choice in listening or reading no longer clears an earlier answer. Each matching group now shows its own options and definitions.',
  ],
  'v4.0.8': [
    '阅读匹配题的共享选项移到题目旁，切换题目时不再误改答案。',
    'Shared options now sit beside reading questions. Switching questions no longer changes an earlier answer.',
  ],
  'v4.0.7': [
    '修复复盘表格回写、语境填空播报和听写倍速保持，按本机日期整理听写日报。',
    'Fixed review tables, gap-fill playback and dictation speed settings. Daily dictation notes now follow local dates.',
  ],
  'v4.0.6': [
    '加快记录筛选。听力匹配题支持双栏作答，漏答提示可定位题号，精听中断后可继续播放选中句。',
    'Faster history filters, split-view listening questions and clearer missing-answer prompts. Resume the selected sentence after a playback interruption.',
  ],
  'v4.0.5': [
    '修复笔记回写冲突，恢复听力答案句、盲听切换和点句连播。',
    'Resolved note conflicts and restored listening answer highlights, hidden transcripts and continuous sentence playback.',
  ],
  'v4.0.4': [
    '在线录音支持系统代理与 PAC，配合整合包安装和 Vault 快照恢复。',
    'Online audio now respects system proxy and PAC settings. Added support for bundle installs and vault snapshots.',
  ],
  'v4.0.3': [
    '改进听读机考、地图和匹配题，完善逐题复盘与两种文件夹布局的笔记回写。',
    'Improved maps, matching questions, detailed review and note export for both folder layouts.',
  ],
  'v4.0.2': [
    '优化作答和复盘交互，支持按公开地址获取并缓存录音。',
    'Refined practice and review interactions. Recordings can be fetched on demand and cached locally.',
  ],
  'v4.0.0': [
    '本机工作台支持限时整卷、恢复草稿、分科统计，以及词汇、语法和听力专项复习。',
    'The local workspace supports timed tests, draft recovery, skill breakdowns and focused vocabulary, grammar and listening review.',
  ],
  'plugin-v3.1.0': [
    '一次检查插件、引擎和题库更新。下载可取消和续传；新插件启用失败时自动恢复上一版。',
    'Check all components together, cancel or resume downloads and recover the previous plugin automatically if activation fails.',
  ],
  'plugin-v3.0.8': [
    '安装、更新和同步即时显示进度；快照下载遇到短暂断连时可重试，冲突时保留双方副本。',
    'See progress during setup, updates and sync. Snapshot downloads retry temporary interruptions and conflicts preserve both copies.',
  ],
  'plugin-v3.0.7': [
    '修复桌面端连接测试，以及跨设备恢复后无法上传新成绩的问题。',
    'Fixed the desktop connection test and uploads of new results after restoring from another device.',
  ],
  'plugin-v3.0.6': [
    '新增 Vault 快照同步、代理路由和单文件整合包导入。',
    'Added vault snapshots, proxy routing and single-file bundle imports.',
  ],
  'plugin-v3.0.5': [
    '改善首次同步和退出上传，区分正在使用和等待重载的版本。',
    'Improved initial sync and uploads on exit. The active plugin version is now distinguished from one awaiting reload.',
  ],
  'plugin-v3.0.4': [
    '修复残留的宿主锁阻止连续更新的问题，并提示哪个组件仍在使用。',
    'Fixed stale locks blocking successive updates and made it clear which component is still in use.',
  ],
  'plugin-v3.0.3': [
    '减少公开更新的接口请求，附件使用直链，并在限流时提示恢复时间。',
    'Public updates use fewer API calls and direct downloads. Rate-limit messages now include the retry time.',
  ],
  'plugin-v3.0.2': [
    '支持完整资源包安装和按需读取音频。',
    'Added full resource pack installation and on-demand audio.',
  ],
  'plugin-v3.0.0': [
    '首次设置可选目录和安装来源，多设备进度冲突时保护两端数据。',
    'Choose folders and an installation source during setup. Conflicting progress is kept on both sides.',
  ],
  'resources-v1.2.8': [
    '修正听读匹配题的选项复用规则，拆分听力题组的选项，保留原题号和计分方式。',
    'Corrected option reuse in reading and listening. Separated listening choice lists while keeping question numbers and scoring intact.',
  ],
  'resources-v1.2.7': [
    '补充写作练习和配套图表，保留听力原文中的答案高亮。',
    'Added writing prompts and charts, with answer highlighting retained in listening transcripts.',
  ],
  'resources-v1.2.6': [
    '完整资源包附带必需题图，录音与单词发音按需下载，保留既有复盘关联。',
    'The full pack includes required images. Recordings and pronunciations download on demand, with existing review links preserved.',
  ],
};
