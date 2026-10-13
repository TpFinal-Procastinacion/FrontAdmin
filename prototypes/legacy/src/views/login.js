import { login, me } from "../endpoints.js";
import { setSession } from "../session.js";
import { navigate } from "../router.js";
import { showToast } from "../toast.js";
import { getApiBaseUrl, setApiBaseUrl } from "../config.js";
import { ApiError } from "../api.js";

export function renderLogin(container) {
  container.innerHTML = `
    <div class="login-wrapper">
      <form class="login-card" id="login-form">
        <h1>Iniciar sesión</h1>
        <p class="hint">Panel de administración — Analytics</p>

        <label for="api-base-url">URL de la API</label>
        <input type="url" id="api-base-url" value="${getApiBaseUrl()}" required />

        <label for="username">Usuario</label>
        <input type="text" id="username" autocomplete="username" required />

        <label for="password">Contraseña</label>
        <input type="password" id="password" autocomplete="current-password" required />

        <button type="submit" class="btn" style="width:100%; margin-top:1.2rem; justify-content:center;" id="login-btn">
          Ingresar
        </button>
        <p class="error-text" id="login-error" hidden></p>
      </form>
    </div>
  `;

  const form = container.querySelector("#login-form");
  const errorEl = container.querySelector("#login-error");
  const btn = container.querySelector("#login-btn");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorEl.hidden = true;
    btn.disabled = true;
    btn.textContent = "Ingresando...";

    const apiBaseUrl = container.querySelector("#api-base-url").value.trim();
    setApiBaseUrl(apiBaseUrl);
    const username = container.querySelector("#username").value.trim();
    const password = container.querySelector("#password").value;

    try {
      const tokenResponse = await login(username, password);
      // Guardamos un token provisorio para poder llamar a /me y obtener el rol.
      setSession({
        accessToken: tokenResponse.access_token,
        expiresAt: tokenResponse.expires_at,
        username,
        role: "admin",
      });

      const profile = await me();
      setSession({
        accessToken: tokenResponse.access_token,
        expiresAt: tokenResponse.expires_at,
        username: profile.username,
        role: profile.role,
      });

      showToast(`Bienvenido, ${profile.username}`, "success");
      navigate("/dashboard");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Error inesperado al iniciar sesión";
      errorEl.textContent = message;
      errorEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "Ingresar";
    }
  });
}
