/**
 * cn — 合并 className(零依赖)
 * 支持条件类名,与 Tailwind 配合。
 */

export type ClassValue = string | number | null | undefined | false;

export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
