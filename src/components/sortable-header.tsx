import type { Dispatch, SetStateAction } from "react";
import { CaretDownIcon, CaretUpIcon } from "@phosphor-icons/react/ssr";
import { nextSort, type SortField, type SortState } from "@/lib/issue-sort";

/**
 * Header cell button that cycles asc → desc for its field. Used inside
 * table headers and the list-view header row; the wrapper supplies
 * aria-sort and the column width.
 */
export function SortButton({
  label,
  field,
  sort,
  onSort,
}: {
  label: string;
  field: SortField;
  sort: SortState | null;
  onSort: Dispatch<SetStateAction<SortState | null>>;
}) {
  const active = sort?.field === field;
  return (
    <button
      type="button"
      data-testid={`sort-${field}`}
      onClick={() => onSort(nextSort(sort, field))}
      className="group inline-flex items-center gap-1 transition-colors hover:text-foreground"
    >
      {label}
      {active ? (
        sort.dir === "asc" ? (
          <CaretUpIcon className="h-3 w-3" aria-hidden />
        ) : (
          <CaretDownIcon className="h-3 w-3" aria-hidden />
        )
      ) : (
        <CaretDownIcon
          className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-40"
          aria-hidden
        />
      )}
    </button>
  );
}