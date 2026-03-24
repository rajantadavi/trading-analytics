/**
 * clsx + tailwind-merge utility — combine class names safely.
 * Prevents Tailwind class conflicts when merging conditional classes.
 */
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
