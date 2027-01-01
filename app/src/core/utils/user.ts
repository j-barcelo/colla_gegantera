export interface UserHandleSource {
  username?: string | null;
  email?: string | null;
  name?: string | null;
}

export function formatUserHandle(user: UserHandleSource | null | undefined): string {
  if (user?.username) return `#${user.username.replace(/^#/, '')}`;
  if (user?.email) return `#${user.email.split('@')[0]}`;
  if (user?.name) return `#${user.name.toLowerCase().replace(/\s+/g, '')}`;
  return '#usuari';
}
