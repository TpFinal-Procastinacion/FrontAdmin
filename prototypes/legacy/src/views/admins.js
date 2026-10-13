import * as api from "../endpoints.js";
import { ApiError } from "../api.js";
import { showToast } from "../toast.js";
import { getSession } from "../session.js";

export function renderAdmins(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Administradores</h1>
      <p class="hint">Crear, editar (contraseña/rol) y eliminar administradores. Solo visible para superadmin.</p>
    </div>

    <div class="grid">
      <div class="card">
        <h3>Nuevo administrador</h3>
        <form id="create-form">
          <label for="new-username">Usuario</label>
          <input type="text" id="new-username" required minlength="3" />

          <label for="new-password">Contraseña</label>
          <input type="password" id="new-password" required minlength="8" />

          <label for="new-role">Rol</label>
          <select id="new-role">
            <option value="admin">admin</option>
            <option value="superadmin">superadmin</option>
          </select>

          <button type="submit" class="btn" style="margin-top:1rem;">Crear</button>
          <p class="error-text" id="create-error" hidden></p>
        </form>
      </div>

      <div class="card" style="grid-column: 1 / -1;">
        <h3>Administradores existentes</h3>
        <div id="admins-table"></div>
      </div>
    </div>
  `;

  const createForm = container.querySelector("#create-form");
  const createError = container.querySelector("#create-error");

  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    createError.hidden = true;
    const username = container.querySelector("#new-username").value.trim();
    const password = container.querySelector("#new-password").value;
    const role = container.querySelector("#new-role").value;

    try {
      await api.createAdmin(username, password, role);
      showToast(`Administrador "${username}" creado`, "success");
      createForm.reset();
      loadAdmins();
    } catch (err) {
      createError.textContent = err instanceof ApiError ? err.message : "Error inesperado";
      createError.hidden = false;
    }
  });

  const tableContainer = container.querySelector("#admins-table");

  async function loadAdmins() {
    tableContainer.innerHTML = `<p class="empty-state">Cargando…</p>`;
    try {
      const admins = await api.listAdmins();
      renderTable(tableContainer, admins, loadAdmins);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Error inesperado";
      tableContainer.innerHTML = `<p class="error-text">${message}</p>`;
    }
  }

  loadAdmins();
}

function renderTable(container, admins, reload) {
  if (!admins.length) {
    container.innerHTML = `<p class="empty-state">No hay administradores adicionales todavía.</p>`;
    return;
  }

  const currentUsername = getSession()?.username;

  container.innerHTML = `
    <table>
      <thead>
        <tr><th>ID</th><th>Usuario</th><th>Rol</th><th>Creado</th><th>Acciones</th></tr>
      </thead>
      <tbody>
        ${admins
          .map(
            (admin) => `
          <tr data-id="${admin.id}">
            <td>${admin.id}</td>
            <td>${admin.username}</td>
            <td>${admin.role}</td>
            <td>${new Date(admin.created_at).toLocaleString()}</td>
            <td>
              <button class="btn small secondary" data-action="edit">Editar</button>
              <button class="btn small danger" data-action="delete" ${admin.username === currentUsername ? "disabled title='No podés eliminar tu propia cuenta'" : ""}>Eliminar</button>
            </td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;

  container.querySelectorAll("button[data-action='edit']").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const row = e.target.closest("tr");
      const admin = admins.find((a) => String(a.id) === row.dataset.id);
      openEditModal(admin, reload);
    });
  });

  container.querySelectorAll("button[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const row = e.target.closest("tr");
      const admin = admins.find((a) => String(a.id) === row.dataset.id);
      if (!confirm(`¿Eliminar al administrador "${admin.username}"? Esta acción no se puede deshacer.`)) {
        return;
      }
      try {
        await api.deleteAdmin(admin.id);
        showToast(`Administrador "${admin.username}" eliminado`, "success");
        reload();
      } catch (err) {
        showToast(err instanceof ApiError ? err.message : "Error inesperado", "error");
      }
    });
  });
}

function openEditModal(admin, reload) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.innerHTML = `
    <div class="modal">
      <h3>Editar "${admin.username}"</h3>
      <label for="edit-password">Nueva contraseña (opcional)</label>
      <input type="password" id="edit-password" minlength="8" placeholder="Dejar vacío para no cambiar" />

      <label for="edit-role">Rol</label>
      <select id="edit-role">
        <option value="admin" ${admin.role === "admin" ? "selected" : ""}>admin</option>
        <option value="superadmin" ${admin.role === "superadmin" ? "selected" : ""}>superadmin</option>
      </select>

      <p class="error-text" id="edit-error" hidden></p>
      <div class="modal-actions">
        <button class="btn secondary" id="cancel-btn">Cancelar</button>
        <button class="btn" id="save-btn">Guardar</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  overlay.querySelector("#cancel-btn").addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.remove();
  });

  overlay.querySelector("#save-btn").addEventListener("click", async () => {
    const password = overlay.querySelector("#edit-password").value;
    const role = overlay.querySelector("#edit-role").value;
    const errorEl = overlay.querySelector("#edit-error");
    errorEl.hidden = true;

    try {
      await api.updateAdmin(admin.id, { password: password || undefined, role });
      showToast(`Administrador "${admin.username}" actualizado`, "success");
      overlay.remove();
      reload();
    } catch (err) {
      errorEl.textContent = err instanceof ApiError ? err.message : "Error inesperado";
      errorEl.hidden = false;
    }
  });
}
