import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");

function read(relativePath: string) {
  return readFileSync(resolve(root, relativePath), "utf8");
}

describe("Melha user-facing branding", () => {
  it("shows Melha in the Android application labels", () => {
    const strings = read("src-tauri/gen/android/app/src/main/res/values/strings.xml");
    expect(strings).toContain('<string name="app_name">"Melha"</string>');
    expect(strings).toContain('<string name="main_activity_title">"Melha"</string>');
    expect(strings).not.toContain("Limmud");
  });

  it("keeps compatibility-sensitive identifiers unchanged", () => {
    const tauri = read("src-tauri/tauri.conf.json");
    const paths = read("src-tauri/src/fs_paths.rs");
    expect(tauri).toContain('"productName": "Melha"');
    expect(tauri).toContain('"identifier": "com.abnzr.limmud"');
    expect(paths).toContain('const APP_CONFIG_DIR_NAME: &str = "Limmud"');
  });
});
