import { getGoogleClient } from "@/lib/google-api";

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
  isAllDay: boolean;
  description: string | null;
  attendees: string[];
  location: string | null;
}

export async function fetchUpcomingEvents(
  userId: string,
  maxResults = 15
): Promise<CalendarEvent[]> {
  const { calendar } = await getGoogleClient(userId);

  const now = new Date();
  const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const response = await calendar.events.list({
    calendarId: "primary",
    timeMin: now.toISOString(),
    timeMax: oneWeekLater.toISOString(),
    maxResults,
    singleEvents: true,
    orderBy: "startTime",
  });

  const items = response.data.items ?? [];

  return items.map((event) => {
    const isAllDay = !!event.start?.date && !event.start?.dateTime;
    const startTime = event.start?.dateTime ?? event.start?.date ?? "";
    const endTime = event.end?.dateTime ?? event.end?.date ?? "";

    return {
      id: event.id ?? "",
      title: event.summary ?? "(無題)",
      startTime,
      endTime,
      isAllDay,
      description: event.description ?? null,
      attendees: (event.attendees ?? [])
        .map((a) => a.email ?? "")
        .filter(Boolean),
      location: event.location ?? null,
    };
  });
}
