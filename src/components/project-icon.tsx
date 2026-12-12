import {
  BugIcon,
  ChartLineUpIcon,
  CompassIcon,
  CubeIcon,
  FlagBannerIcon,
  FolderIcon,
  GlobeHemisphereWestIcon,
  LightningIcon,
  RocketLaunchIcon,
  SparkleIcon,
  StackIcon,
  TargetIcon,
} from "@phosphor-icons/react/ssr";

/**
 * Curated icon set offered by the project settings picker. The key is stored
 * on Project.icon; values that don't match a key are legacy free-text and
 * render as-is so existing projects keep working.
 */
export const PROJECT_ICONS = [
  { key: "folder", label: "Folder", Icon: FolderIcon },
  { key: "rocket", label: "Rocket", Icon: RocketLaunchIcon },
  { key: "lightning", label: "Lightning", Icon: LightningIcon },
  { key: "globe", label: "Globe", Icon: GlobeHemisphereWestIcon },
  { key: "flag", label: "Flag", Icon: FlagBannerIcon },
  { key: "bug", label: "Bug", Icon: BugIcon },
  { key: "target", label: "Target", Icon: TargetIcon },
  { key: "cube", label: "Cube", Icon: CubeIcon },
  { key: "compass", label: "Compass", Icon: CompassIcon },
  { key: "chart", label: "Trend", Icon: ChartLineUpIcon },
  { key: "stack", label: "Stack", Icon: StackIcon },
  { key: "sparkle", label: "Sparkle", Icon: SparkleIcon },
] as const;

export function isProjectIconKey(value: string | null): boolean {
  return !!value && PROJECT_ICONS.some((entry) => entry.key === value);
}

/**
 * Renders a project icon. Phosphor glyphs size to 1em, so the caller controls
 * the size through the font-size class (e.g. text-4xl).
 */
export function ProjectIcon({
  icon,
  className,
}: {
  icon: string | null;
  className?: string;
}) {
  if (!icon) return null;
  const entry = PROJECT_ICONS.find((candidate) => candidate.key === icon);
  return (
    <span data-testid="project-icon" data-icon={icon} className={className}>
      {entry ? <entry.Icon /> : icon}
    </span>
  );
}