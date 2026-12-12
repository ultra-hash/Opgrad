"use client";

import { Button } from "@/components/ui/button";

/**
 * Progressive disclosure button for capped lists. Lists render at most
 * LIST_LIMIT items by default; this reveals the next batch on click.
 */
export function ShowMoreControl({
  hidden,
  onShowMore,
}: {
  hidden: number;
  onShowMore: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      data-testid="show-more"
      onClick={onShowMore}
    >
      Show more ({hidden})
    </Button>
  );
}