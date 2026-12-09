export const colors = {
  jade: "Verde jade",
  lavender: "Morado lavanda",
  sky: "Azul cielo",
  butter: "Amarillo mantequilla",
  apricot: "Naranja albaricoque",
} as const;

export const roles = {
  admin: "Administración de marketing",
  manager: "Responsable de área",
  collaborator: "Colaborador/a",
} as const;

export const modules = [
  { href: "/", name: "Inicio", icon: "home" },
  { href: "/calendario", name: "Calendario", icon: "calendar" },
  { href: "/mis-tareas", name: "Mis tareas", icon: "tasks" },
  { href: "/estrategia", name: "Estrategia", icon: "target" },
  { href: "/resultados", name: "Resultados", icon: "chart" },
  { href: "/presentaciones", name: "Presentaciones e informes", icon: "presentation" },
  { href: "/configuracion", name: "Configuración", icon: "settings" },
] as const;
