import {
  Clock,
  Droplets,
  Hash,
  Ruler,
  Scale,
  Shapes,
  SquareDashed,
  type LucideIcon,
} from "lucide-react";

import type {
  UomDimension,
} from "../../inventory/uom/uom.types";

/*
 * One icon per kind of measure, everywhere.
 */
export const DIMENSION_ICON: Record<UomDimension, LucideIcon> = {
  weight: Scale,
  volume: Droplets,
  count: Hash,
  length: Ruler,
  area: SquareDashed,
  time: Clock,
  other: Shapes,
};
