import { getSession, clearSession, isSuperadmin } from "../session.js";
import { getApiBaseUrl, setApiBaseUrl } from "../config.js";
import { navigate } from "../router.js";
import { showToast } from "../toast.js";

export function renderNavbar(container, activePath) {
  const session = getSession();

  container.innerHTML = "";

  const brand = document.createElement("div");
  brand.className = "navbar-brand";
  brand.textContent = "📊 Panel Admin";
  container.appendChild(brand);

  const links = document.createElement("div");
  links.className = "navbar-links";

  if (session) {
    links.appendChild(buildLink("Analíticas", "/dashboard", activePath));
    if (isSuperadmin()) {
      links.appendChild(buildLink("Administradores", "/admins", activePath));
    }

    const badge = document.createElement("span");
    badge.className = `badge ${session.role === "superadmin" ? "superadmin" : ""}`;
    badge.textContent = `${session.username} · ${session.role}`;
    links.appendChild(badge);

    const settingsBtn = document.createElement("button");
    settingsBtn.title = "Configurar URL de la API";
    settingsBtn.textContent = "⚙️";
    settingsBtn.onclick = () => {
      const current = getApiBaseUrl();
      const next = prompt("URL base de la API", current);
      if (next && next.trim()) {
        setApiBaseUrl(next.trim());
        showToast("URL de la API actualizada", "success");
      }
    };
    links.appendChild(settingsBtn);

    const logoutBtn = document.createElement("button");
    logoutBtn.textContent = "Cerrar sesión";
    logoutBtn.onclick = () => {
      clearSession();
      showToast("Sesión cerrada", "info");
      navigate("/login");
    };
    links.appendChild(logoutBtn);
  }

  container.appendChild(links);
}

function buildLink(label, path, activePath) {
  const a = document.createElement("a");
  a.href = `#${path}`;
  a.textContent = label;
  if (path === activePath) a.classList.add("active");
  return a;
}
