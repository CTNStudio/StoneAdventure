import { displayModes, getDisplayMode } from '../settings.js';

const formatValue = (v) => (Math.round(v * 2) / 2).toString();

//石心数值的显示：由 stone_heart_core 的 5 刻循环驱动。
//数值从外面传进来，避免和 core 互相 import。
export function updateStoneHeartDisplay(player, current, max) {
  const mode = getDisplayMode(player);

  //聊天栏模式的数值由 notifyStoneHeartChanged 发消息，这里不占用动作栏
  if (mode === displayModes.chat) return;
  if (max <= 0) return;

  //动作栏模式：纯文本，不经过 JSON UI
  if (mode === displayModes.actionbar) {
    player.onScreenDisplay.setActionBar(` ${formatValue(current)}/${formatValue(max)}`);
    return;
  }

  const healthPercent = Math.round(
    Math.min(1, Math.max(0, current / max)) * 50
  ) * 2;

  player.onScreenDisplay.setActionBar(`!.${healthPercent}%`);
}
