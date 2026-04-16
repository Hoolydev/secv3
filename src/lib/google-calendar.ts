import { getCredential, getSettings } from "@/lib/settings-server";
import type { AvailabilitySlot, CalendarAvailability } from "@/types/settings";

async function getGoogleTokens() {
  const cred = await getCredential("google");
  if (!cred) throw new Error("Google credentials not configured");
  return cred;
}

async function refreshAccessToken(): Promise<string> {
  const tokens = await getGoogleTokens();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: tokens.clientId,
      client_secret: tokens.clientSecret,
      refresh_token: tokens.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error("Failed to refresh Google token");
  return data.access_token;
}

async function calendarFetch(path: string, options: RequestInit = {}) {
  const accessToken = await refreshAccessToken();
  return fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
}

export async function getEvents(
  calendarId: string,
  timeMin: string,
  timeMax: string
) {
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: "true",
    orderBy: "startTime",
  });
  const res = await calendarFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events?${params}`
  );
  return res.json();
}

export async function createEvent(
  calendarId: string,
  summary: string,
  description: string,
  startTime: string,
  endTime: string
) {
  const res = await calendarFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events?conferenceDataVersion=1`,
    {
      method: "POST",
      body: JSON.stringify({
        summary,
        description,
        start: { dateTime: startTime, timeZone: "America/Sao_Paulo" },
        end: { dateTime: endTime, timeZone: "America/Sao_Paulo" },
        conferenceData: {
          createRequest: {
            requestId: `meet-${Date.now()}`,
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      }),
    }
  );
  return res.json();
}

export async function deleteEvent(calendarId: string, eventId: string) {
  return calendarFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
    { method: "DELETE" }
  );
}

export async function updateEvent(
  calendarId: string,
  eventId: string,
  data: { summary?: string; description?: string }
) {
  return calendarFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
    { method: "PATCH", body: JSON.stringify(data) }
  );
}

// ============================================
// Buscar janelas disponíveis
// ============================================

interface TimeWindow {
  start: string;
  end: string;
}

function getDayOfWeek(date: Date): string {
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  return days[date.getDay()];
}

function generateWindows(
  periodStart: Date,
  periodEnd: Date,
  windowMinutes: number,
  availability: CalendarAvailability
): TimeWindow[] {
  const windows: TimeWindow[] = [];
  const current = new Date(periodStart);

  while (current < periodEnd) {
    const dayKey = getDayOfWeek(current);
    const slots: AvailabilitySlot[] = availability.schedule[dayKey] || [];

    for (const slot of slots) {
      const [startH, startM] = slot.start.split(":").map(Number);
      const [endH, endM] = slot.end.split(":").map(Number);

      const slotStart = new Date(current);
      slotStart.setHours(startH, startM, 0, 0);

      const slotEnd = new Date(current);
      slotEnd.setHours(endH, endM, 0, 0);

      const windowStart = new Date(Math.max(slotStart.getTime(), periodStart.getTime()));

      while (windowStart.getTime() + windowMinutes * 60000 <= slotEnd.getTime() && windowStart < periodEnd) {
        const windowEnd = new Date(windowStart.getTime() + windowMinutes * 60000);
        if (windowEnd <= periodEnd) {
          windows.push({
            start: windowStart.toISOString(),
            end: windowEnd.toISOString(),
          });
        }
        windowStart.setMinutes(windowStart.getMinutes() + 15); // 15min granularity
      }
    }

    current.setDate(current.getDate() + 1);
    current.setHours(0, 0, 0, 0);
  }

  return windows;
}

function filterConflicts(windows: TimeWindow[], events: { start: { dateTime: string }; end: { dateTime: string } }[]): TimeWindow[] {
  return windows.filter((w) => {
    const wStart = new Date(w.start).getTime();
    const wEnd = new Date(w.end).getTime();
    return !events.some((e) => {
      const eStart = new Date(e.start.dateTime).getTime();
      const eEnd = new Date(e.end.dateTime).getTime();
      return wStart < eEnd && wEnd > eStart;
    });
  });
}

export async function findAvailableSlots(
  calendarId: string,
  periodStart: string,
  periodEnd: string,
  windowMinutes: number,
  maxResults: number = 10
): Promise<TimeWindow[]> {
  const settings = await getSettings();
  const calendar = settings.calendars.find((c) => c.calendarId === calendarId);
  if (!calendar) return [];

  const start = new Date(periodStart);
  const end = new Date(periodEnd);

  // Only future slots
  const now = new Date();
  if (start < now) start.setTime(now.getTime());

  const windows = generateWindows(start, end, windowMinutes, calendar);

  // Get existing events
  const eventsData = await getEvents(calendarId, start.toISOString(), end.toISOString());
  const events = eventsData.items || [];

  const available = filterConflicts(windows, events);

  // Randomize and limit
  const shuffled = available.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, maxResults);
}
