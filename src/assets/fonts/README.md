# Melha typography

Melha uses Trench Slab Medium for headings and General Sans for UI text when available. Home uses General Sans for both headings and UI text, with bundled Geist as its fallback. Other screens fall back to Georgia and Inter. Both bundled fonts use the SIL Open Font License.

For a private local build, obtain the fonts directly from Fontshare under the ITF Free Font License. [Trench Slab](https://www.fontshare.com/fonts/trench-slab), [General Sans](https://www.fontshare.com/fonts/general-sans), [ITF Free Font License](https://www.fontshare.com/licenses/fs-1-1)

Install the fonts locally, or copy `TrenchSlab-Medium.woff2` and `GeneralSans-Variable.woff2` into the ignored `src/assets/fonts/local/` directory. Add this stylesheet to the same directory.

```css
@font-face {
  font-family: "Trench Slab";
  src: url("./TrenchSlab-Medium.woff2") format("woff2");
  font-weight: 500;
  font-display: swap;
}

@font-face {
  font-family: "General Sans";
  src: url("./GeneralSans-Variable.woff2") format("woff2");
  font-weight: 200 700;
  font-display: swap;
}
```

Keep the Fontshare files out of public source and builds unless your license permits redistribution. Run the native appearance check with `--local-fonts` to verify the files loaded in a private build.
