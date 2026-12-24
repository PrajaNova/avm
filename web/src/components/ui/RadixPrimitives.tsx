import React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as AccordionPrimitive from '@radix-ui/react-accordion';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { ChevronDown, Info } from 'lucide-react';

/**
 * Accessible Tabs root wrapper built on Radix UI.
 */
export const Tabs = TabsPrimitive.Root;

/**
 * Styled horizontal tab list aligned with AVM design tokens.
 */
export const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={`inline-flex flex-wrap items-center gap-1 rounded-lg border border-line bg-muted/60 p-1 ${className}`}
    {...props}
  />
));
TabsList.displayName = 'TabsList';

/**
 * Interactive tab trigger with keyboard navigation and active-state styling.
 */
export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium text-secondary transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent data-[state=active]:border data-[state=active]:border-line data-[state=active]:bg-surface data-[state=active]:text-accent data-[state=active]:shadow-sm ${className}`}
    {...props}
  />
));
TabsTrigger.displayName = 'TabsTrigger';

/**
 * Tab panel container for active tab content.
 */
export const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className = '', ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={`focus-visible:outline-none ${className}`}
    {...props}
  />
));
TabsContent.displayName = 'TabsContent';

/**
 * Accessible Accordion root wrapper built on Radix UI.
 */
export const Accordion = AccordionPrimitive.Root;

/**
 * Individual accordion row with subtle bottom border divider.
 */
export const AccordionItem = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>
>(({ className = '', ...props }, ref) => (
  <AccordionPrimitive.Item
    ref={ref}
    className={`border-b border-line ${className}`}
    {...props}
  />
));
AccordionItem.displayName = 'AccordionItem';

/**
 * Accordion header trigger with animated chevron indicator.
 */
export const AccordionTrigger = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger>
>(({ className = '', children, ...props }, ref) => (
  <AccordionPrimitive.Header className="flex">
    <AccordionPrimitive.Trigger
      ref={ref}
      className={`group flex flex-1 items-center justify-between gap-4 py-5 text-left text-base font-medium text-ink transition-colors hover:text-accent ${className}`}
      {...props}
    >
      <span>{children}</span>
      <ChevronDown
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-secondary transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-accent"
      />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
));
AccordionTrigger.displayName = 'AccordionTrigger';

/**
 * Expandable accordion body panel.
 */
export const AccordionContent = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Content>
>(({ className = '', children, ...props }, ref) => (
  <AccordionPrimitive.Content
    ref={ref}
    className={`overflow-hidden text-sm text-secondary data-[state=closed]:hidden ${className}`}
    {...props}
  >
    <div className="pb-5 leading-relaxed">{children}</div>
  </AccordionPrimitive.Content>
));
AccordionContent.displayName = 'AccordionContent';

/**
 * Tooltip provider wrapper; mount once around tooltip-enabled regions.
 */
export const TooltipProvider = TooltipPrimitive.Provider;

/**
 * Compact info icon that reveals an accessible Radix Tooltip on hover or focus.
 */
export const InfoTooltip: React.FC<{ label: string; content: string }> = ({ label, content }) => (
  <TooltipPrimitive.Root delayDuration={180}>
    <TooltipPrimitive.Trigger asChild>
      <button
        type="button"
        aria-label={label}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-secondary transition-colors hover:bg-muted hover:text-ink"
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </TooltipPrimitive.Trigger>
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={6}
        className="z-50 max-w-xs rounded-md border border-line bg-surface px-3 py-2 text-xs leading-relaxed text-ink shadow-md"
      >
        {content}
        <TooltipPrimitive.Arrow className="fill-surface" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  </TooltipPrimitive.Root>
);
