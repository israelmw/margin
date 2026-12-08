import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(minor: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatBps(bps: number, digits = 1): string {
  return `${(bps / 100).toFixed(digits)}%`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function relativeTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60000);
  const hours = Math.round(abs / 3600000);
  const days = Math.round(abs / 86400000);
  const suffix = diff >= 0 ? "from now" : "ago";
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ${suffix}`;
  if (hours < 24) return `${hours}h ${suffix}`;
  return `${days}d ${suffix}`;
}

export function severityColor(severity: string): string {
  switch (severity) {
    case "critical":
      return "text-danger border-danger/30 bg-danger/10";
    case "high":
      return "text-warn border-warn/30 bg-warn/10";
    case "medium":
      return "text-info border-info/30 bg-info/10";
    default:
      return "text-muted border-line bg-white/5";
  }
}

export function statusColor(status: string): string {
  switch (status) {
    case "connected":
    case "executed":
    case "completed":
    case "succeeded":
    case "verified":
    case "approved":
      return "text-lime border-lime/30 bg-lime/10";
    case "pending":
    case "awaiting_approval":
    case "investigating":
    case "running":
    case "scheduled":
      return "text-warn border-warn/30 bg-warn/10";
    case "failed":
    case "rejected":
    case "critical":
      return "text-danger border-danger/30 bg-danger/10";
    default:
      return "text-muted border-line bg-white/5";
  }
}