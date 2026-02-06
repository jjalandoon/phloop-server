# Layout Reference

Complete layout and navigation implementations.

## docs/layout.tsx - Root Layout

```tsx
import { SidebarProvider } from "@/components/ui/sidebar";
import { Header } from "@/components/header";
import { DocsSidebar, MobileSidebarTrigger } from "./_components/docs-sidebar";

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen flex-col w-full">
        <Header
          className="sticky top-0 z-50 bg-background/95 border-b backdrop-blur supports-backdrop-filter:bg-background/60"
          leftContent={<MobileSidebarTrigger />}
        />
        <div className="flex flex-1 container">
          <DocsSidebar />
          <main className="flex-1 w-full">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
```

## docs-sidebar.tsx - Navigation Sidebar

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { docsNavigation } from "@/lib/docs-navigation";

export function DocsSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar
      className="sticky top-16 h-[calc(100svh-9.5rem)] border-none bg-transparent **:data-[sidebar=sidebar]:bg-transparent"
      style={
        {
          "--sidebar-width": "12rem",
        } as React.CSSProperties
      }
    >
      <SidebarContent className="pt-8 no-scrollbar overflow-x-hidden">
        {docsNavigation.map((group) => (
          <SidebarGroup key={group.title} className="px-1">
            <SidebarGroupLabel className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === item.href}
                      className="data-[active=true]:bg-accent data-[active=true]:border-accent 3xl:fixed:w-full 3xl:fixed:max-w-48 relative h-[30px] overflow-visible border border-transparent text-[0.8rem] text-muted-foreground font-medium after:absolute after:inset-x-0 after:-inset-y-1 after:z-0 after:rounded-md"
                    >
                      <Link
                        href={item.href}
                        onClick={() => setOpenMobile(false)}
                      >
                        <item.icon className="size-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}

export function MobileSidebarTrigger() {
  return (
    <div className="md:hidden">
      <SidebarTrigger />
    </div>
  );
}
```

## lib/docs-navigation.ts - Navigation Config

```tsx
import {
  Map,
  BookOpen,
  Code,
  Braces,
  MapPin,
  MessageSquare,
  Route,
  Wrench,
  Settings,
  Layers,
  LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const docsNavigation: NavGroup[] = [
  {
    title: "Basics",
    items: [
      { title: "Getting Started", href: "/docs", icon: BookOpen },
      { title: "Installation", href: "/docs/installation", icon: Code },
      { title: "API Reference", href: "/docs/api-reference", icon: Braces },
    ],
  },
  {
    title: "Components",
    items: [
      { title: "Map", href: "/docs/basic-map", icon: Map },
      { title: "Controls", href: "/docs/controls", icon: Settings },
      { title: "Markers", href: "/docs/markers", icon: MapPin },
      { title: "Popups", href: "/docs/popups", icon: MessageSquare },
      { title: "Routes", href: "/docs/routes", icon: Route },
      { title: "Clusters", href: "/docs/clusters", icon: Layers },
      { title: "Advanced", href: "/docs/advanced-usage", icon: Wrench },
    ],
  },
];
```

## Directory Structure

```
src/
├── app/
│   └── docs/
│       ├── layout.tsx           # Root docs layout (above)
│       ├── page.tsx             # Introduction page
│       ├── _components/
│       │   ├── docs.tsx         # Core UI components
│       │   ├── docs-sidebar.tsx # Sidebar (above)
│       │   ├── docs-toc.tsx     # Table of contents
│       │   ├── component-preview.tsx
│       │   ├── component-preview-client.tsx
│       │   ├── copy-button.tsx
│       │   └── examples/        # Live examples
│       ├── installation/
│       │   └── page.tsx
│       ├── api-reference/
│       │   └── page.tsx
│       └── [component]/
│           └── page.tsx
├── components/
│   ├── ui/
│   │   ├── sidebar.tsx         # shadcn sidebar
│   │   └── table.tsx           # shadcn table
│   └── header.tsx              # Site header
└── lib/
    ├── docs-navigation.ts      # Nav config (above)
    ├── highlight.ts            # Shiki highlighting
    ├── get-example-source.ts   # Example loading
    └── utils.ts                # cn() utility
```

## Required shadcn Components

Install these components:

```bash
npx shadcn@latest add sidebar
npx shadcn@latest add table
npx shadcn@latest add card
```

## Required Dependencies

```bash
npm install shiki lucide-react
```

## CSS Requirements

Add to your global CSS for proper scrollbar hiding:

```css
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
```

## Responsive Breakpoints

The layout uses these breakpoints:

| Breakpoint | Behavior |
|------------|----------|
| `md` (768px) | Sidebar trigger hidden on desktop |
| `xl` (1280px) | TOC sidebar visible |
| `sm` (640px) | Text size adjustments |

## Key Design Patterns

1. **Sticky Header**: Fixed at top with backdrop blur
2. **Sticky Sidebar**: Fixed during scroll, auto-height
3. **Sticky TOC**: Right-side navigation that tracks scroll
4. **Container Width**: Max 720px for content readability
5. **Mobile First**: Collapsible sidebar on small screens
