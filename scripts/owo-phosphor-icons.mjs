#!/usr/bin/env node
// owo: writes apps/web/src/owo/icons/lucidePhosphor.ts, which the web build swaps in for
// lucide-react (apps/web/vite/owoIcons.ts): each Lucide icon below drawn with Phosphor's regular
// and fill glyphs. Lucide icons not listed keep their own glyph.
// Run: node scripts/owo-phosphor-icons.mjs  (fetches @phosphor-icons/core, MIT, with npm pack)
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

const CORE_VERSION = "2.1.1";
const OUT = new URL("../apps/web/src/owo/icons/lucidePhosphor.ts", import.meta.url);

// Lucide name (no Icon suffix) -> Phosphor file name, optionally with an SVG transform.
const FLIP_X = "matrix(-1 0 0 1 256 0)";
const TURN_LEFT = "rotate(-90 128 128)";
/** @type {Record<string, string | [string, string]>} */
const MAP = {
  Activity: "pulse",
  AlarmClock: "alarm",
  AlarmClockCheck: "alarm",
  AlertTriangle: "warning",
  AppWindow: "app-window",
  Archive: "archive",
  ArchiveX: "archive",
  ArrowDown01: "sort-ascending",
  ArrowDown: "arrow-down",
  ArrowDownUp: "arrows-down-up",
  ArrowLeft: "arrow-left",
  ArrowRight: "arrow-right",
  ArrowRightLeft: "arrows-left-right",
  ArrowUpCircle: "arrow-circle-up",
  ArrowUpDown: "arrows-down-up",
  ArrowUp: "arrow-up",
  ArrowUpLeft: "arrow-up-left",
  ArrowUpRight: "arrow-up-right",
  AtSign: "at",
  AudioLines: "waveform",
  Battery: "battery-empty",
  Blocks: "squares-four",
  BookOpen: "book-open",
  Bookmark: "bookmark-simple",
  Bot: "robot",
  Box: "cube",
  Brain: "brain",
  Bug: "bug",
  Building: "buildings",
  Cable: "plugs",
  CalendarClock: "calendar-dots",
  Calendar: "calendar-blank",
  Camera: "camera",
  ChartNoAxesColumn: "chart-bar",
  Check: "check",
  CheckCircle2: "check-circle",
  ChevronDown: "caret-down",
  ChevronLeft: "caret-left",
  ChevronRight: "caret-right",
  ChevronUp: "caret-up",
  ChevronsDownUp: "arrows-in-line-vertical",
  ChevronsUpDown: "caret-up-down",
  CircleAlert: "warning-circle",
  CircleArrowUp: "arrow-circle-up",
  CircleCheck: "check-circle",
  CircleDashed: "circle-dashed",
  CircleDotDashed: "circle-dashed",
  CircleDot: "record",
  CircleHelp: "question",
  Circle: "circle",
  CircleSlash: "prohibit",
  CircleStop: "stop-circle",
  CircleX: "x-circle",
  ClipboardCopy: "clipboard",
  Clock3: "clock",
  Clock: "clock",
  CloudDownload: "cloud-arrow-down",
  Cloud: "cloud",
  CloudUpload: "cloud-arrow-up",
  Code2: "code",
  Code: "code-simple",
  Columns2: "columns",
  Copy: "copy",
  CornerLeftUp: "arrow-elbow-left-up",
  CornerUpRight: "arrow-bend-up-right",
  Cpu: "cpu",
  Database: "database",
  Download: "download-simple",
  Ellipsis: "dots-three",
  Eraser: "eraser",
  ExternalLink: "arrow-square-out",
  Eye: "eye",
  EyeOff: "eye-slash",
  FileCode2: "file-code",
  File: "file",
  FileJson: "brackets-curly",
  FileSearch: "file-magnifying-glass",
  FileSpreadsheet: "file-xls",
  FileText: "file-text",
  Files: "files",
  Film: "film-strip",
  FlaskConical: "flask",
  FoldVertical: "arrows-in-line-vertical",
  FolderClosed: "folder",
  FolderCode: "folder",
  FolderGit2: "folder",
  FolderGit: "folder",
  Folder: "folder",
  FolderOpen: "folder-open",
  FolderPlus: "folder-plus",
  FolderTree: "tree-structure",
  Gauge: "gauge",
  GitBranch: "git-branch",
  GitBranchPlus: "git-branch",
  GitCommitHorizontal: "git-commit",
  GitCommit: "git-commit",
  GitFork: "git-fork",
  GitMerge: "git-merge",
  GitPullRequestArrow: "git-pull-request",
  Globe: "globe",
  Globe2: "globe",
  GripVertical: "dots-six-vertical",
  Hammer: "hammer",
  HardDrive: "hard-drive",
  Hash: "hash",
  History: "clock-counter-clockwise",
  Home: "house",
  Hourglass: "hourglass",
  Image: "image",
  Inbox: "tray",
  Info: "info",
  KeyRound: "key",
  Keyboard: "keyboard",
  Languages: "translate",
  Laptop: "laptop",
  Layers3: "stack",
  Layers: "stack",
  Lightbulb: "lightbulb",
  Link2: "link-simple",
  Link2Off: "link-simple-break",
  Link: "link",
  ListChecks: "list-checks",
  ListFilter: "funnel-simple",
  ListPlus: "list-plus",
  ListTodo: "list-checks",
  ListTree: "tree-view",
  LoaderCircle: "circle-notch",
  Lock: "lock",
  LockOpen: "lock-open",
  LogIn: "sign-in",
  Mail: "envelope",
  MailOpen: "envelope-open",
  Maximize: "corners-out",
  Maximize2: "arrows-out",
  MemoryStick: "memory",
  MessageCircle: "chat-circle",
  MessageSquare: "chat-centered",
  MessageSquareText: "chat-centered-text",
  MessageSquareOff: "chat-centered-slash",
  MessageSquarePlus: "chat-centered-dots",
  MessagesSquare: "chats",
  Mic: "microphone",
  MicOff: "microphone-slash",
  Minimize2: "arrows-in",
  Minus: "minus",
  Monitor: "monitor",
  Moon: "moon",
  MoreHorizontal: "dots-three",
  MoreVertical: "dots-three-vertical",
  MousePointer2: "cursor",
  MousePointerClick: "cursor-click",
  OctagonAlert: "warning-octagon",
  OctagonX: "x-circle",
  Package: "package",
  PackagePlus: "package",
  Paintbrush: "paint-brush",
  Palette: "palette",
  PanelBottom: ["sidebar-simple", TURN_LEFT],
  PanelLeftClose: "sidebar-simple",
  PanelLeft: "sidebar-simple",
  PanelRight: ["sidebar-simple", FLIP_X],
  PanelsTopLeft: "layout",
  Paperclip: "paperclip",
  Pause: "pause",
  PenLine: "pencil-line",
  Pencil: "pencil-simple",
  PictureInPicture2: "picture-in-picture",
  Pilcrow: "paragraph",
  Pin: "push-pin",
  PinOff: "push-pin-slash",
  Play: "play",
  Plug2: "plug",
  Plug: "plug",
  Plus: "plus",
  Power: "power",
  Presentation: "presentation",
  QrCode: "qr-code",
  Quote: "quotes",
  RadioTower: "broadcast",
  Redo2: "arrow-u-up-right",
  RefreshCw: "arrows-clockwise",
  Reply: "arrow-bend-up-left",
  RotateCcw: "arrow-counter-clockwise",
  RotateCw: "arrow-clockwise",
  Route: "path",
  Rows3: "rows",
  Scale: "scales",
  Scan: "scan",
  ScrollText: "scroll",
  Search: "magnifying-glass",
  Send: "paper-plane-tilt",
  Server: "hard-drives",
  Settings2: "sliders-horizontal",
  Settings: "gear",
  ShieldCheck: "shield-check",
  Shield: "shield",
  ShieldOff: "shield-slash",
  SlidersHorizontal: "sliders-horizontal",
  Smartphone: "device-mobile",
  SmilePlus: "smiley",
  Square: "square",
  SquareArrowOutUpRight: "arrow-square-out",
  SquarePen: "note-pencil",
  SquareSplitHorizontal: "square-split-horizontal",
  SquareSplitVertical: "square-split-vertical",
  Star: "star",
  Sun: "sun",
  Table2: "table",
  Tag: "tag",
  Target: "target",
  Terminal: "terminal",
  TerminalSquare: "terminal-window",
  Text: "text-align-left",
  Ticket: "ticket",
  Timer: "timer",
  Trash2: "trash",
  TrendingDown: "trend-down",
  TrendingUp: "trend-up",
  TriangleAlert: "warning",
  Type: "text-t",
  Undo2: "arrow-u-up-left",
  UnfoldVertical: "arrows-out-line-vertical",
  Unlink2: "link-simple-break",
  Unlink: "link-break",
  Unplug: "plugs",
  Upload: "upload-simple",
  UserCheck: "user-check",
  User: "user",
  UserPlus: "user-plus",
  UserRound: "user",
  UserRoundX: "user-minus",
  Users: "users",
  Volume2: "speaker-high",
  VolumeOff: "speaker-slash",
  WifiOff: "wifi-slash",
  Workflow: "flow-arrow",
  Wrench: "wrench",
  X: "x",
  XCircle: "x-circle",
  Zap: "lightning",
};

function corePackage() {
  const dir = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "owo-phosphor-"));
  NodeChildProcess.execFileSync(
    "npm",
    ["pack", `@phosphor-icons/core@${CORE_VERSION}`, "--silent"],
    { cwd: dir },
  );
  NodeChildProcess.execFileSync("tar", ["xzf", `phosphor-icons-core-${CORE_VERSION}.tgz`], {
    cwd: dir,
  });
  return NodePath.join(dir, "package");
}

const root = process.argv[2] ?? corePackage();
const paths = (weight, name) => {
  const file = NodePath.join(
    root,
    "assets",
    weight,
    weight === "regular" ? `${name}.svg` : `${name}-${weight}.svg`,
  );
  if (!NodeFS.existsSync(file)) throw new Error(`no Phosphor ${weight} glyph "${name}"`);
  const svg = NodeFS.readFileSync(file, "utf8");
  const body = svg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, "");
  const ds = [...body.matchAll(/<path d="([^"]*)"\/>/g)].map((match) => match[1]);
  if (ds.join("").length === 0 || body.replace(/<path d="[^"]*"\/>/g, "") !== "")
    throw new Error(`Phosphor ${weight} glyph "${name}" isn't plain paths`);
  return ds;
};

const kebab = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const glyphs = new Map();
const glyph = (name) => {
  if (!glyphs.has(name)) {
    const id = `glyph${glyphs.size}`;
    glyphs.set(name, id);
    lines.unshift(
      `const ${id} = [${JSON.stringify(paths("regular", name))}, ${JSON.stringify(paths("fill", name))}] as const;`,
    );
  }
  return glyphs.get(name);
};
const lines = [];
const icons = [];
for (const [lucide, target] of Object.entries(MAP).sort(([a], [b]) => a.localeCompare(b))) {
  const [name, transform] = typeof target === "string" ? [target, undefined] : target;
  const id = glyph(name);
  const args = [
    JSON.stringify(kebab(lucide)),
    `${id}[0]`,
    `${id}[1]`,
    ...(transform ? [JSON.stringify(transform)] : []),
  ];
  icons.push(
    `export const ${lucide}Icon = phosphorIcon(${args.join(", ")});`,
    `export { ${lucide}Icon as ${lucide}, ${lucide}Icon as Lucide${lucide} };`,
  );
}

NodeFS.writeFileSync(
  OUT,
  `// owo: generated by scripts/owo-phosphor-icons.mjs from @phosphor-icons/core ${CORE_VERSION} (MIT).
// Do not edit; change the map there and rerun it.
/* oxlint-disable */
export * from "lucide-react";
import { phosphorIcon } from "./phosphorIcon";

${lines.join("\n")}

${icons.join("\n")}
`,
);
console.log(`wrote ${Object.keys(MAP).length} icons to ${OUT.pathname}`);
