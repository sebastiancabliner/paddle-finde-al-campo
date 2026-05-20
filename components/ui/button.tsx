import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4DA3FF]/45 disabled:pointer-events-none disabled:opacity-40",
  {
    variants: {
      variant: {
        ghost: "border border-white/10 bg-white/[0.055] text-white/72 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.10]",
        premium: "border border-white/12 bg-white/[0.08] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] hover:-translate-y-0.5 hover:bg-white/[0.12]"
      },
      size: {
        icon: "h-11 w-11 p-0",
        md: "h-11 px-4"
      }
    },
    defaultVariants: {
      variant: "ghost",
      size: "md"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };
