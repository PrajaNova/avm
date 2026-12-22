import React from 'react';
import { Copy } from 'lucide-react';
import { INSTALL_METHODS } from '../data/guideData';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './ui/RadixPrimitives';

interface TerminalInstallBoxProps {
  onCopy: (text: string) => void;
}

/**
 * Multi-platform install switcher built with Radix UI Tabs for keyboard-accessible selection.
 */
export const TerminalInstallBox: React.FC<TerminalInstallBoxProps> = ({ onCopy }) => {
  return (
    <Tabs
      defaultValue={INSTALL_METHODS[0].id}
      className="w-full min-w-0 overflow-hidden rounded-lg border border-line bg-page shadow-sm"
    >
      <div className="border-b border-line bg-muted/40 p-2">
        <TabsList aria-label="Install method" className="w-full justify-start border-0 bg-transparent p-0">
          {INSTALL_METHODS.map((method) => (
            <TabsTrigger key={method.id} value={method.id}>
              <span>{method.name}</span>
              {method.tag && (
                <span className="hidden text-xs font-normal text-secondary sm:inline">
                  {method.tag}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {INSTALL_METHODS.map((method) => (
        <TabsContent key={method.id} value={method.id}>
          <div className="flex items-center gap-3 px-5 py-5 font-mono">
            <span className="select-none text-lg text-accent">$</span>
            <div className="min-w-0 flex-1 overflow-x-auto">
              <span className="select-all whitespace-nowrap text-base text-ink sm:text-lg">
                {method.command}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onCopy(method.command)}
              className="button-primary shrink-0 !min-h-10 !px-4 !py-2 font-sans"
              aria-label={`Copy ${method.name} install command`}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy</span>
            </button>
          </div>
          <p className="border-t border-line px-5 py-3 text-sm text-secondary">
            {method.description}
          </p>
        </TabsContent>
      ))}
    </Tabs>
  );
};
