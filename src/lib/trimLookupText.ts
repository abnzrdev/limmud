export function trimLookupText(value: string): string {
  return value.trim().replace(/^[^\p{L}\p{N}'’-]+|[^\p{L}\p{N}'’-]+$/gu, "");
}
