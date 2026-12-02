"use client";

import { Select } from "@base-ui/react/select";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";

type ProgramSelectProps = {
  id: string;
  programs: Array<{ id: string; title: string }>;
};

export function ProgramSelect({ id, programs }: ProgramSelectProps) {
  return (
    <div className="grid gap-2">
      <Select.Root name="programId" required disabled={programs.length === 0}>
        <Select.Trigger
          id={id}
          render={<Button variant="outline" className="w-full justify-between font-normal" />}
        >
          <Select.Value placeholder="Select a program">
            {(value: string | null) => programs.find((program) => program.id === value)?.title ?? "Select a program"}
          </Select.Value>
          <Select.Icon>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="z-[60] outline-none">
            <Select.Popup className="min-w-[var(--anchor-width)] max-h-[min(60vh,20rem)] overflow-y-auto overscroll-contain border border-border bg-popover text-popover-foreground shadow-md">
              <Select.List className="p-1">
                {programs.map((program) => (
                  <Select.Item
                    key={program.id}
                    value={program.id}
                    className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                  >
                    <Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center">
                      <Check className="size-4" aria-hidden="true" />
                    </Select.ItemIndicator>
                    <Select.ItemText>{program.title}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
      {programs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No programs are available. <Link className="text-primary underline-offset-4 hover:underline" href="/dashboard/programs">Create a program first.</Link>
        </p>
      ) : null}
    </div>
  );
}
