"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props = {
  range: "7d" | "30d" | "90d" | "365d";
  /** Raw `vertical` query string to mirror on-dashboard filtering (comma-separated keys). */
  verticalQuery?: string;
};

export function PlatformExportMenu({ range, verticalQuery }: Props) {
  const v =
    verticalQuery !== undefined && verticalQuery.trim() !== ""
      ? `&vertical=${encodeURIComponent(verticalQuery.trim())}`
      : "";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="size-4" aria-hidden />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem asChild>
          <a href={`/api/platform/dashboard/export?format=pdf&range=${range}${v}`}>
            Export as PDF
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`/api/platform/dashboard/export?format=pptx&range=${range}${v}`}>
            Export as PPTX
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
