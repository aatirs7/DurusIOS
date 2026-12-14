/*
  Builds the web app for the durus-app Vercel project (app.durus.space).

  node web/build.js [outDir]    default outDir: dist-web

  Exports the static web build (expo export --platform web) and copies
  web/vercel.json beside it, so the folder deploys as it is:
  vercel deploy <outDir> --prod --project durus-app. The EXPO_PUBLIC_ values are read from the
  environment first, then .env.local; for a launch build use the production
  ones (eas env:pull --environment production).
*/
/* global __dirname */
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.resolve(root, process.argv[2] || "dist-web");
fs.rmSync(out, { recursive: true, force: true });
execSync(`npx expo export --platform web --clear --output-dir "${out}"`, { cwd: root, stdio: "inherit" });
fs.copyFileSync(path.join(__dirname, "vercel.json"), path.join(out, "vercel.json"));
/* The CLI leaves out any node_modules folder by default, and the export keeps
   fonts and the SQLite wasm under assets/node_modules/: keep them. */
fs.writeFileSync(path.join(out, ".vercelignore"), "!node_modules\n!**/node_modules/**\n");
console.log(`Ready to deploy: ${out}`);
