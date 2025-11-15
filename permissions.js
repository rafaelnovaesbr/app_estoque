// src/auth/permissions.js

// Papéis disponíveis
export const Roles = {
  ADMIN: "admin",
  MANAGER: "manager",
  OPERATOR: "operator",
  VIEWER: "viewer",
};

// Permissões atômicas
export const PERMS = {
  "categories:read": true,
  "categories:create": true,
  "categories:update": true,
  "categories:delete": true,

  "items:read": true,
  "items:create": true,
  "items:update": true,
  "items:delete": true,
  "items:dar_saida": true,

  "import:json": true,
  "export:csv": true,
  "export:pdf": true,
  "export:json": true,
};

const ALL = Object.keys(PERMS);
const R = Roles;

// Quais permissões cada papel tem
export const rolePerms = {
  admin: new Set(["all"]),
  manager: new Set(["all"]),
  operator: new Set(["scanner", "viewer"]),
  viewer: new Set(["scanner", "viewer"]),
};


// Verifica se o papel tem uma permissão específica
export function hasPermission(role, perm) {
  return rolePerms[role]?.has(perm) ?? false;
}

/**
 * 🔐 Controle de acesso por página
 *
 * view vem do App.js:
 *  - "scanner"
 *  - "materiais"
 *  - "relatorios"
 *  - qualquer outro valor cai no visualizador
 */
export function canViewPage(role, view) {
  switch (view) {
    case "scanner":
      // Tela de entrada/saída -> precisa ler itens
      return hasPermission(role, "items:read");

    case "materiais":
      // Tela de cadastro de materiais -> precisa criar/editar itens
      return (
        hasPermission(role, "items:create") ||
        hasPermission(role, "items:update")
      );

    case "relatorios":
      // Relatórios -> precisa ler itens
      return hasPermission(role, "items:read");

    default:
      // Visualizador e qualquer outra tela -> leitura de itens
      return hasPermission(role, "items:read");
  }
}

// Nome -> Papel (usado no login)
function normalizeName(s = "") {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}

const USER_ROLE_MAP = new Map([
  [normalizeName("Rafael"), R.ADMIN],
  [normalizeName("André"), R.MANAGER],
  [normalizeName("Andrezza"), R.MANAGER],
  [normalizeName("Fernanda"), R.OPERATOR],
  [normalizeName("Rose"), R.OPERATOR],
  [normalizeName("Maria"), R.OPERATOR],
]);

export function resolveRoleForName(name) {
  return USER_ROLE_MAP.get(normalizeName(name)) || R.VIEWER;
}
