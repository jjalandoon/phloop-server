import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import React, { type ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";

export const buttonVariants = cva(
  "transition-all outline-none cursor-pointer duration-200 font-medium flex items-center shadow-[3px_3px_0px_rgba(0,0,0,0.6)] hover:shadow-[1px_1px_0px_rgba(0,0,0,0.4)] active:shadow-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground border-2 border-black hover:translate-y-1 active:translate-y-2 active:translate-x-1 hover:opacity-90",
        secondary:
          "bg-secondary text-secondary-foreground border-2 border-black hover:translate-y-1 active:translate-y-2 active:translate-x-1 hover:opacity-90",
        outline:
          "bg-transparent border-2 hover:translate-y-1 active:translate-y-2 active:translate-x-1",
        link: "bg-transparent hover:underline shadow-none hover:shadow-none active:shadow-none",
        ghost: "bg-transparent hover:bg-accent shadow-none hover:shadow-none active:shadow-none"
      },
      size: {
        sm: "px-3 py-1 text-sm",
        md: "px-4 py-1.5 text-base",
        lg: "px-6 lg:px-8 py-2 lg:py-3 text-md lg:text-lg",
        icon: "p-2",
      },
    },
    defaultVariants: {
      size: "md",
      variant: "default",
    },
  },
);

export interface IButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, IButtonProps>(
  (
    {
      children,
      size = "md",
      className = "",
      variant = "default",
      asChild = false,
      ...props
    }: IButtonProps,
    forwardedRef,
  ) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={forwardedRef}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </Comp>
    );
  },
);

Button.displayName = "Button";