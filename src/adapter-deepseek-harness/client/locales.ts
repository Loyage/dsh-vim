/** `vim` namespace dictionaries: indicator chrome and command feedback. */

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'indicator.normal': '普通模式',
  'indicator.insert': '插入模式',
  'indicator.command': '命令',
  'indicator.disabled': 'VIM 已停用',
  'cursor.user': '用户',
  'cursor.assistant': '助手',
  'cursor.tool': '工具',
  'cursor.row': '行',
  'command.unknown': '未知命令：{command}',
  'command.vimOn': 'vim 已启用',
  'command.vimOff': 'vim 已停用',
  'command.themeApplied': '主题：{theme}',
  'command.themeUnknown': '未知主题：{theme}',
  'command.help': 'Vim 键位：j/k 移动 · h/l 折叠工具行 · i/a/A/o 聚焦输入框 · yy 复制当前行 · Enter 激活 · gg/G 首/尾 · Ctrl+d/u 半页滚动 · zz/zt/zb 光标居中/置顶/置底 · : side | details | theme <名称> | vim on|off | help',
  'command.helpBody': 'j/k 移动 · h/l 折叠工具行 · i/a/A/o 聚焦输入框 · yy 复制当前行 · Enter 激活 · gg/G 首/尾 · Ctrl+d/u 半页 · zz/zt/zb 居中/置顶/置底 · : side | details | theme <名称> | vim on|off | help',
  'command.noop': '这里没有可操作的内容',
} satisfies Record<string, string>

/** The vim namespace key union. */
export type VimKey = keyof typeof zh

/** English dictionary, checked complete against the zh key set. */
export const en = {
  'indicator.normal': 'NORMAL',
  'indicator.insert': 'INSERT',
  'indicator.command': 'COMMAND',
  'indicator.disabled': 'VIM OFF',
  'cursor.user': 'user',
  'cursor.assistant': 'assistant',
  'cursor.tool': 'tool',
  'cursor.row': 'row',
  'command.unknown': 'Unknown command: {command}',
  'command.vimOn': 'vim enabled',
  'command.vimOff': 'vim disabled',
  'command.themeApplied': 'theme: {theme}',
  'command.themeUnknown': 'unknown theme: {theme}',
  'command.help': 'Vim keys: j/k move, h/l fold tool rows, i/a/A/o focus composer, yy copy row, Enter activate, gg/G first/last, Ctrl+d/u page, zz/zt/zb scroll cursor, : side | details | theme <name> | vim on|off | help',
  'command.helpBody': 'j/k move · h/l fold tool rows · i/a/A/o focus composer · yy copy row · Enter activate · gg/G first/last · Ctrl+d/u half-page · zz/zt/zb center/top/bottom · : side | details | theme <name> | vim on|off | help',
  'command.noop': 'nothing to do here',
} satisfies Record<VimKey, string>

/** Dictionary namespace owned by this plugin. */
export const NS = 'vim'
