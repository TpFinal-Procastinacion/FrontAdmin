import { isAuthenticated, isSuperadmin } from "./session.js";
import { renderNavbar } from "./components/navbar.js";
import { renderLogin } from "./views/login.js";
import { renderDashboard } from "./views/dashboard.js";
import { renderAdmins } from "./views/admins.js";

const routes = {
  "/login": { render: renderLogin, public: true },
  "/dashboard": { render: renderDashboard, public: false },
  "/admins": { render: renderAdmins, public: false, requiresSuperadmin: true },
};

function currentPath() {
  const hash = location.hash.replace(/^#/, "");
  return hash || "/dashboard";
}

export function navigate(path) {
  location.hash = `#${path}`;
}

function resolveRoute(path) {
  return routes[path] || null;
}

export function renderRoute() {
  const path = currentPath();
  const authed = isAuthenticated();
  let route = resolveRoute(path);

  if (!route) {
    route = authed ? routes["/dashboard"] : routes["/login"];
  }

  if (!route.public && !authed) {
    navigate("/login");
    return;
  }
  if (authed && path === "/login") {
    navigate("/dashboard");
    return;
  }
  if (route.requiresSuperadmin && !isSuperadmin()) {
    navigate("/dashboard");
    return;
  }

  renderNavbar(document.getElementById("navbar"), currentPath());
  const view = document.getElementById("view");
  view.innerHTML = "";
  route.render(view);
}

export function initRouter() {
  window.addEventListener("hashchange", renderRoute);
  renderRoute();
}
