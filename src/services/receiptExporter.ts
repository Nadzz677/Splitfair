import { formatMinorUnits } from '../domain/calculator';
import {
  getDinerColor,
  type BillState,
  type BillSummary,
  type Diner,
  type ReceiptTheme,
} from '../domain/types';

interface ThemeTokens {
  bg: string;
  canvasBg: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  fontTitle: string;
  titleUpper: boolean;
  titleItalic: boolean;
}

const THEME_TOKENS: Record<ReceiptTheme, ThemeTokens> = {
  classic: {
    bg: '#FFFFFF',
    canvasBg: '#F3F5F2',
    border: '#E2E7E1',
    divider: '#CFD7CE',
    textPrimary: '#141C17',
    textSecondary: '#435048',
    textMuted: '#5C6B62',
    fontTitle: '"Instrument Serif", Georgia, serif',
    titleUpper: false,
    titleItalic: false,
  },
  thermal: {
    bg: '#FAF7F0',
    canvasBg: '#F3F5F2',
    border: '#E5DEC9',
    divider: '#CFC5B4',
    textPrimary: '#141C17',
    textSecondary: '#435048',
    textMuted: '#5C6B62',
    fontTitle: '"JetBrains Mono", monospace',
    titleUpper: true,
    titleItalic: false,
  },
  bistro: {
    bg: '#F4EFE6',
    canvasBg: '#F3F5F2',
    border: '#DDD5C7',
    divider: '#C7BCAA',
    textPrimary: '#141C17',
    textSecondary: '#435048',
    textMuted: '#5C6B62',
    fontTitle: '"Instrument Serif", Georgia, serif',
    titleUpper: false,
    titleItalic: true,
  },
  midnight: {
    bg: '#141A17',
    canvasBg: '#0D110F',
    border: '#26332C',
    divider: '#32443A',
    textPrimary: '#F3F5F2',
    textSecondary: '#C2CFC8',
    textMuted: '#95A69D',
    fontTitle: '"Instrument Serif", Georgia, serif',
    titleUpper: false,
    titleItalic: false,
  },
};

function formatExportDate(ts: number): string {
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const date = new Date(safeTs);
  const day = date.getDate();
  const month = date.toLocaleString('en-GB', { month: 'short' }).toUpperCase();
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} • ${hours}:${mins}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export async function renderReceiptToPngDataUrl(
  bill: BillState,
  summary: BillSummary,
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const themeKey: ReceiptTheme =
    bill.receiptTheme && Object.hasOwn(THEME_TOKENS, bill.receiptTheme)
      ? bill.receiptTheme
      : 'classic';
  const theme = THEME_TOKENS[themeKey];
  const outerW = 540;
  const padOuter = 24;
  const cardX = padOuter;
  const cardW = outerW - padOuter * 2;
  const innerPadX = 28;
  const contentW = cardW - innerPadX * 2;

  const dinerMap = new Map<string, Diner>();
  bill.diners.forEach((d) => dinerMap.set(d.id, d));

  // Measure height dynamically
  const headerH = 104;
  const rowHeights = bill.items.map((item) => {
    const splitExtra = item.claimedBy.length > 1 ? 18 : 0;
    return 54 + splitExtra;
  });
  const itemsH =
    bill.items.length === 0
      ? 60
      : rowHeights.reduce((acc, h) => acc + h, 0) + 16;

  const taxRowsCount =
    1 + // Subtotal
    (bill.discountEnabled && summary.discountCents > 0 ? 1 : 0) +
    (bill.serviceChargeEnabled ? 1 : 0) +
    (bill.sstEnabled ? 1 : 0);
  const totalsH = 26 + taxRowsCount * 26 + 52;
  const hasPayNote = bill.paymentNote.trim().length > 0;
  const hasRemarks = bill.remarks.trim().length > 0;
  const settlementH =
    38 +
    bill.diners.length * 24 +
    (hasPayNote ? 24 : 0) +
    (hasRemarks ? 34 : 0) +
    26;
  const teethH = 12;

  const cardH = headerH + itemsH + totalsH + settlementH;
  const outerH = padOuter * 2 + cardH + teethH;

  // Dynamically clamp scale so tall receipts stay under iOS Safari / browser canvas limits
  const maxDimScale = 16_000 / Math.max(outerW, outerH);
  const maxAreaScale = Math.sqrt(16_000_000 / (outerW * outerH));
  const scale = Math.max(1, Math.min(3, maxDimScale, maxAreaScale));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(outerW * scale);
  canvas.height = Math.round(outerH * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas for receipt export.');
  }

  ctx.scale(scale, scale);

  // Outer studio canvas
  ctx.fillStyle = theme.canvasBg;
  ctx.fillRect(0, 0, outerW, outerH);

  // Drop shadow + receipt card body
  ctx.save();
  ctx.shadowColor = 'rgba(20, 28, 23, 0.12)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;

  ctx.beginPath();
  const r = 16;
  const cardTop = padOuter;
  const cardBottom = padOuter + cardH;
  ctx.moveTo(cardX + r, cardTop);
  ctx.lineTo(cardX + cardW - r, cardTop);
  ctx.quadraticCurveTo(cardX + cardW, cardTop, cardX + cardW, cardTop + r);
  ctx.lineTo(cardX + cardW, cardBottom);

  // Serrated bottom edge
  const toothW = 14;
  const toothCount = Math.floor(cardW / toothW);
  const actualToothW = cardW / toothCount;
  for (let i = toothCount; i > 0; i--) {
    const tx = cardX + i * actualToothW;
    ctx.lineTo(tx - actualToothW / 2, cardBottom + 9);
    ctx.lineTo(tx - actualToothW, cardBottom);
  }

  ctx.lineTo(cardX, cardTop + r);
  ctx.quadraticCurveTo(cardX, cardTop, cardX + r, cardTop);
  ctx.closePath();

  ctx.fillStyle = theme.bg;
  ctx.fill();
  ctx.restore();

  // Subtle card border (top + sides)
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX, cardBottom);
  ctx.lineTo(cardX, cardTop + r);
  ctx.quadraticCurveTo(cardX, cardTop, cardX + r, cardTop);
  ctx.lineTo(cardX + cardW - r, cardTop);
  ctx.quadraticCurveTo(cardX + cardW, cardTop, cardX + cardW, cardTop + r);
  ctx.lineTo(cardX + cardW, cardBottom);
  ctx.stroke();

  // Brand micro-header
  let cursorY = cardTop + 26;
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.textMuted;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText(
    truncateText(ctx, `SPLITFAIR • TABLE #${bill.roomCode}`, contentW),
    cardX + cardW / 2,
    cursorY,
  );

  // Subtle emerald ALL SETTLED ink stamp when everyone has paid
  const allSettled =
    bill.diners.length > 0 &&
    summary.assignedItemCount > 0 &&
    bill.diners.every((d) => d.paid || d.id === bill.paidByDinerId);
  if (allSettled) {
    ctx.save();
    ctx.translate(cardX + cardW - 64, cardTop + 42);
    ctx.rotate(0.14);
    ctx.strokeStyle = bill.receiptTheme === 'midnight' ? '#4ADE80' : '#166C46';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, -44, -12, 88, 24, 6);
    ctx.stroke();
    ctx.fillStyle = bill.receiptTheme === 'midnight' ? '#4ADE80' : '#166C46';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ALL SETTLED', 0, 3.5);
    ctx.restore();
  }

  // Venue Title
  cursorY += 34;
  ctx.fillStyle = theme.textPrimary;
  const titleText = theme.titleUpper
    ? (bill.venueName || 'UNTITLED TABLE BILL').toUpperCase()
    : bill.venueName || 'Untitled Table Bill';
  ctx.font = `${theme.titleItalic ? 'italic ' : ''}${theme.titleUpper ? '700 20px' : '400 28px'} ${theme.fontTitle}`;
  ctx.fillText(truncateText(ctx, titleText, contentW), cardX + cardW / 2, cursorY);

  // Timestamp & Currency
  cursorY += 20;
  ctx.fillStyle = theme.textMuted;
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.fillText(
    `${formatExportDate(bill.createdAt)} • ${bill.currency}`,
    cardX + cardW / 2,
    cursorY,
  );

  // Helper: perforated tear divider with side notches
  const drawNotchDivider = (y: number) => {
    ctx.save();
    ctx.strokeStyle = theme.divider;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cardX + 12, y);
    ctx.lineTo(cardX + cardW - 12, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Left & right notches
    for (const nx of [cardX, cardX + cardW]) {
      ctx.beginPath();
      ctx.arc(nx, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = theme.canvasBg;
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.stroke();
    }
    ctx.restore();
  };

  cursorY += 22;
  drawNotchDivider(cursorY);
  cursorY += 16;

  // Line Items
  if (bill.items.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.textMuted;
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('No items on this receipt', cardX + cardW / 2, cursorY + 24);
    cursorY += 56;
  } else {
    bill.items.forEach((item, idx) => {
      const claimants = item.claimedBy
        .map((id) => dinerMap.get(id))
        .filter((d): d is Diner => Boolean(d));
      const rowH = rowHeights[idx];
      const leftX = cardX + innerPadX;
      const rightX = cardX + cardW - innerPadX;

      // Left color bar
      const barH = rowH - 14;
      if (claimants.length === 0) {
        ctx.fillStyle = theme.border;
        drawRoundedRect(ctx, leftX, cursorY + 4, 3.5, barH, 2);
        ctx.fill();
      } else {
        const segH = barH / claimants.length;
        claimants.forEach((d, cIdx) => {
          ctx.fillStyle = getDinerColor(d.colorIndex).bar;
          ctx.fillRect(leftX, cursorY + 4 + cIdx * segH, 3.5, segH);
        });
      }

      // Index + Name
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.textMuted;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText(String(idx + 1).padStart(2, '0'), leftX + 12, cursorY + 17);

      ctx.fillStyle = theme.textPrimary;
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      const priceStr = formatMinorUnits(item.amountCents, bill.currency);
      ctx.font = '600 13px "JetBrains Mono", monospace';
      const priceW = ctx.measureText(priceStr).width;
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      const nameMaxW = contentW - 44 - priceW;
      ctx.fillText(truncateText(ctx, item.name, nameMaxW), leftX + 34, cursorY + 17);

      // Price
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.textPrimary;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(priceStr, rightX, cursorY + 17);

      let pillY = cursorY + 26;
      if (claimants.length > 1) {
        const splitPer = Math.floor(item.amountCents / claimants.length);
        const rem = item.amountCents % claimants.length !== 0;
        ctx.textAlign = 'left';
        ctx.fillStyle = theme.textMuted;
        ctx.font = '400 10px "JetBrains Mono", monospace';
        ctx.fillText(
          `Split ${claimants.length} ways • ${rem ? '~' : ''}${formatMinorUnits(splitPer, bill.currency)} each`,
          leftX + 34,
          cursorY + 33,
        );
        pillY += 16;
      }

      // Claimant pills
      let pillX = leftX + 34;
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      for (const d of claimants) {
        const c = getDinerColor(d.colorIndex);
        const weight = item.claimWeights?.[d.id] ?? 1;
        const label = weight > 1 ? `${d.name} ×${weight}` : d.name;
        const labelW = ctx.measureText(label).width;
        const pW = labelW + 20;
        if (pillX + pW > rightX) break;

        ctx.fillStyle = c.pillBg;
        drawRoundedRect(ctx, pillX, pillY, pW, 18, 5);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pillX + 8, pillY + 9, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = c.dot;
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = c.pillText;
        ctx.fillText(label, pillX + 14, pillY + 12.5);
        pillX += pW + 6;
      }

      cursorY += rowH;
    });
    cursorY += 8;
  }

  // Totals Divider
  drawNotchDivider(cursorY);
  cursorY += 24;

  const drawTotalRow = (label: string, value: string, bold = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? theme.textPrimary : theme.textSecondary;
    ctx.font = bold
      ? '700 12px "Plus Jakarta Sans", sans-serif'
      : '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, cardX + innerPadX, cursorY);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.textPrimary;
    ctx.font = bold
      ? '700 18px "JetBrains Mono", monospace'
      : '500 12px "JetBrains Mono", monospace';
    ctx.fillText(value, cardX + cardW - innerPadX, cursorY);
    cursorY += bold ? 28 : 24;
  };

  drawTotalRow('Subtotal', formatMinorUnits(summary.subtotalCents, bill.currency));
  if (bill.discountEnabled && summary.discountCents > 0) {
    const discLabel =
      bill.discountType === 'percent'
        ? `Discount (${bill.discountValue}%)`
        : 'Discount';
    drawTotalRow(
      discLabel,
      `-${formatMinorUnits(summary.discountCents, bill.currency)}`,
    );
  }
  if (bill.serviceChargeEnabled) {
    drawTotalRow(
      `Service Charge (${bill.serviceChargeRate}%)`,
      formatMinorUnits(summary.serviceChargeCents, bill.currency),
    );
  }
  if (bill.sstEnabled) {
    drawTotalRow(
      `SST (${bill.sstRate}%)`,
      formatMinorUnits(summary.sstCents, bill.currency),
    );
  }

  cursorY += 6;
  ctx.strokeStyle = theme.divider;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(cardX + innerPadX, cursorY - 12);
  ctx.lineTo(cardX + cardW - innerPadX, cursorY - 12);
  ctx.stroke();
  ctx.setLineDash([]);

  cursorY += 6;
  drawTotalRow(
    'GRAND TOTAL',
    formatMinorUnits(summary.grandTotalCents, bill.currency),
    true,
  );

  // Per-Diner Settlement Summary Strip
  cursorY += 8;
  drawNotchDivider(cursorY);
  cursorY += 22;

  const hostDiner =
    bill.diners.find((d) => d.id === bill.paidByDinerId) ?? null;

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.textMuted;
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.fillText(
    truncateText(
      ctx,
      hostDiner
        ? `SETTLEMENT SUMMARY • PAID BY ${hostDiner.name.toUpperCase()}`
        : 'SETTLEMENT SUMMARY',
      contentW,
    ),
    cardX + innerPadX,
    cursorY,
  );
  cursorY += 20;

  for (const diner of bill.diners) {
    const s = summary.settlements[diner.id];
    const c = getDinerColor(diner.colorIndex);
    const isHost = hostDiner?.id === diner.id;

    ctx.beginPath();
    ctx.arc(cardX + innerPadX + 4, cursorY - 4, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = c.dot;
    ctx.fill();

    const totalStr = formatMinorUnits(s?.totalCents ?? 0, bill.currency);
    ctx.font = '600 12px "JetBrains Mono", monospace';
    const totalW = ctx.measureText(totalStr).width;

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.textPrimary;
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    const badge = isHost ? '  ★ Host' : diner.paid ? '  ✓ Paid' : '';
    ctx.fillText(
      truncateText(ctx, `${diner.name}${badge}`, contentW - 24 - totalW),
      cardX + innerPadX + 14,
      cursorY,
    );

    ctx.textAlign = 'right';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(totalStr, cardX + cardW - innerPadX, cursorY);
    cursorY += 24;
  }

  if (hasPayNote) {
    cursorY += 4;
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.textMuted;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(
      truncateText(ctx, `Pay to: ${bill.paymentNote.trim()}`, contentW),
      cardX + innerPadX,
      cursorY,
    );
    cursorY += 18;
  }

  if (hasRemarks) {
    cursorY += 4;
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.textSecondary;
    ctx.font = 'italic 500 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      truncateText(ctx, `Note: ${bill.remarks.trim()}`, contentW),
      cardX + innerPadX,
      cursorY,
    );
  }

  return canvas.toDataURL('image/png', 1.0);
}
