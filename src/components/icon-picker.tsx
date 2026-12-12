"use client";

import type { Dispatch, SetStateAction } from "react";
import { ProhibitIcon } from "@phosphor-icons/react/ssr";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PROJECT_ICONS } from "@/components/project-icon";

function optionClass(selected: boolean) {
  return `rounded-md border p-2 transition-colors ${
    selected
      ? "border-primary bg-primary/10 text-primary"
      : "hover:bg-muted/50"
  }`;
}

interface IconPickerProps {
  /** Currently selected registry key, or "" for no icon */
  value: string;
  onChange: Dispatch<SetStateAction<string>>;
}

/**
 * Radio-group picker over the curated phosphor icon set, shared by the
 * project creation and project settings forms.
 */
export function IconPicker({ value, onChange }: IconPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Project icon"
      data-testid="icon-picker"
      className="flex flex-wrap gap-1.5"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            role="radio"
            aria-checked={value === ""}
            aria-label="No icon"
            data-testid="icon-option-none"
            onClick={() => onChange("")}
            className={optionClass(value === "")}
          >
            <ProhibitIcon className="h-4 w-4" aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">No icon</TooltipContent>
      </Tooltip>
      {PROJECT_ICONS.map(({ key, label, Icon }) => (
        <Tooltip key={key}>
          <TooltipTrigger asChild>
            <button
              type="button"
              role="radio"
              aria-checked={value === key}
              aria-label={label}
              data-testid={`icon-option-${key}`}
              onClick={() => onChange(key)}
              className={optionClass(value === key)}
            >
              <Icon className="h-4 w-4" aria-hidden />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top">{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}
