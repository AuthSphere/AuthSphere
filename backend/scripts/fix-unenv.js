import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const candidates = [
  path.join(
    __dirname,
    "../node_modules/unenv/dist/runtime/npm/whatwg-url/index.mjs",
  ),
  path.join(
    __dirname,
    "../../node_modules/unenv/dist/runtime/npm/whatwg-url/index.mjs",
  ),
];

const targetPath = candidates.find((p) => fs.existsSync(p));

if (targetPath) {
  let content = fs.readFileSync(targetPath, "utf8");
  if (!content.includes("export default")) {
    content += `
export default {
  URL,
  URLSearchParams,
  parseURL,
  basicURLParse,
  serializeURL,
  serializeHost,
  serializeInteger,
  serializeURLOrigin,
  setTheUsername,
  setThePassword,
  cannotHaveAUsernamePasswordPort,
  percentDecodeBytes,
  percentDecodeString
};
`;
    fs.writeFileSync(targetPath, content);
    console.log(`Fixed unenv whatwg-url polyfill at ${targetPath}`);
  } else {
    console.log("unenv whatwg-url polyfill already fixed.");
  }
} else {
  console.log("unenv whatwg-url polyfill not found.");
}
