import { type Registry } from "@fabricator-ui/setup/schema"

export const ui: Registry["items"] = [
  {
    name: "accordion",
    type: "registry:ui",
    registryDependencies: ["fluid-hover", "accordion-shape"],
    files: [
      {
        path: "ui/accordion.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/accordion",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/accordion-example.tsx",
        api: "https://base-ui.com/react/components/accordion.md",
      },
    },
  },
  {
    name: "alert",
    type: "registry:ui",
    files: [
      {
        path: "ui/alert.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/alert",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/alert-example.tsx",
      },
    },
  },
  {
    name: "alert-dialog",
    type: "registry:ui",
    registryDependencies: ["button", "density"],
    files: [
      {
        path: "ui/alert-dialog.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/alert-dialog",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/alert-dialog-example.tsx",
        api: "https://base-ui.com/react/components/alert-dialog.md",
      },
    },
  },
  {
    name: "aspect-ratio",
    type: "registry:ui",
    files: [
      {
        path: "ui/aspect-ratio.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/aspect-ratio",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/aspect-ratio-example.tsx",
      },
    },
  },
  {
    name: "avatar",
    type: "registry:ui",
    registryDependencies: ["tooltip", "avatar-group-parting", "avatar-model"],
    files: [
      {
        path: "ui/avatar.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/avatar",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/avatar-example.tsx",
        api: "https://base-ui.com/react/components/avatar.md",
      },
    },
  },
  {
    name: "badge",
    type: "registry:ui",
    registryDependencies: ["use-render"],
    files: [
      {
        path: "ui/badge.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/badge",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/badge-example.tsx",
      },
    },
  },
  {
    name: "breadcrumb",
    type: "registry:ui",
    registryDependencies: ["use-render"],
    files: [
      {
        path: "ui/breadcrumb.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/breadcrumb",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/breadcrumb-example.tsx",
      },
    },
  },
  {
    name: "button",
    type: "registry:ui",
    registryDependencies: ["spinner"],
    files: [
      {
        path: "ui/button.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/button",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/button-example.tsx",
      },
    },
  },
  {
    name: "button-group",
    type: "registry:ui",
    registryDependencies: ["separator", "use-render"],
    files: [
      {
        path: "ui/button-group.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/button-group",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/button-group-example.tsx",
      },
    },
  },
  {
    name: "calendar",
    type: "registry:ui",
    dependencies: ["react-day-picker@latest", "date-fns"],
    registryDependencies: [
      "button",
      "select",
      "date-locale",
      "locale",
      "deferred",
      "skeleton",
    ],
    files: [
      {
        path: "ui/calendar.tsx",
        type: "registry:ui",
      },
      {
        path: "ui/deferred-calendar.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/calendar",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/calendar-example.tsx",
        api: "https://react-day-picker.js.org",
      },
    },
  },
  {
    name: "card",
    type: "registry:ui",
    registryDependencies: ["use-render"],
    files: [
      {
        path: "ui/card.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/card",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/card-example.tsx",
      },
    },
  },
  {
    name: "carousel",
    type: "registry:ui",
    files: [
      {
        path: "ui/carousel.tsx",
        type: "registry:ui",
      },
    ],
    registryDependencies: [
      "button",
      "carousel-model",
      "carousel-nav-model",
      "motion-policy",
    ],
    dependencies: ["embla-carousel-react"],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/carousel",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/carousel-example.tsx",
        api: "https://www.embla-carousel.com/get-started/react",
      },
    },
  },
  {
    name: "chart",
    type: "registry:ui",
    files: [
      {
        path: "ui/chart.tsx",
        type: "registry:ui",
      },
    ],
    registryDependencies: ["card"],
    dependencies: ["recharts@3.11.3"],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/chart",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/chart-example.tsx",
      },
    },
  },
  {
    name: "checkbox",
    type: "registry:ui",
    files: [
      {
        path: "ui/checkbox.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/checkbox",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/checkbox-example.tsx",
        api: "https://base-ui.com/react/components/checkbox.md",
      },
    },
  },
  {
    name: "collapsible",
    type: "registry:ui",
    files: [
      {
        path: "ui/collapsible.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/collapsible",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/collapsible-example.tsx",
        api: "https://base-ui.com/react/components/collapsible.md",
      },
    },
  },
  {
    name: "combobox",
    type: "registry:ui",
    registryDependencies: [
      "button",
      "input-group",
      "fluid-hover",
      "density",
      "combobox-window",
      "locale",
    ],
    dependencies: ["@base-ui/react"],
    files: [
      {
        path: "ui/combobox.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/combobox",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/combobox-example.tsx",
        api: "https://base-ui.com/react/components/combobox.md",
      },
    },
  },
  {
    name: "command",
    type: "registry:ui",
    dependencies: ["cmdk"],
    registryDependencies: [
      "command-model",
      "dialog",
      "fluid-hover",
      "kbd",
      "keyboard",
      "skeleton",
      "spinner",
      "motion-policy",
    ],
    files: [
      {
        path: "ui/command.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/command",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/command-example.tsx",
        api: "https://github.com/dip/cmdk",
      },
    },
  },
  {
    name: "context-menu",
    type: "registry:ui",
    registryDependencies: [
      "fluid-hover",
      "density",
      "submenu-aim",
      "menu-stagger",
    ],
    files: [
      {
        path: "ui/context-menu.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/context-menu",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/context-menu-example.tsx",
        api: "https://base-ui.com/react/components/context-menu.md",
      },
    },
  },
  {
    name: "dialog",
    type: "registry:ui",
    registryDependencies: ["button", "density", "locale"],
    files: [
      {
        path: "ui/dialog.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/dialog",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/dialog-example.tsx",
        api: "https://base-ui.com/react/components/dialog.md",
      },
    },
  },
  {
    name: "drawer",
    type: "registry:ui",
    dependencies: ["@base-ui/react"],
    registryDependencies: ["density"],
    files: [
      {
        path: "ui/drawer.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/drawer",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/drawer-example.tsx",
        api: "https://base-ui.com/react/components/drawer.md",
      },
    },
  },
  {
    name: "dropdown-menu",
    type: "registry:ui",
    registryDependencies: [
      "fluid-hover",
      "density",
      "submenu-aim",
      "menu-stagger",
    ],
    files: [
      {
        path: "ui/dropdown-menu.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/dropdown-menu",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/dropdown-menu-example.tsx",
        api: "https://base-ui.com/react/components/menu.md",
      },
    },
  },
  {
    name: "empty",
    type: "registry:ui",
    files: [
      {
        path: "ui/empty.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/empty",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/empty-example.tsx",
      },
    },
  },
  {
    name: "field",
    type: "registry:ui",
    registryDependencies: ["label", "separator", "field-control"],
    files: [
      {
        path: "ui/field.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/field",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/field-example.tsx",
      },
    },
  },
  {
    name: "form",
    type: "registry:ui",
  },
  {
    name: "hover-card",
    type: "registry:ui",
    registryDependencies: ["density"],
    files: [
      {
        path: "ui/hover-card.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/hover-card",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/hover-card-example.tsx",
        api: "https://base-ui.com/react/components/hover-card.md",
      },
    },
  },
  {
    name: "input",
    type: "registry:ui",
    registryDependencies: [
      "button",
      "field-control",
      "input-number-model",
      "input-type-model",
      "number-roll",
    ],
    files: [
      {
        path: "ui/input.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/input",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/input-example.tsx",
      },
    },
  },
  {
    name: "input-group",
    type: "registry:ui",
    registryDependencies: ["button", "input", "textarea", "input-search-model"],
    files: [
      {
        path: "ui/input-group.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/input-group",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/input-group-example.tsx",
      },
    },
  },
  {
    name: "input-otp",
    type: "registry:ui",
    dependencies: ["input-otp"],
    files: [
      {
        path: "ui/input-otp.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/input-otp",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/input-otp-example.tsx",
        api: "https://input-otp.rodz.dev",
      },
    },
  },
  {
    name: "item",
    type: "registry:ui",
    registryDependencies: ["separator", "use-render"],
    files: [
      {
        path: "ui/item.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/item",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/item-example.tsx",
      },
    },
  },
  {
    name: "label",
    type: "registry:ui",
    files: [
      {
        path: "ui/label.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/label",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/label-example.tsx",
        api: "https://base-ui.com/react/components/label.md",
      },
    },
  },
  {
    name: "menubar",
    type: "registry:ui",
    registryDependencies: ["dropdown-menu"],
    files: [
      {
        path: "ui/menubar.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/menubar",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/menubar-example.tsx",
        api: "https://base-ui.com/react/components/menubar.md",
      },
    },
  },
  {
    name: "navigation-menu",
    type: "registry:ui",
    registryDependencies: ["fluid-hover", "density"],
    files: [
      {
        path: "ui/navigation-menu.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/navigation-menu",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/navigation-menu-example.tsx",
        api: "https://base-ui.com/react/components/navigation-menu.md",
      },
    },
  },
  {
    name: "pagination",
    type: "registry:ui",
    registryDependencies: ["button"],
    files: [
      {
        path: "ui/pagination.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/pagination",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/pagination-example.tsx",
      },
    },
  },
  {
    name: "popover",
    type: "registry:ui",
    registryDependencies: ["density"],
    files: [
      {
        path: "ui/popover.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/popover",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/popover-example.tsx",
        api: "https://base-ui.com/react/components/popover.md",
      },
    },
  },
  {
    name: "progress",
    type: "registry:ui",
    files: [
      {
        path: "ui/progress.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/progress",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/progress-example.tsx",
        api: "https://base-ui.com/react/components/progress.md",
      },
    },
  },
  {
    name: "radio-group",
    type: "registry:ui",
    registryDependencies: ["radio-glide"],
    files: [
      {
        path: "ui/radio-group.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/radio-group",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/radio-group-example.tsx",
        api: "https://base-ui.com/react/components/radio-group.md",
      },
    },
  },
  {
    name: "resizable",
    type: "registry:ui",
    dependencies: ["react-resizable-panels"],
    files: [
      {
        path: "ui/resizable.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/resizable",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/resizable-example.tsx",
        api: "https://github.com/bvaughn/react-resizable-panels",
      },
    },
  },
  {
    name: "scroll-area",
    type: "registry:ui",
    registryDependencies: ["pointer-focus", "smooth-scroll"],
    files: [
      {
        path: "ui/scroll-area.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/foundations/scroll",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/scroll-area-example.tsx",
        api: "https://base-ui.com/react/components/scroll-area.md",
      },
    },
  },
  {
    name: "select",
    type: "registry:ui",
    registryDependencies: ["fluid-hover", "density", "menu-stagger"],
    files: [
      {
        path: "ui/select.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/select",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/select-example.tsx",
        api: "https://base-ui.com/react/components/select.md",
      },
    },
  },
  {
    name: "separator",
    type: "registry:ui",
    files: [
      {
        path: "ui/separator.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/separator",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/separator-example.tsx",
        api: "https://base-ui.com/react/components/separator.md",
      },
    },
  },
  {
    name: "sheet",
    type: "registry:ui",
    registryDependencies: ["button", "density", "locale"],
    files: [
      {
        path: "ui/sheet.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/sheet",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/sheet-example.tsx",
        api: "https://base-ui.com/react/components/dialog.md",
      },
    },
  },
  {
    name: "sidebar",
    type: "registry:ui",
    dependencies: ["@fabricator-ui/icons"],
    registryDependencies: [
      "button",
      "input",
      "separator",
      "sheet",
      "skeleton",
      "tooltip",
      "use-mobile",
      "fluid-hover",
      "kbd",
      "sidebar-model",
      "tracked-store",
      "use-render",
    ],
    files: [
      {
        path: "ui/sidebar.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/sidebar",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/sidebar-example.tsx",
      },
    },
  },
  {
    name: "skeleton",
    type: "registry:ui",
    files: [
      {
        path: "ui/skeleton.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/skeleton",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/skeleton-example.tsx",
      },
    },
  },
  {
    name: "slider",
    type: "registry:ui",
    registryDependencies: ["slider-model"],
    files: [
      {
        path: "ui/slider.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/slider",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/slider-example.tsx",
        api: "https://base-ui.com/react/components/slider.md",
      },
    },
  },
  {
    name: "sonner",
    type: "registry:ui",
    dependencies: ["sonner", "next-themes", "cn"],
    registryDependencies: ["toast-stack"],
    files: [
      {
        path: "ui/sonner.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/toast#sonner",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/sonner-example.tsx",
        api: "https://sonner.emilkowal.ski",
      },
    },
  },
  {
    name: "spinner",
    type: "registry:ui",
    registryDependencies: ["motion-policy", "spinner-model"],
    files: [
      {
        path: "ui/spinner.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/spinner",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/spinner-example.tsx",
      },
    },
  },
  {
    name: "switch",
    type: "registry:ui",
    files: [
      {
        path: "ui/switch.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/switch",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/switch-example.tsx",
        api: "https://base-ui.com/react/components/switch.md",
      },
    },
  },
  {
    name: "table",
    type: "registry:ui",
    registryDependencies: ["fluid-hover", "scroll-region"],
    files: [
      {
        path: "ui/table.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/table",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/table-example.tsx",
      },
    },
  },
  {
    name: "tabs",
    type: "registry:ui",
    registryDependencies: ["fluid-hover", "scroll-reveal", "motion-policy"],
    files: [
      {
        path: "ui/tabs.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/tabs",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/tabs-example.tsx",
        api: "https://base-ui.com/react/components/tabs.md",
      },
    },
  },
  {
    name: "text",
    type: "registry:ui",
    title: "Text",
    description:
      "Headings h1 to h6 and four text sizes, in the styles every component shares.",
    registryDependencies: ["use-render"],
    files: [
      {
        path: "ui/text.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/text",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/text-example.tsx",
      },
    },
  },
  {
    name: "textarea",
    type: "registry:ui",
    registryDependencies: ["field-control"],
    files: [
      {
        path: "ui/textarea.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/textarea",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/textarea-example.tsx",
      },
    },
  },
  {
    name: "toast",
    type: "registry:ui",
    dependencies: ["@base-ui/react"],
    registryDependencies: [
      "button",
      "density",
      "toast-stack",
      "fluid-hover",
      "locale",
    ],
    files: [
      {
        path: "ui/toast.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/toast",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/toast-example.tsx",
        api: "https://base-ui.com/react/components/toast.md",
      },
    },
  },
  {
    name: "toggle",
    type: "registry:ui",
    files: [
      {
        path: "ui/toggle.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/toggle",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/toggle-example.tsx",
        api: "https://base-ui.com/react/components/toggle.md",
      },
    },
  },
  {
    name: "toggle-group",
    type: "registry:ui",
    registryDependencies: ["toggle", "fluid-hover"],
    files: [
      {
        path: "ui/toggle-group.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/toggle-group",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/toggle-group-example.tsx",
        api: "https://base-ui.com/react/components/toggle-group.md",
      },
    },
  },
  {
    name: "tooltip",
    type: "registry:ui",
    registryDependencies: ["density", "tooltip-travel"],
    docs: `The \`tooltip\` component has been added. Remember to wrap your app with the \`TooltipProvider\` component.

\`\`\`tsx title="app/layout.tsx"
import { TooltipProvider } from "@/components/ui/tooltip"

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  )
}
\`\`\`
`,
    files: [
      {
        path: "ui/tooltip.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/tooltip",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/tooltip-example.tsx",
        api: "https://base-ui.com/react/components/tooltip.md",
      },
    },
  },
  {
    name: "kbd",
    type: "registry:ui",
    files: [
      {
        path: "ui/kbd.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/kbd",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/kbd-example.tsx",
      },
    },
  },
  {
    name: "native-select",
    type: "registry:ui",
    files: [
      {
        path: "ui/native-select.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/native-select",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/native-select-example.tsx",
      },
    },
  },
  {
    name: "direction",
    type: "registry:ui",
    dependencies: ["@base-ui/react"],
    files: [
      {
        path: "ui/direction.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs#direction",
        api: "https://base-ui.com/react/utils/direction-provider.md",
      },
    },
  },
  {
    name: "attachment",
    type: "registry:ui",
    registryDependencies: [
      "attachment-model",
      "audio-player",
      "button",
      "dialog",
      "keyboard",
      "spinner",
      "use-render",
      "video-player",
      "motion-policy",
    ],
    files: [
      {
        path: "ui/attachment.tsx",
        type: "registry:ui",
      },
    ],
  },
  {
    name: "message-scroller",
    type: "registry:ui",
    registryDependencies: [
      "badge",
      "button",
      "message-scroller-controls-model",
      "motion-policy",
    ],
    files: [
      {
        path: "ui/message-scroller.tsx",
        type: "registry:ui",
      },
    ],
  },
  {
    name: "questionnaire",
    type: "registry:ui",
    registryDependencies: [
      "button",
      "fluid-hover",
      "questionnaire-model",
      "use-render",
    ],
    files: [
      {
        path: "ui/questionnaire.tsx",
        type: "registry:ui",
      },
    ],
    meta: {
      links: {
        docs: "https://fabricator.sharphaw.com/docs/components/questionnaire",
        examples:
          "https://fabricator.sharphaw.com/code/apps/web/registry/bases/base/examples/questionnaire-example.tsx",
      },
    },
  },
  {
    name: "marker",
    type: "registry:ui",
    registryDependencies: ["use-render"],
    files: [
      {
        path: "ui/marker.tsx",
        type: "registry:ui",
      },
    ],
  },
  {
    name: "message",
    type: "registry:ui",
    registryDependencies: ["mention-model", "message-model", "use-render"],
    files: [
      {
        path: "ui/message.tsx",
        type: "registry:ui",
      },
    ],
  },
]
