import type { Office } from "@alexa-medika/shared";

const integerFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const OFFICE_LABELS: Record<Office, string> = {
  jakarta: "Jakarta",
  surabaya: "Surabaya",
};

export function formatIdr(amount: number): string {
  return `Rp ${integerFormatter.format(amount)}`;
}

export function formatCompactIdr(amount: number): string {
  return `Rp ${compactFormatter.format(amount)}`;
}

export function formatInteger(value: number): string {
  return integerFormatter.format(value);
}

export function formatMonthLabel(monthKey: string): string {
  const [yearPart, monthPart] = monthKey.split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return monthKey;
  }
  return monthFormatter.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatOfficeLabel(office: Office): string {
  return OFFICE_LABELS[office];
}

export function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return dateFormatter.format(date);
}
