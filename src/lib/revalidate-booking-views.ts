import "server-only";

import { revalidatePath } from "next/cache";

export function revalidateBookingViews(eventId?: string): void {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/organizer");
  revalidatePath("/organizer/attendees");
  revalidatePath("/admin");
  revalidatePath("/admin/bookings");
  if (eventId) {
    revalidatePath("/");
    revalidatePath("/events");
    revalidatePath(`/events/${eventId}`);
  }
}
