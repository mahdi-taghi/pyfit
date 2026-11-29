export interface UserDisplayInfo {
  email?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

export function getInitials(user: UserDisplayInfo | null | undefined): string {
  if (!user) return "?";
  if (user.first_name && user.last_name) {
    return (user.first_name[0] + user.last_name[0]).toUpperCase();
  }
  if (user.first_name) return user.first_name.slice(0, 2).toUpperCase();
  if (user.username) return user.username.slice(0, 2).toUpperCase();
  if (!user.email) return "?";
  return user.email.split("@")[0].slice(0, 2).toUpperCase();
}

export function getDisplayName(user: UserDisplayInfo | null | undefined): string {
  if (!user) return "Athlete";
  if (user.first_name) {
    return user.last_name ? `${user.first_name} ${user.last_name}` : user.first_name;
  }
  if (user.username) return user.username;
  return user.email?.split("@")[0] ?? "Athlete";
}

export function formatRole(role?: string): string {
  switch (role) {
    case "coach":
      return "Coach";
    case "trainer":
      return "Trainer";
    case "user":
      return "Member";
    default:
      return "Member";
  }
}
