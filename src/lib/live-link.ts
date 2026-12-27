/** Do not execute the remote Jitsi external API inside the isolated admin origin. */
export function adminMeetingHref(id: number, roomName: string, isolated: boolean): string | null {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  if (!isolated) return `/visio/${id}`;
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(roomName)) return null;
  return `https://meet.jit.si/${encodeURIComponent(roomName)}`;
}
