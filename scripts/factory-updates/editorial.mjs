import { spawnSync } from "node:child_process";

const endpoint = "http://127.0.0.1:8091/v1/chat/completions";
const seconds = 600;

export function requestEditorial(payload, execute = spawnSync) {
  const args = [
    "--silent", "--show-error", "--fail", "--noproxy", "*",
    "--connect-timeout", "10", "--max-time", String(seconds),
    "--header", "Content-Type: application/json", "--data-binary", "@-", endpoint,
  ];
  const options = {
    input: JSON.stringify(payload), encoding: "utf8", maxBuffer: 2 * 1024 * 1024,
    timeout: (seconds + 10) * 1000, env: { PATH: process.env.PATH },
  };
  // A hosted CPU can take more than five minutes to return the first byte.
  // Send the same input again on a transport timeout or an interrupted connection.
  let response = execute("curl", args, options);
  if ([28, 52, 56].includes(response.status) || response.error?.code === "ETIMEDOUT") {
    console.log("Retrying one interrupted request to the hosted editorial model.");
    response = execute("curl", args, options);
  }
  if (response.status !== 0) {
    throw new Error("The editorial model request failed (" + (response.status ?? response.error?.code ?? "interrupted") + ").");
  }
  return JSON.parse(response.stdout);
}
