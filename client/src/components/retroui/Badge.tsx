import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import React from "react";

const badgeVariants = cva(
  "inline-flex items-center font-semibold border-2 border-black shadow-[2px_2px_0px_rgba(0,0,0,0.5)]",
  {
    variants: {
      variant: {
        default: "bg-white/90 text-gray-800",
        outline: "bg-transparent border-white text-white shadow-[2px_2px_0px_rgba(0,0,0,0.3)]",
        solid: "bg-[#1e2a35] border-white text-white",
        surface: "bg-white/10 border-white/60 text-white",
      },
      size: {
        sm: "px-2 py-0.5 text-xs",
        md: "px-2.5 py-1 text-sm",
        lg: "px-3 py-1.5 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, size, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  )
);

Badge.displayName = "Badge";
