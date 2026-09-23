import type {
  ReactElement,
  ReactNode,
} from "react";

import * as TooltipPrimitive
  from "@radix-ui/react-tooltip";

export interface TooltipProps {
  children: ReactElement;

  content: ReactNode;

  side?:
    | "top"
    | "right"
    | "bottom"
    | "left";

  align?:
    | "start"
    | "center"
    | "end";

  delayDuration?: number;
}

export function Tooltip({
  children,
  content,
  side = "top",
  align = "center",
  delayDuration = 300,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Provider
      delayDuration={
        delayDuration
      }
    >
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger
          asChild
        >
          {children}
        </TooltipPrimitive.Trigger>

        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={6}
            className="
              z-50

              max-w-64

              rounded-button

              bg-action-inverted

              px-3
              py-2

              type-caption

              text-action-inverted-fg

              shadow-lg
            "
          >
            {content}

            <TooltipPrimitive.Arrow
              className="
                fill-action-inverted
              "
            />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}