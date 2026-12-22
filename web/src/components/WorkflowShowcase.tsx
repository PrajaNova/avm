import React from 'react';
import { Copy, FileCode2, Layers, ShieldCheck, Smartphone, Terminal } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/RadixPrimitives';

interface WorkflowScenario {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  configFile: string;
  configBody: string;
  commandToCopy: string;
  terminalLines: { kind: 'cmd' | 'out' | 'comment'; text: string }[];
}

const SCENARIOS: WorkflowScenario[] = [
  {
    id: 'runtimes',
    label: 'Runtimes & Auto-Switch',
    icon: Layers,
    summary: 'Pin Node.js, Java, and Python per repository—or keep your existing .nvmrc, .python-version, and .tool-versions untouched.',
    configFile: '.avm.json',
    configBody: `{
  "tools": {
    "node": "22.14.0",
    "java": "temurin-21",
    "python": "3.12.3"
  }
}`,
    commandToCopy: 'avm which node',
    terminalLines: [
      { kind: 'comment', text: '# Reads .avm.json, .nvmrc, .sdkmanrc, .python-version automatically' },
      { kind: 'cmd', text: 'avm which node' },
      { kind: 'out', text: "tool 'node': 22.14.0 (from ./.avm.json)" },
      { kind: 'cmd', text: 'avm x node@18 -- npm test' },
      { kind: 'out', text: '✓ Runs tests on Node 18 without touching your project pin' },
    ],
  },
  {
    id: 'env',
    label: 'Env & Profiles',
    icon: ShieldCheck,
    summary: 'Keep environment variables beside your code with layered profiles (ci, staging) and automatic cleanup when you leave the directory.',
    configFile: '.avm.staging.json',
    configBody: `{
  "env": {
    "NODE_ENV": "staging",
    "API_URL": "https://staging.example.com"
  }
}`,
    commandToCopy: 'avm --env staging run build',
    terminalLines: [
      { kind: 'comment', text: '# Cloned repos stay blocked until you inspect and trust them' },
      { kind: 'cmd', text: 'avm trust' },
      { kind: 'out', text: 'env NODE_ENV=development · alias dev → pnpm run dev\n✓ Trusted ~/code/my-app/.avm.json' },
      { kind: 'cmd', text: 'avm --env staging run build' },
      { kind: 'out', text: '✓ Injects JAVA_HOME + staging env, restores original values on exit' },
    ],
  },
  {
    id: 'aliases',
    label: 'Aliases & Scripts',
    icon: Terminal,
    summary: 'Run team aliases and package.json scripts with one short command, or type bare avm to open the interactive TUI picker.',
    configFile: '.avm.json',
    configBody: `{
  "tools": { "node": "22" },
  "aliases": {
    "dev": "pnpm run dev --filter web",
    "lint": "pnpm run lint && cargo clippy"
  }
}`,
    commandToCopy: 'avm dev',
    terminalLines: [
      { kind: 'comment', text: '# Every teammate runs the exact same command and runtime' },
      { kind: 'cmd', text: 'avm dev' },
      { kind: 'out', text: '> vite dev --port 3000  (node 22.14.0)' },
      { kind: 'comment', text: '# Global npm -g CLIs still work when you switch local Node versions' },
      { kind: 'cmd', text: 'avm' },
      { kind: 'out', text: '▸ Interactive picker: select an alias or switch tool versions' },
    ],
  },
  {
    id: 'android',
    label: 'Android SDK & AVD',
    icon: Smartphone,
    summary: 'Install Android API levels, export ANDROID_HOME automatically, and create or boot virtual devices from the same CLI.',
    configFile: '.avm.json',
    configBody: `{
  "tools": {
    "java": "17",
    "android": "34"
  },
  "aliases": {
    "apk": "./gradlew assembleRelease"
  }
}`,
    commandToCopy: 'avm android avd create pixel-34 --api 34 --device pixel_6',
    terminalLines: [
      { kind: 'cmd', text: 'avm plugin install android && avm android install 34' },
      { kind: 'out', text: '✓ Installed cmdline-tools, platform-tools, build-tools & system-image' },
      { kind: 'cmd', text: 'avm android avd create pixel-34 --api 34 --device pixel_6' },
      { kind: 'cmd', text: 'avm android avd start pixel-34' },
      { kind: 'out', text: '✓ Booting pixel-34 with managed ANDROID_HOME & JAVA_HOME' },
    ],
  },
];

interface WorkflowShowcaseProps {
  onCopy: (text: string) => void;
}

/**
 * Interactive tabbed showcase highlighting AVM's core workflows using Radix UI Tabs.
 */
export const WorkflowShowcase: React.FC<WorkflowShowcaseProps> = ({ onCopy }) => {
  return (
    <Tabs defaultValue={SCENARIOS[0].id} className="w-full">
      <TabsList aria-label="AVM workflow scenarios" className="mb-6 w-full justify-start">
        {SCENARIOS.map(({ id, label, icon: Icon }) => (
          <TabsTrigger key={id} value={id} className="flex-1 sm:flex-none">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </TabsTrigger>
        ))}
      </TabsList>

      {SCENARIOS.map((scenario) => (
        <TabsContent key={scenario.id} value={scenario.id}>
          <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-6 py-4">
              <p className="max-w-2xl text-sm text-secondary">{scenario.summary}</p>
              <button
                type="button"
                onClick={() => onCopy(scenario.commandToCopy)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line bg-page px-3 py-1.5 font-mono text-xs text-ink transition-colors hover:border-accent hover:text-accent"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy command</span>
              </button>
            </div>

            <div className="grid lg:grid-cols-[0.85fr_1.15fr]">
              {/* Config snippet panel */}
              <div className="border-b border-line lg:border-b-0 lg:border-r">
                <div className="flex items-center justify-between border-b border-line px-5 py-2.5 text-xs text-secondary">
                  <span className="flex items-center gap-2 font-mono">
                    <FileCode2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    {scenario.configFile}
                  </span>
                  <span>Project config</span>
                </div>
                <pre className="p-5 font-mono text-xs leading-6 text-ink sm:text-sm">
                  <code>{scenario.configBody}</code>
                </pre>
              </div>

              {/* Simulated terminal output panel */}
              <div className="terminal-surface flex flex-col">
                <div className="flex items-center gap-2 border-b border-line px-5 py-2.5 text-xs text-secondary">
                  <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span className="font-mono">Terminal</span>
                </div>
                <div className="space-y-2 p-5 font-mono text-xs leading-6 sm:text-sm">
                  {scenario.terminalLines.map((line, index) => {
                    if (line.kind === 'comment') {
                      return (
                        <div key={index} className="select-none italic text-secondary">
                          {line.text}
                        </div>
                      );
                    }
                    if (line.kind === 'cmd') {
                      return (
                        <div key={index} className="font-medium text-ink">
                          <span className="select-none text-accent">$ </span>
                          {line.text}
                        </div>
                      );
                    }
                    return (
                      <div key={index} className="whitespace-pre-wrap pl-4 text-secondary">
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
};
