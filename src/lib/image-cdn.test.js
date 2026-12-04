import { test, expect } from "bun:test";
import { cdnImage } from "./image-cdn.ts";
const S = "https://abc.supabase.co/storage/v1/object/public/product-images/a.jpg";
test("storage images go through CDN as webp", () => {
  const u = cdnImage(S, 600);
  expect(u.startsWith("https://wsrv.nl/?")).toBe(true);
  expect(u).toContain("output=webp");
  expect(u).toContain("w=600");
});
test("sizes collapse into two shared cache variants", () => {
  expect(cdnImage(S, 120)).toBe(cdnImage(S, 600));
  expect(cdnImage(S, 1200, 80)).toBe(cdnImage(S, 1920, 80));
  expect(cdnImage(S, 1200)).toContain("w=1600");
});
test("gifs and external urls stay untouched", () => {
  expect(cdnImage(S.replace(".jpg", ".gif"))).toBe(S.replace(".jpg", ".gif"));
  expect(cdnImage("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  expect(cdnImage(null)).toBe("");
});
