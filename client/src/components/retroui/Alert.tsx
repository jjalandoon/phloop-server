import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import React from "react";

const alertVariants = cva(
  "relative w-full border-2 border-black shadow-[4px_4px_0px_rgba(0,0,0,0.6)] text-white p-4",
  {
    variants: {
      status: {
        success: "bg-[#2D6A4F]",
        error: "bg-[#FF6B35]",
        warning: "bg-[#F7931E] text-gray-800",
        info: "bg-[#0077B6]",
      },
    },
    defaultVariants: {
      status: "info",
    },
  }
);

export type AlertProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof alertVariants>;

const AlertBase = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, status, children, ...props }, ref) => (
    <div
      ref={ref}
      role="alert"
      className={cn(alertVariants({ status }), className)}
      {...props}
    >
      {children}
    </div>
  )
);
AlertBase.displayName = "Alert";

const AlertTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, children, ...props }, ref) => (
    <h5 ref={ref} className={cn("font-bold leading-none", className)} {...props}>
      {children}
    </h5>
  )
);
AlertTitle.displayName = "AlertTitle";

const AlertDescription = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn("text-sm mt-1 opacity-80", className)} {...props}>
      {children}
    </div>
  )
);
AlertDescription.displayName = "AlertDescription";

const Alert = Object.assign(AlertBase, {
  Title: AlertTitle,
  Description: AlertDescription,
});

export default Alert;
