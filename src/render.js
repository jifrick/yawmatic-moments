import { dateLabel, timeLabel, validAgenda } from './model.mjs';

const FONT = '"Syne", "DM Sans", sans-serif';
const BODY = '"DM Sans", sans-serif';
const INK = '#171718';
const CREAM = '#f6f2eb';
const WHITE = '#ffffff';

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return canvas;
}

function rounded(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

function cover(ctx, image, x, y, w, h, radius = 0) {
  if (!image) return;
  const sw = image.naturalWidth, sh = image.naturalHeight;
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale, dh = sh * scale;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function textLines(ctx, text, maxWidth, maxLines = Infinity) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? current + ' ' + word : word;
    if (ctx.measureText(candidate).width <= maxWidth) { current = candidate; continue; }
    if (current) { lines.push(current); current = ''; }
    if (ctx.measureText(word).width <= maxWidth) { current = word; continue; }
    let segment = '';
    for (const char of Array.from(word)) {
      if (ctx.measureText(segment + char).width > maxWidth && segment) { lines.push(segment); segment = char; }
      else segment += char;
    }
    current = segment;
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    while (ctx.measureText(clipped[maxLines - 1] + '…').width > maxWidth) clipped[maxLines - 1] = clipped[maxLines - 1].slice(0, -1);
    clipped[maxLines - 1] += '…';
    return clipped;
  }
  return lines;
}

function paragraph(ctx, value, x, y, maxWidth, size, lineHeight, maxLines, color = INK, weight = 500) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${BODY}`;
  const lines = textLines(ctx, value, maxWidth, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

function headline(ctx, value, x, y, maxWidth, maxHeight, color, maxSize = 108) {
  const words = value?.trim() || 'Your event title';
  let size = maxSize, lines = [];
  while (size >= 48) {
    ctx.font = `800 ${size}px ${FONT}`;
    lines = textLines(ctx, words, maxWidth, 5);
    if (lines.length * size * 1.06 <= maxHeight && lines.length <= 4) break;
    size -= 4;
  }
  ctx.fillStyle = color; ctx.font = `800 ${size}px ${FONT}`;
  const lineHeight = size * 1.06;
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return y + lines.length * lineHeight;
}

function label(ctx, value, x, y, color, size = 22) {
  ctx.fillStyle = color; ctx.font = `800 ${size}px ${BODY}`;
  ctx.fillText(value.toUpperCase(), x, y);
}

function logo(ctx, image, x, y, maxW = 130, maxH = 75) {
  if (!image) return;
  const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  ctx.drawImage(image, x - w, y, w, h);
}

function place(state) {
  return state.locationType === 'online' ? 'Online event' : (state.venue || 'Venue to be announced');
}

function dateTime(state) {
  const date = dateLabel(state.date, { day: 'numeric', month: 'long', year: 'numeric' });
  const time = timeLabel(state.startTime);
  return `${date} · ${time}${state.endTime ? '–' + timeLabel(state.endTime) : ''}${state.timezone ? ' · ' + state.timezone : ''}`;
}

function linkLabel(state) {
  if (state.locationType !== 'online' || !state.onlineLink) return '';
  try { const url = new URL(state.onlineLink); return url.host + url.pathname + url.search; }
  catch { return state.onlineLink; }
}

export function renderPoster(canvas, state, assets = {}, format = 'post') {
  const sizes = { post: [1080, 1350], story: [1080, 1920], a4: [1240, 1754] };
  const [width, height] = sizes[format] || sizes.post;
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const scale = width / 1080, H = height / scale;
  ctx.scale(scale, scale);
  const night = state.template === 'night';
  const frame = state.template === 'frame';
  const accent = state.accent || '#ff5a1f';
  const foreground = night ? WHITE : INK;
  ctx.fillStyle = night ? '#101012' : CREAM; ctx.fillRect(0, 0, 1080, H);

  if (night) {
    if (assets.photo) {
      cover(ctx, assets.photo, 0, 0, 1080, H * .66);
      const gradient = ctx.createLinearGradient(0, H * .18, 0, H * .72);
      gradient.addColorStop(0, '#10101255'); gradient.addColorStop(1, '#101012');
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, H * .72);
    } else {
      ctx.fillStyle = accent; ctx.globalAlpha = .16;
      ctx.beginPath(); ctx.arc(840, H * .32, 310, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = accent; ctx.fillRect(72, 72, 58, 7);
  } else if (frame) {
    rounded(ctx, 45, 48, 990, H - 96, 5, '#1b1b1d');
    if (assets.photo) cover(ctx, assets.photo, 62, 65, 956, H * .49, 3);
    else {
      ctx.fillStyle = accent; ctx.globalAlpha = .26;
      ctx.fillRect(62, 65, 956, H * .49); ctx.globalAlpha = 1;
    }
    const fade = ctx.createLinearGradient(0, H * .22, 0, H * .58);
    fade.addColorStop(0, '#1b1b1d00'); fade.addColorStop(1, '#1b1b1d');
    ctx.fillStyle = fade; ctx.fillRect(62, H * .22, 956, H * .37);
  } else {
    ctx.fillStyle = accent; ctx.fillRect(0, 0, 17, H);
    ctx.strokeStyle = '#d5d0c9'; ctx.lineWidth = 2;
    ctx.strokeRect(60, 60, 960, H - 120);
  }

  const x = frame ? 96 : 82;
  const infoColor = frame ? WHITE : foreground;
  const topColor = frame ? WHITE : foreground;
  if (frame) {
    label(ctx, state.category || 'Event', x, 125, '#fff', 21);
    logo(ctx, assets.logo, 980, 88);
  } else {
    label(ctx, state.category || 'Event', x, 125, accent);
    logo(ctx, assets.logo, 994, 78);
  }
  const headY = frame ? H * .56 : 234;
  const titleEnd = headline(ctx, state.title, x, headY, 900, frame ? H * .22 : Math.min(340, H * .28), topColor, frame ? 88 : 108);
  if (!frame && state.description) paragraph(ctx, state.description, x, titleEnd + 17, 850, 31, 42, 2, night ? '#e2ddda' : '#4b4643');

  if (!frame) {
    const photoY = Math.max(H * .51, titleEnd + (state.description ? 105 : 30));
    const photoH = Math.max(110, H - 360 - photoY);
    if (assets.photo && photoH > 120) cover(ctx, assets.photo, x, photoY, 916, photoH, 5);
    else if (photoH > 120) {
      ctx.fillStyle = night ? '#252326' : '#e8e2da'; ctx.fillRect(x, photoY, 916, photoH);
      ctx.strokeStyle = accent; ctx.globalAlpha = .55; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + 700, photoY + photoH / 2, photoH * .42, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      label(ctx, 'A MOMENT TO REMEMBER', x + 32, photoY + photoH - 40, night ? '#bbb4b1' : '#817870', 17);
    }
  }

  const bottom = H - (frame ? 128 : 112);
  const blockY = frame ? H * .79 : H - 300;
  ctx.strokeStyle = night || frame ? '#ffffff50' : '#aaa39b';
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, blockY - 40); ctx.lineTo(1000, blockY - 40); ctx.stroke();
  label(ctx, 'WHEN', x, blockY, accent, 17);
  paragraph(ctx, dateTime(state), x, blockY + 42, 900, 34, 42, 2, infoColor, 700);
  label(ctx, 'WHERE', x, blockY + 120, accent, 17);
  paragraph(ctx, place(state), x, blockY + 162, 900, 32, 40, 2, infoColor, 700);
  const extra = linkLabel(state) || state.locationNote;
  if (extra) paragraph(ctx, extra, x, blockY + 210, 900, 22, 28, 1, night || frame ? '#bab4b0' : '#6e6761');
  ctx.fillStyle = accent; ctx.fillRect(x, bottom, 90, 5);
  label(ctx, state.callToAction || 'Join us', x, bottom + 47, infoColor, 21);
  ctx.font = `700 19px ${BODY}`; ctx.textAlign = 'right'; ctx.fillStyle = night || frame ? '#ffffffa8' : '#7e7770';
  ctx.fillText('MADE WITH YAWMATIC MOMENTS', 997, bottom + 47); ctx.textAlign = 'left';
  return canvas;
}

export function renderAgendaPages(state, assets = {}) {
  const rows = validAgenda(state);
  const pages = [];
  let canvas, ctx, y, rowNumber;
  function page() {
    canvas = canvasOf(1240, 1754); ctx = canvas.getContext('2d');
    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, 1240, 1754);
    ctx.fillStyle = state.accent; ctx.fillRect(0, 0, 1240, 15);
    label(ctx, state.category || 'Event', 86, 94, state.accent, 20);
    logo(ctx, assets.logo, 1150, 60, 130, 70);
    ctx.fillStyle = INK; ctx.font = `800 62px ${FONT}`;
    const title = textLines(ctx, state.title || 'Your event', 1050, 2);
    title.forEach((line, i) => ctx.fillText(line, 86, 182 + i * 70));
    y = title.length > 1 ? 345 : 280;
    paragraph(ctx, `${dateTime(state)}  ·  ${place(state)}`, 86, y, 1060, 26, 36, 2, '#514d48', 700);
    y += 65;
    if (state.description) {
      y = paragraph(ctx, state.description, 86, y, 1060, 25, 35, 2, '#514d48') + 20;
    }
    if (linkLabel(state)) {
      y = paragraph(ctx, `JOIN: ${linkLabel(state)}`, 86, y, 1060, 22, 30, 2, '#514d48') + 20;
    } else if (state.locationNote) {
      y = paragraph(ctx, state.locationNote, 86, y, 1060, 22, 30, 2, '#514d48') + 20;
    }
    ctx.strokeStyle = '#c9c1b7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(86, y); ctx.lineTo(1154, y); ctx.stroke();
    y += 61;
    label(ctx, 'THE AGENDA', 86, y, state.accent, 22);
    y += 65;
    pages.push(canvas);
  }
  page();
  if (!rows.length) {
    paragraph(ctx, 'The schedule will be shared soon.', 86, y + 30, 1000, 32, 45, 2, '#58524d');
  } else {
    rows.forEach((row, index) => {
      ctx.font = `700 31px ${BODY}`;
      const titleLines = textLines(ctx, row.title, 760, 3);
      ctx.font = `500 23px ${BODY}`;
      const noteLines = row.note ? textLines(ctx, row.note, 760, 3) : [];
      const height = Math.max(116, 34 + titleLines.length * 42 + noteLines.length * 34);
      if (y + height > 1580) page();
      ctx.fillStyle = state.accent; ctx.font = `800 23px ${BODY}`; ctx.fillText(timeLabel(row.time), 86, y + 5);
      ctx.fillStyle = '#aba39a'; ctx.font = `700 20px ${BODY}`; ctx.fillText(String(index + 1).padStart(2, '0'), 305, y + 5);
      ctx.fillStyle = INK; ctx.font = `700 31px ${BODY}`;
      titleLines.forEach((line, i) => ctx.fillText(line, 370, y + 5 + i * 42));
      ctx.fillStyle = '#645d57'; ctx.font = `500 23px ${BODY}`;
      noteLines.forEach((line, i) => ctx.fillText(line, 370, y + 16 + titleLines.length * 42 + i * 34));
      y += height;
      ctx.strokeStyle = '#d8d1c9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(86, y - 25); ctx.lineTo(1154, y - 25); ctx.stroke();
    });
  }
  pages.forEach((pageCanvas, index) => {
    const context = pageCanvas.getContext('2d');
    context.fillStyle = '#746e67'; context.font = `700 18px ${BODY}`;
    context.fillText('MADE WITH YAWMATIC MOMENTS', 86, 1687);
    context.textAlign = 'right'; context.fillText(`${index + 1} / ${pages.length}`, 1154, 1687);
  });
  return pages;
}
