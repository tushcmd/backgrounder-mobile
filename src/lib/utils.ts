import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
export const MONO = "font-mono ios:font-[family-name:Menlo]"

/** Keeps content readable on tablets: full width on phones, centred up to 768px. */
export const PAGE = "w-full max-w-[768px] self-center"
