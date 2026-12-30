import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../src/web-home.css",import.meta.url),"utf8").replace(/\/\*[\s\S]*?\*\//g,"");
const main=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
const scope="body:not(.app-mode):has(> main > .intro)";
test("homepage refinement is scoped away from installed app and other routes",()=>{
  assert.match(main,/import "\.\/web-home\.css"/);
  const selectors= [...css.matchAll(/(?:^|[{}])\s*([^{}]+?)\s*\{/g)].map(m=>m[1].trim()).filter(s=>!s.startsWith("@media"));
  assert.ok(selectors.length>30);
  for(const list of selectors) for(const selector of list.split(",")) {
    assert.ok(selector.trim().startsWith(scope), `unscoped selector: ${selector}`);
  }
});
test("homepage guards circular stats containment, non-overhanging map, and shrinking layout tracks",()=>{
  assert.match(css,/\.hero-description \.stats\s*\{[^}]*position: relative/);
  assert.match(css,/\.realm-map\s*\{[^}]*transform: none/);
  assert.match(css,/\.hero-tabs\s*\{[^}]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css,/@media \(max-width: 780px\)[\s\S]*?\.hero-tabs\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css,/\.contact form \.check\s*\{ display: block/);
  assert.match(css,/@media \(max-width: 520px\)[\s\S]*?\.install-app:not\(\[hidden\]\)\s*\{[^}]*grid-column: 1\/-1/);
});
