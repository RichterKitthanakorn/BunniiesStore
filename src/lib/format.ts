export function formatPriceThb(price: number): string {
  if (!Number.isFinite(price)) return "฿0";
  return `฿${new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 2,
  }).format(price)}`;
}

export function formatThaiDateTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat("th-TH", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return isoString;
  }
}

export function formatThaiDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat("th-TH", {
      day: "numeric",
      month: "short",
      year: "2-digit",
    }).format(date);
  } catch {
    return isoString;
  }
}
