export type ClassValue = string | false | null | undefined;

/** 拼接 className,跳过假值。零依赖,避免引入 clsx。 */
export function cx(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
