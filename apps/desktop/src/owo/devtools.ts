// owo: dev builds keep DevTools closed unless asked; cmd+opt+i still opens it any time.
export function owoOpenDevToolsOnLaunch(): boolean {
  return process.env.OWO_DEVTOOLS === "1";
}
