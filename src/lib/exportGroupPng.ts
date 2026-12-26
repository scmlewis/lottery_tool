import { AppMood, GroupAssignment } from '../types';

const ACCENT_HEX: Record<string, string> = {
  'border-primary': '#f0c850',
  'border-secondary-container': '#e8522e',
  'border-emerald-500': '#10b981',
  'border-blue-500': '#3b82f6',
  'border-purple-500': '#a855f7',
  'border-rose-500': '#f43f5e',
  'border-cyan-500': '#06b6d4',
  'border-amber-500': '#f59e0b',
};

/**
 * Renders a high-DPI Tactile Studio team sheet PNG via Canvas and triggers download.
 */
export function exportGroupsAsPng(
  groups: readonly GroupAssignment[],
  filename = 'teams.png',
  options: { eventTitle?: string; mood?: AppMood } = {}
): boolean {
  if (groups.length === 0 || typeof document === 'undefined') return false;
  const mood = options.mood ?? 'noir';
  const bg = mood === 'daylight' ? '#f8f5ef' : mood === 'festive' ? '#1c070a' : '#0f0f10';
  const cardBg = mood === 'daylight' ? '#ffffff' : mood === 'festive' ? '#2c0c11' : '#19191b';
  const rowBg = mood === 'daylight' ? '#f2eee6' : mood === 'festive' ? '#1f0609' : '#0b0b0c';
  const ink = mood === 'daylight' ? '#14161c' : '#fef6e8';
  const muted = mood === 'daylight' ? '#606572' : mood === 'festive' ? '#d6b092' : '#a39e93';
  const accentMain = mood === 'festive' ? '#f5c451' : '#f05236';
  const headerTitle = options.eventTitle?.trim()
    ? options.eventTitle.trim().toUpperCase()
    : 'LUCKY DRAW // TEAM ROSTER';

  const cols = groups.length === 1 ? 1 : groups.length <= 4 ? 2 : 3;
  const rows = Math.ceil(groups.length / cols);
  const pad = 40;
  const gap = 24;
  const cardW = 320;
  const maxMembers = Math.max(...groups.map((g) => g.members.length), 1);
  const cardH = 88 + maxMembers * 34;
  const headerH = 84;

  const width = pad * 2 + cols * cardW + (cols - 1) * gap;
  const height = headerH + pad + rows * cardH + (rows - 1) * gap + pad;

  const canvas = document.createElement('canvas');
  const dpr = 2;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = accentMain;
  ctx.beginPath();
  ctx.arc(pad + 6, 44, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(headerTitle, pad + 22, 52);

  const totalMembers = groups.reduce((acc, g) => acc + g.members.length, 0);
  ctx.fillStyle = muted;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${groups.length} GROUPS · ${totalMembers} MEMBERS · ${new Date().toLocaleDateString()}`,
    width - pad,
    50
  );
  ctx.textAlign = 'left';

  // Cards
  groups.forEach((group, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = pad + col * (cardW + gap);
    const y = headerH + row * (cardH + gap);
    const accent = ACCENT_HEX[group.color] ?? '#f0c850';

    // Card fill
    ctx.fillStyle = cardBg;
    ctx.strokeStyle = mood === 'daylight' ? 'rgba(20,22,28,0.12)' : 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();

    // Accent bar on left
    ctx.fillStyle = accent;
    ctx.fillRect(x, y + 10, 4, cardH - 20);

    // Group Title
    ctx.fillStyle = ink;
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    const title = group.name.length > 22 ? `${group.name.slice(0, 21)}…` : group.name;
    ctx.fillText(title, x + 20, y + 36);

    // Count badge
    ctx.fillStyle = accentMain;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${group.members.length}`, x + cardW - 18, y + 35);
    ctx.textAlign = 'left';

    // Divider
    ctx.strokeStyle = mood === 'daylight' ? 'rgba(20,22,28,0.08)' : 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 52);
    ctx.lineTo(x + cardW - 18, y + 52);
    ctx.stroke();

    // Members
    group.members.forEach((member, mIdx) => {
      const my = y + 80 + mIdx * 34;
      const isPinned = group.pinnedMembers?.includes(member);
      ctx.fillStyle = rowBg;
      ctx.beginPath();
      ctx.roundRect(x + 16, my - 18, cardW - 32, 26, 6);
      ctx.fill();

      ctx.fillStyle = isPinned ? accentMain : ink;
      ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
      const label = `${isPinned ? '★ ' : ''}${member}`;
      ctx.fillText(label.length > 30 ? `${label.slice(0, 29)}…` : label, x + 26, my - 1);
    });
  });

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
