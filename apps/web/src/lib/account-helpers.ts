export interface FriendlyDeviceInfo {
  deviceName: string;
  browser: string;
  os: string;
  deviceType: "Desktop" | "Mobile" | "Tablet" | "Browser";
}

export interface AccountCheckupItem {
  id: string;
  label: string;
  detail: string;
  done: boolean;
  actionTab?: "profile" | "security" | "devices" | "role";
  actionLabel?: string;
}

export interface AccountSafetySummary {
  completedCount: number;
  totalCount: number;
  headline: string;
  items: AccountCheckupItem[];
}

export function parseFriendlyDevice(
  userAgent?: string | null
): FriendlyDeviceInfo {
  const ua = (userAgent ?? "").trim();
  if (!ua) {
    return {
      deviceName: "Web Browser",
      browser: "Web Browser",
      os: "Unknown OS",
      deviceType: "Browser",
    };
  }

  let browser = "Web Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Device";
  let deviceType: FriendlyDeviceInfo["deviceType"] = "Desktop";

  if (/iPhone/i.test(ua)) {
    os = "iPhone";
    deviceType = "Mobile";
  } else if (/iPad/i.test(ua)) {
    os = "iPad";
    deviceType = "Tablet";
  } else if (/Android/i.test(ua)) {
    os = "Android";
    deviceType = /Mobile/i.test(ua) ? "Mobile" : "Tablet";
  } else if (/Windows NT/i.test(ua)) {
    os = "Windows";
    deviceType = "Desktop";
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "Mac";
    deviceType = "Desktop";
  } else if (/CrOS/i.test(ua)) {
    os = "Chromebook";
    deviceType = "Desktop";
  } else if (/Linux/i.test(ua)) {
    os = "Linux";
    deviceType = "Desktop";
  }

  return {
    deviceName: os === "Device" ? browser : `${browser} on ${os}`,
    browser,
    os,
    deviceType,
  };
}

export function formatFriendlyIp(ip?: string | null): string {
  const raw = (ip ?? "").trim();
  if (!raw) return "Protected network";
  if (raw === "::1" || raw === "127.0.0.1" || raw.startsWith("::ffff:127.")) {
    return "Local device";
  }
  if (raw.includes(":") && raw.length > 20) {
    const parts = raw.split(":").filter(Boolean);
    if (parts.length >= 3) {
      return `${parts[0]}:${parts[1]}:…:${parts[parts.length - 1]}`;
    }
  }
  return raw;
}

export function formatFriendlyExpiry(
  expiresAt?: string | Date | null,
  nowMs: number = Date.now()
): string {
  if (!expiresAt) return "Active for 7 days";
  const dt = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  const targetMs = dt.getTime();
  if (!Number.isFinite(targetMs)) return "Active session";
  const diffDays = Math.ceil((targetMs - nowMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "Expiring soon";
  if (diffDays === 1) return "Active for 1 more day";
  if (diffDays <= 14) return `Active for ${diffDays} more days`;
  return `Active until ${dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export function getInitials(rawName: string): string {
  const cleaned = rawName
    .replace(/[^A-Za-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return "GG";
  if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
  return `${cleaned[0][0]}${cleaned[cleaned.length - 1][0]}`.toUpperCase();
}

export function formatFriendlyNameSuggestion(rawName: string): string | null {
  const trimmed = rawName.trim();
  if (!trimmed) return null;
  // Suggest cleanup if name contains digits, underscores, or ALL CAPS screaming
  const hasNonLetters = /[^A-Za-z\s]/.test(trimmed);
  const isAllCaps = trimmed.length >= 4 && trimmed === trimmed.toUpperCase();
  if (!hasNonLetters && !isAllCaps) return null;

  const words = trimmed
    .replace(/[^A-Za-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return null;

  const titleCased = words
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  return titleCased !== trimmed ? titleCased : null;
}

export function computeAccountSafetySummary(params: {
  emailVerified: boolean;
  hasGoogleLinked: boolean;
  hasPasswordLinked: boolean;
  sessionCount: number;
  displayName: string;
}): AccountSafetySummary {
  const needsNameCleanup = Boolean(
    formatFriendlyNameSuggestion(params.displayName)
  );
  const hasSignInMethod = params.hasGoogleLinked || params.hasPasswordLinked;
  const devicesClean = params.sessionCount > 0 && params.sessionCount <= 3;

  const items: AccountCheckupItem[] = [
    {
      id: "email",
      label: "Email address confirmed",
      detail: params.emailVerified
        ? "Your email is verified for account recovery and updates."
        : "Confirm your email so you can recover your account easily.",
      done: params.emailVerified,
      actionTab: "profile",
      actionLabel: "Verify email",
    },
    {
      id: "signin",
      label: "Sign-in protection active",
      detail:
        params.hasGoogleLinked && params.hasPasswordLinked
          ? "Both Google and Email sign-in are connected."
          : params.hasGoogleLinked
            ? "Signed in with Google. You can also set a backup password anytime."
            : "Signed in with Email & Password. Link Google for 1-click sign-in.",
      done: hasSignInMethod,
      actionTab: "security",
      actionLabel: "Manage sign-in",
    },
    {
      id: "profile_name",
      label: "Friendly display name",
      detail: needsNameCleanup
        ? "Your name includes numbers or formatting — tidy it up for your whiteboard & dashboard."
        : "Your display name looks great across your classes.",
      done: !needsNameCleanup,
      actionTab: "profile",
      actionLabel: "Edit name",
    },
    {
      id: "devices",
      label: "Active devices reviewed",
      detail:
        params.sessionCount <= 1
          ? "Only this device is currently signed in."
          : `${params.sessionCount} devices are currently signed in.`,
      done: devicesClean,
      actionTab: "devices",
      actionLabel: "Review devices",
    },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const headline =
    completedCount === items.length
      ? "Your account is in great shape"
      : `${completedCount} of ${items.length} account steps complete`;

  return {
    completedCount,
    totalCount: items.length,
    headline,
    items,
  };
}
