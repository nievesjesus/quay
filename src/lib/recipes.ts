import type { Recipe, RecipeSchedule, RecipeStep } from "@/types";

const KEY = "quay.recipes";
const ALARM_PREFIX = "quay.recipe.";

export async function loadRecipes(): Promise<Record<string, Recipe>> {
  const got = await chrome.storage.local.get(KEY);
  return (got[KEY] as Record<string, Recipe> | undefined) ?? {};
}

async function saveRecipes(map: Record<string, Recipe>): Promise<void> {
  await chrome.storage.local.set({ [KEY]: map });
}

export async function listRecipes(): Promise<Recipe[]> {
  const map = await loadRecipes();
  return Object.values(map).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  const map = await loadRecipes();
  return map[id] ?? null;
}

export async function createRecipe(
  name: string,
  steps: RecipeStep[],
  description?: string,
  sessionId?: string,
): Promise<Recipe> {
  const map = await loadRecipes();
  const now = Date.now();
  const id = crypto.randomUUID();
  const recipe: Recipe = {
    id,
    name,
    description,
    sessionId,
    createdAt: now,
    updatedAt: now,
    steps,
  };
  map[id] = recipe;
  await saveRecipes(map);
  return recipe;
}

export async function deleteRecipe(id: string): Promise<void> {
  const map = await loadRecipes();
  delete map[id];
  await saveRecipes(map);
  await clearRecipeAlarm(id);
}

export async function renameRecipe(id: string, name: string): Promise<void> {
  const map = await loadRecipes();
  if (!map[id]) return;
  map[id] = { ...map[id], name, updatedAt: Date.now() };
  await saveRecipes(map);
}

export async function updateRecipe(
  id: string,
  patch: Partial<Recipe>,
): Promise<void> {
  const map = await loadRecipes();
  if (!map[id]) return;
  map[id] = { ...map[id], ...patch, updatedAt: Date.now() };
  await saveRecipes(map);
}

/* --- schedule lifecycle --- */

export async function setRecipeSchedule(
  id: string,
  schedule: RecipeSchedule | null,
): Promise<void> {
  const map = await loadRecipes();
  const recipe = map[id];
  if (!recipe) return;
  if (schedule) {
    map[id] = { ...recipe, schedule, updatedAt: Date.now() };
  } else {
    const next = { ...recipe, updatedAt: Date.now() } as Recipe;
    delete next.schedule;
    map[id] = next;
  }
  await saveRecipes(map);
  if (schedule) await createRecipeAlarm(id, schedule);
  else await clearRecipeAlarm(id);
}

export function alarmNameFor(id: string): string {
  return `${ALARM_PREFIX}${id}`;
}

export function recipeIdFromAlarm(name: string): string | null {
  if (!name.startsWith(ALARM_PREFIX)) return null;
  return name.slice(ALARM_PREFIX.length);
}

async function createRecipeAlarm(
  id: string,
  schedule: RecipeSchedule,
): Promise<void> {
  const name = alarmNameFor(id);
  await chrome.alarms.clear(name);
  if (schedule.type === "interval") {
    await chrome.alarms.create(name, {
      periodInMinutes: Math.max(1, schedule.minutes),
    });
  } else if (schedule.type === "daily") {
    await chrome.alarms.create(name, {
      when: nextDaily(schedule.hour, schedule.minute),
      periodInMinutes: 24 * 60,
    });
  } else if (schedule.type === "weekly") {
    await chrome.alarms.create(name, {
      when: nextWeekly(schedule.weekday, schedule.hour, schedule.minute),
      periodInMinutes: 7 * 24 * 60,
    });
  }
}

export async function clearRecipeAlarm(id: string): Promise<void> {
  await chrome.alarms.clear(alarmNameFor(id));
}

export async function rehydrateAlarms(): Promise<void> {
  const recipes = await listRecipes();
  for (const r of recipes) {
    if (r.schedule) await createRecipeAlarm(r.id, r.schedule);
  }
}

function nextDaily(hour: number, minute: number): number {
  const now = new Date();
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 1);
  return t.getTime();
}

function nextWeekly(weekday: number, hour: number, minute: number): number {
  const now = new Date();
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
  const diff = (weekday - t.getDay() + 7) % 7;
  t.setDate(t.getDate() + diff);
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 7);
  return t.getTime();
}

export function formatSchedule(s: RecipeSchedule): string {
  if (s.type === "interval") {
    if (s.minutes % 60 === 0) return `every ${s.minutes / 60}h`;
    return `every ${s.minutes}m`;
  }
  const hh = String(s.hour).padStart(2, "0");
  const mm = String(s.minute).padStart(2, "0");
  if (s.type === "daily") return `daily at ${hh}:${mm}`;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${days[s.weekday]} at ${hh}:${mm}`;
}
