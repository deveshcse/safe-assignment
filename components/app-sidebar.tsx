"use client"

import {
  ActivityIcon,
  CalendarDaysIcon,
  LayoutDashboardIcon,
  ServerIcon,
} from "lucide-react"

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

export type DashboardView = "overview" | "services" | "daily"

type AppSidebarProps = {
  activeView: DashboardView
  onViewChange: (view: DashboardView) => void
}

const navItems: {
  view: DashboardView
  label: string
  icon: typeof LayoutDashboardIcon
}[] = [
  { view: "overview", label: "Overview", icon: LayoutDashboardIcon },
  { view: "services", label: "Services", icon: ServerIcon },
  { view: "daily", label: "Daily detail", icon: CalendarDaysIcon },
]

export function AppSidebar({ activeView, onViewChange }: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <a href="/">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <ActivityIcon />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-medium">Ops brief</span>
                  <span className="text-xs">Service usage</span>
                </div>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.view}>
                  <SidebarMenuButton
                    isActive={activeView === item.view}
                    tooltip={item.label}
                    onClick={() => onViewChange(item.view)}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  )
}
