import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { calculateWrapped } from "../src/stats/wrapped.ts";
import { INPUT_OPTIONS, createRequest } from "./request-input.ts";

const { values } = parseArgs({
  options: {
    ...INPUT_OPTIONS,
    output: { type: "string", default: "out/stats" },
  },
});

const request = createRequest(values);
const userIds = new Set(request.links.map((link) => link.userId));

mkdirSync(values.output, { recursive: true });

for (const userId of [null, ...userIds]) {
  const wrapped = calculateWrapped({ ...request, userId });

  if (wrapped === null) {
    continue;
  }

  const name = userId === null ? "server" : `user-${userId}`;
  const path = join(values.output, `${name}.json`);
  writeFileSync(path, `${JSON.stringify(wrapped, null, 2)}\n`);
  console.log(path);
}
