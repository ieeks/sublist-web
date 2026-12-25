import { stackPlacement } from "@/components/badge";
import { billingDays, dateIn, dayOf, daysIn, label, leadingDays, rowsIn, type BillingDay, type Plan } from "./calendar";
import { initials, loadedLogo } from "./logos";

// The calendar sheet is drawn, not laid out, because the turning page bends the very same picture.
// Transparent buttons on top of it take the taps. Sizes in CSS pixels.

export const sheet = { side: 12, header: 54, weekdays: 25, bottom: 14, radius: 21, logo: 29 };
export const sheetHeight = (month: number) => (rowsIn(month) === 6 ? 339 : 307);
const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif';

export interface SheetColors { ink: string; quiet: string; paper: string; dark: boolean }

export interface SheetContent {
  month: number;
  plans: Plan[];
  today: string;
  selected?: string;
}

/** Center of a cell and the size of all cells. */
export function cell(width: number, height: number, month: number, day: number) {
  const index = leadingDays(month) + day - 1;
  const columnWidth = (width - 2 * sheet.side) / 7;
  const rowHeight = (height - sheet.header - sheet.weekdays - sheet.bottom) / rowsIn(month);
  return {
    x: sheet.side + ((index % 7) + 0.5) * columnWidth,
    y: sheet.header + sheet.weekdays + (Math.floor(index / 7) + 0.5) * rowHeight,
    columnWidth, rowHeight,
  };
}

function withAlpha(color: string, alpha: number, draw: () => void, ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  draw();
  ctx.restore();
}

/** Expects a context scaled to CSS pixels by `scale`. */
export function drawSheet(ctx: CanvasRenderingContext2D, width: number, height: number, scale: number,
                          { month, plans, today, selected }: SheetContent, { ink, quiet, paper, dark }: SheetColors) {
  ctx.save();
  ctx.textBaseline = "middle";

  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, sheet.radius);
  ctx.fillStyle = paper;
  ctx.fill();
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgb(0 0 0 / 0.045)");
  shade.addColorStop(0.12, "rgb(0 0 0 / 0)");
  shade.addColorStop(0.94, "rgb(0 0 0 / 0)");
  shade.addColorStop(1, "rgb(0 0 0 / 0.02)");
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(0.4, 0.4, width - 0.8, height - 0.8, sheet.radius - 0.4);
  ctx.lineWidth = 0.8;
  withAlpha(ink, 0.11, () => ctx.stroke(), ctx);

  const first = dateIn(month, 1);
  const name = label(first, "month");
  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = ink;
  ctx.fillText(name, 18, 32);
  const nameWidth = ctx.measureText(name).width;
  ctx.font = `400 19px ${FONT}`;
  withAlpha(quiet, 1, () => ctx.fillText(label(first, "year"), 18 + nameWidth + 5, 32), ctx);

  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [x, direction] of [[width - 69, -1], [width - 25, 1]]) {
    withAlpha(quiet, 1, () => {
      ctx.beginPath();
      ctx.moveTo(x - 3 * direction, 26);
      ctx.lineTo(x + 3 * direction, 32);
      ctx.lineTo(x - 3 * direction, 38);
      ctx.stroke();
    }, ctx);
  }

  ctx.textAlign = "center";
  ctx.font = `400 12px ${FONT}`;
  WEEKDAYS.forEach((weekday, index) => {
    const { x } = cell(width, height, month, 1 - leadingDays(month) + index);
    withAlpha(quiet, 1, () => ctx.fillText(weekday, x, sheet.header + sheet.weekdays / 2), ctx);
  });

  const days = new Map(billingDays(plans, month).map(day => [dayOf(day.date), day]));
  const count = daysIn(month);
  const start = 1 - leadingDays(month);
  for (let day = start; day < start + rowsIn(month) * 7; day++) {
    const { x, y } = cell(width, height, month, day);
    const billingDay = days.get(day);
    const isToday = dateIn(month, day) === today && day >= 1 && day <= count;
    if (billingDay) {
      if (billingDay.date !== selected) drawBillingDay(ctx, x, y, scale, billingDay, isToday);
      continue;
    }
    if (isToday) {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(x, y, 15.5, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.font = `${isToday ? 600 : 400} 15px ${FONT}`;
    const inside = day >= 1 && day <= count;
    withAlpha(isToday ? (dark ? "#000" : "#fff") : ink, inside ? 1 : 0.25,
      () => ctx.fillText(String(inside ? day : dayOf(dateIn(month, day))), x, y + 0.5), ctx);
  }
  ctx.restore();
}

function drawBillingDay(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, day: BillingDay, isToday: boolean) {
  const size = sheet.logo;
  day.plans.slice(0, 3).map((plan, index) => ({ plan, index })).reverse().forEach(({ plan, index }) => {
    const place = stackPlacement(day.plans.length, index, size);
    ctx.save();
    ctx.translate(x + place.x, y + place.y);
    ctx.rotate(place.degrees * Math.PI / 180);
    drawLogo(ctx, plan, size, scale);
    ctx.restore();
  });
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2 - 4.5, y + size / 2 - 4.5, 9, 0, 2 * Math.PI);
  ctx.fillStyle = "#fff";
  // Shadows ignore the scale of the context.
  ctx.shadowColor = "rgb(0 0 0 / 0.16)";
  ctx.shadowBlur = 3 * scale;
  ctx.shadowOffsetY = scale;
  ctx.fill();
  ctx.restore();
  if (isToday) {
    ctx.beginPath();
    ctx.arc(x + size / 2 - 4.5, y + size / 2 - 4.5, 8, 0, 2 * Math.PI);
    ctx.fillStyle = "#000";
    ctx.fill();
  }
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = isToday ? "#fff" : "#000";
  ctx.fillText(String(dayOf(day.date)), x + size / 2 - 4.5, y + size / 2 - 4);
}

/** Centered on the origin. */
function drawLogo(ctx: CanvasRenderingContext2D, plan: Plan, size: number, scale: number) {
  const corner = -size / 2;
  const logo = loadedLogo(plan.logoKey, plan.name);
  ctx.beginPath();
  ctx.roundRect(corner, corner, size, size, size * 0.26);
  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.13)";
  ctx.shadowBlur = 3.6 * scale;
  ctx.shadowOffsetY = scale;
  ctx.fillStyle = logo === null ? "#6155f5" : "#fff";
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.clip();
  if (logo) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logo, corner, corner, size, size);
  } else if (logo === null) {
    ctx.fillStyle = "#fff";
    ctx.font = `600 ${size * 0.42}px ${FONT}`;
    ctx.fillText(initials(plan.name), 0, 0.5);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(corner + 0.3, corner + 0.3, size - 0.6, size - 0.6, size * 0.26 - 0.3);
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = "rgb(0 0 0 / 0.06)";
  ctx.stroke();
}

/** Space around the sheet that the lifted page may cover. */
export const curlMargin = { side: 24, bottom: 20, top: (height: number) => height * 0.65 };

/**
 * The front curls around a tilted cylinder: narrow bands near the fold are projected onto its
 * visible quarter arc. Returns where the blank reverse side stands. `t` runs from flat to gone.
 */
export function drawCurl(ctx: CanvasRenderingContext2D, page: HTMLCanvasElement, width: number, height: number, t: number) {
  const top = curlMargin.top(height);
  const lift = Math.min(1, t / 0.76);
  const fold = height * Math.max(0, Math.cos(lift * Math.PI / 2)) ** 1.65;
  const tilt = -Math.min(21, width * 0.06) * Math.sin(t * Math.PI);
  const rise = Math.min(0.52 * height, 148) * Math.max(0, Math.sin(Math.PI * Math.max(0, (t - 0.19) / 0.81))) ** 1.55;
  const radius = Math.min(32, Math.min(height - fold, fold) * 0.7);
  const angle = Math.atan(tilt / width);
  const edge = fold - radius - tilt / 2;

  ctx.clearRect(0, 0, width + 2 * curlMargin.side, height + top + curlMargin.bottom);
  ctx.save();
  ctx.translate(curlMargin.side, top + edge);
  ctx.rotate(angle);
  const band = (y: number, clipHeight: number, squeeze: number, from: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-width, y, 3 * width, clipHeight);
    ctx.clip();
    ctx.translate(0, Math.max(0, y));
    ctx.scale(1, squeeze);
    ctx.translate(0, -from);
    ctx.rotate(-angle);
    ctx.drawImage(page, 0, -edge, width, height);
    ctx.restore();
  };
  band(-2 * height, 2 * height, 1, 0);
  if (radius > 0.1) {
    const step = Math.PI / 40;
    for (let i = 0; i < 20; i++) {
      const y = radius * Math.sin(i * step);
      const visible = radius * Math.sin((i + 1) * step) - y;
      band(y, visible + 0.6, visible / (radius * step), i * step * radius);
    }
  }
  ctx.restore();
  return { rise, top: fold - rise, overhang: Math.sin(t * Math.PI) * 11, angle };
}
