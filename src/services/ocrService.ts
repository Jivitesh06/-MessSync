import { createWorker } from 'tesseract.js';
import { WeekMenu, MealOccurrence, Dish, DayOfWeek, MealCategory } from '@/types/menu';
import { getWeekBoundaries } from '@/utils/dateUtils';
import {
  DEFAULT_SCHEDULE_CONFIG,
  DynamicMealScheduleConfig,
  MealTimingsConfig,
  getMealTimingsForDate,
  isDynamicScheduleConfig,
} from '@/config/mealTimings';
import { DAY_NAMES, OFFICIAL_CHITKARA_RECURRING_DAYS } from '@/data/chitkaraInitialMenu';
import { inferIsVegetarianFromName, parseSlashAlternativeInput } from '@/utils/menuItemUtils';

export interface OcrExtractionResult {
  rawText: string;
  confidence: number;
  lines: { text: string; confidence: number }[];
  menu: WeekMenu;
  uncertainCount: number;
}

export interface OcrProvider {
  name: string;
  extractMenuFromImage(
    imageSource: File | string,
    targetMondayDate: string,
    onProgress?: (progress: number, stage: string) => void
  ): Promise<OcrExtractionResult>;
}

/**
 * Tesseract.js Client-Side OCR Provider (100% browser-based, Spark free-tier compatible)
 */
export class TesseractOcrProvider implements OcrProvider {
  name = 'Tesseract.js Client OCR';

  async extractMenuFromImage(
    imageSource: File | string,
    targetMondayDate: string,
    onProgress?: (progress: number, stage: string) => void
  ): Promise<OcrExtractionResult> {
    onProgress?.(10, 'Initializing OCR engine...');

    const worker = await createWorker('eng');

    try {
      onProgress?.(30, 'Analyzing image layout & optical patterns...');
      const ret = await worker.recognize(imageSource, {}, {});

      onProgress?.(80, 'Extracting text and identifying meal slots...');

      const rawText = ret.data.text || '';
      const confidence = ret.data.confidence || 0;
      const lines = (ret.data.lines || []).map((l) => ({
        text: l.text.trim(),
        confidence: l.confidence,
      }));

      onProgress?.(95, 'Structuring extracted dishes into weekly timetable...');

      const { menu, uncertainCount } = parseMenuTextToWeek(rawText, lines, targetMondayDate);

      onProgress?.(100, 'Extraction complete!');

      return {
        rawText,
        confidence,
        lines,
        menu,
        uncertainCount,
      };
    } finally {
      await worker.terminate();
    }
  }
}

const SLOT_PATTERNS: { slotId: MealCategory; regex: RegExp }[] = [
  { slotId: 'breakfast', regex: /\b(breakfast|b['’]?fast)\b/i },
  { slotId: 'lunch', regex: /\blunch\b/i },
  { slotId: 'snacks', regex: /\b(evening\s*snacks?|snacks?|evening\s*tea)\b/i },
  { slotId: 'dinner', regex: /\bdinner\b/i },
];

function detectDay(text: string): DayOfWeek | null {
  for (const day of DAY_NAMES) {
    if (new RegExp(`\\b${day}\\b`, 'i').test(text)) return day;
  }
  return null;
}

function detectSlot(text: string): MealCategory | null {
  for (const p of SLOT_PATTERNS) {
    if (p.regex.test(text)) return p.slotId;
  }
  return null;
}

/**
 * Parses raw OCR text lines into a structured draft WeekMenu (never auto-published).
 * Flags any low-confidence (< 75) line or empty slot for mandatory administrator review.
 */
export function parseMenuTextToWeek(
  rawText: string,
  lines: { text: string; confidence: number }[],
  targetMondayDate: string,
  scheduleOrTimings: DynamicMealScheduleConfig | MealTimingsConfig = DEFAULT_SCHEDULE_CONFIG
): { menu: WeekMenu; uncertainCount: number } {
  const boundaries = getWeekBoundaries(targetMondayDate);
  const weekId = `week-${boundaries.monday}`;
  const start = new Date(boundaries.monday + 'T12:00:00Z');

  const effectiveLines =
    lines && lines.length > 0
      ? lines
      : rawText
          .split(/\r?\n/)
          .map((t) => ({ text: t.trim(), confidence: 60 }))
          .filter((l) => l.text.length > 0);

  const parsedBuckets: Record<DayOfWeek, Record<MealCategory, Dish[]>> = {} as any;
  for (const day of DAY_NAMES) {
    parsedBuckets[day] = { breakfast: [], lunch: [], snacks: [], dinner: [] };
  }

  let currentDay: DayOfWeek | null = null;
  let currentSlot: MealCategory | null = null;
  let totalUncertain = 0;

  for (const line of effectiveLines) {
    const cleaned = line.text.replace(/^[•\-*|]+\s*/, '').trim();
    if (!cleaned || cleaned.length < 2) continue;

    const foundDay = detectDay(cleaned);
    const foundSlot = detectSlot(cleaned);
    if (foundDay) currentDay = foundDay;
    if (foundSlot) currentSlot = foundSlot;

    // Skip pure header lines
    if ((foundDay || foundSlot) && cleaned.split(/\s+/).length <= 3 && !cleaned.includes(',')) {
      continue;
    }

    if (currentDay && currentSlot) {
      const items = cleaned
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2 && !detectDay(s) && !detectSlot(s));

      for (const item of items) {
        const isLowConf = line.confidence < 75;
        const hasSlashAlternative = item.includes('/');
        const dishList = parsedBuckets[currentDay][currentSlot];
        const baseId = `ocr-${currentDay.toLowerCase()}-${currentSlot}-${dishList.length + 1}`;

        // Detect "/" as potential alternative group (never split "&")
        if (hasSlashAlternative) {
          const parsedOptions = parseSlashAlternativeInput(item, baseId);
          if (parsedOptions.length >= 2) {
            totalUncertain++;
            dishList.push({
              id: baseId,
              name: item,
              itemType: 'alternative',
              alternativeGroup: `${baseId}-alt`,
              options: parsedOptions,
              servingCondition: 'Alternate weeks · Subject to availability',
              category: 'Main',
              isVegetarian: parsedOptions.every((o) => o.isVegetarian),
              isAlternative: true,
              needsReview: true,
              reviewNote:
                'Detected "/" separator — verify alternative group options and serving conditions before publishing.',
            });
            continue;
          }
        }

        if (isLowConf) totalUncertain++;

        dishList.push({
          id: baseId,
          name: item,
          itemType: 'regular',
          category: 'Main',
          isVegetarian: inferIsVegetarianFromName(item),
          needsReview: isLowConf,
          reviewNote: isLowConf
            ? `Low OCR confidence (${Math.round(line.confidence)}%). Verify against photo.`
            : undefined,
        });
      }
    }
  }

  const days: Record<string, MealOccurrence[]> = {};

  DAY_NAMES.forEach((dayName, idx) => {
    const currentDate = new Date(start);
    currentDate.setUTCDate(start.getUTCDate() + idx);
    const dateStr = currentDate.toISOString().split('T')[0];
    const dayTimings: MealTimingsConfig = isDynamicScheduleConfig(scheduleOrTimings)
      ? getMealTimingsForDate(dateStr, scheduleOrTimings)
      : scheduleOrTimings;

    days[dateStr] = (['breakfast', 'lunch', 'snacks', 'dinner'] as MealCategory[]).map(
      (slotId) => {
        const mealId = `${dateStr}-${slotId}`;
        const slotTiming = dayTimings[slotId];
        const dishes = parsedBuckets[dayName][slotId];

        if (dishes.length === 0) {
          totalUncertain++;
          return {
            id: mealId,
            date: dateStr,
            dayOfWeek: dayName,
            slotId,
            name: slotTiming.name,
            startTime: slotTiming.startTime,
            endTime: slotTiming.endTime,
            dishes: [
              {
                id: `${mealId}-review`,
                name: 'Unreadable / Missing OCR text — please enter dishes',
                category: 'Main',
                isVegetarian: true,
                needsReview: true,
                reviewNote: 'OCR could not detect dishes for this meal slot. Add or correct manually.',
              },
            ],
            updatedAt: new Date().toISOString(),
          };
        }

        return {
          id: mealId,
          date: dateStr,
          dayOfWeek: dayName,
          slotId,
          name: slotTiming.name,
          startTime: slotTiming.startTime,
          endTime: slotTiming.endTime,
          dishes,
          updatedAt: new Date().toISOString(),
        };
      }
    );
  });

  return {
    menu: {
      id: weekId,
      startDate: boundaries.monday,
      endDate: boundaries.sunday,
      label: boundaries.label,
      isPublished: false,
      version: 1,
      days,
    },
    uncertainCount: totalUncertain,
  };
}

// Default provider instance (can be swapped with Google Cloud Vision / Gemini Flash Vision)
export const defaultOcrProvider: OcrProvider = new TesseractOcrProvider();

/**
 * Creates a sample Chitkara Mess Menu Notice canvas/dataURL derived from the exact
 * supplied menu board so administrators can test the OCR flow inside the admin panel.
 */
export function generateSampleChitkaraNoticePhoto(
  timings: MealTimingsConfig = getMealTimingsForDate('2026-12-28', DEFAULT_SCHEDULE_CONFIG)
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 1400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FDFBF7';
  ctx.fillRect(0, 0, 1100, 1400);

  ctx.fillStyle = '#E31B23';
  ctx.fillRect(30, 30, 1040, 120);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHITKARA UNIVERSITY — HOSTEL MESS MENU', 550, 82);
  ctx.font = '16px sans-serif';
  ctx.fillText(
    `Breakfast (${timings.breakfast.startTime}-${timings.breakfast.endTime}) | Lunch (${timings.lunch.startTime}-${timings.lunch.endTime}) | Dinner (${timings.dinner.startTime}-${timings.dinner.endTime})`,
    550,
    122
  );

  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(30, 170, 1040, 44);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DAY', 45, 198);
  ctx.fillText('BREAKFAST', 165, 198);
  ctx.fillText('LUNCH', 390, 198);
  ctx.fillText('EVENING SNACKS', 625, 198);
  ctx.fillText('DINNER', 825, 198);

  DAY_NAMES.forEach((dayName, idx) => {
    const y = 214 + idx * 165;
    ctx.strokeStyle = '#E5E7EB';
    ctx.strokeRect(30, y, 1040, 165);

    ctx.fillStyle = '#991B1B';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(dayName.toUpperCase(), 45, y + 32);

    const meals = OFFICIAL_CHITKARA_RECURRING_DAYS[dayName];
    const colX: Record<string, number> = { breakfast: 165, lunch: 390, snacks: 625, dinner: 825 };
    ctx.fillStyle = '#1F2937';
    ctx.font = '12px sans-serif';

    meals.forEach((meal) => {
      const x = colX[meal.slotId];
      meal.dishes.forEach((d, dIdx) => {
        ctx.fillText(`• ${d.name.slice(0, 32)}`, x, y + 26 + dIdx * 19);
      });
    });
  });

  return canvas.toDataURL('image/jpeg', 0.9);
}
