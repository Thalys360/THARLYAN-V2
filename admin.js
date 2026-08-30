import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { supabaseConfig, isSupabaseConfigured } from "./supabase-config.js";

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

let supabase = null;
let currentUser = null;
let currentEventId = null;
let mediaDraft = [];
let allEvents = [];
let recoveryMode = false;

const esc = (s = "") => String(s).replace(/[&<>"']/g, m => ({
  "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"
}[m]));

const slug = (s = "arquivo") => s
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-zA-Z0-9._-]/g, "-")
  .replace(/-+/g, "-");

function msg(el, text, type = "") {
  el.textContent = text;
  el.className = `form-message ${type}`;
}

function normalizeEvent(row) {
  return {
    id: row.id,
    title: row.title || "",
    date: row.date || "",
    city: row.city || "",
    category: row.category || "",
    description: row.description || "",
    services: Array.isArray(row.services) ? row.services : [],
    coverUrl: row.cover_url || "",
    featured: !!row.featured,
    published: row.published !== false,
    media: Array.isArray(row.media) ? row.media : []
  };
}

function toPayload() {
  return {
    title: $("#event-title").value.trim(),
    date: $("#event-date").value,
    city: $("#event-city").value.trim(),
    category: $("#event-category").value,
    cover_url: $("#event-cover").value.trim(),
    description: $("#event-description").value.trim(),
    services: selectedServices(),
    published: $("#event-published").checked,
    featured: $("#event-featured").checked,
    media: mediaDraft.map((m, i) => ({ ...m, order: i })),
    updated_at: new Date().toISOString()
  };
}

function isAdmin(user) {
  return !!user && user.id === supabaseConfig.adminUid;
}

function showLogin() {
  $("#login-view").classList.remove("hidden");
  $("#dashboard-view").classList.add("hidden");
  $("#reset-view")?.classList.add("hidden");
}

function showDashboard(user) {
  $("#login-view").classList.add("hidden");
  $("#reset-view")?.classList.add("hidden");
  $("#dashboard-view").classList.remove("hidden");
  $("#admin-email").textContent = user.email || "";
}

function showReset() {
  $("#login-view").classList.add("hidden");
  $("#dashboard-view").classList.add("hidden");
  $("#reset-view")?.classList.remove("hidden");
}

async function init() {
  if (!isSupabaseConfigured) {
    $("#supabase-warning").classList.remove("hidden");
    return;
  }

  supabase = createClient(supabaseConfig.url, supabaseConfig.publishableKey);

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      showReset();
      return;
    }

    const user = session?.user || null;
    currentUser = user;

    if (!user) {
      if (!recoveryMode) showLogin();
      return;
    }

    if (!isAdmin(user)) {
      await supabase.auth.signOut();
      msg($("#login-message"), "Esta conta não tem permissão de administrador.", "error");
      showLogin();
      return;
    }

    if (!recoveryMode) {
      showDashboard(user);
      await refresh();
    }
  });

  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user && isAdmin(session.user) && !recoveryMode) {
    currentUser = session.user;
    showDashboard(session.user);
    await refresh();
  } else if (!recoveryMode) {
    showLogin();
  }
}

$("#login-form").onsubmit = async e => {
  e.preventDefault();
  if (!supabase) return;

  msg($("#login-message"), "Entrando...");
  const { data, error } = await supabase.auth.signInWithPassword({
    email: $("#login-email").value.trim(),
    password: $("#login-password").value
  });

  if (error) {
    msg($("#login-message"), "Não foi possível entrar. Confira o e-mail e a senha.", "error");
    return;
  }

  if (!isAdmin(data.user)) {
    await supabase.auth.signOut();
    msg($("#login-message"), "Esta conta não é o administrador autorizado.", "error");
    return;
  }

  msg($("#login-message"), "");
};

$("#forgot-password").onclick = async () => {
  if (!supabase) return;

  const email = $("#login-email").value.trim();
  if (!email) {
    msg($("#login-message"), "Digite seu e-mail primeiro.", "error");
    return;
  }

  const redirectTo = new URL("admin.html", window.location.href).href;

  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  if (error) {
    console.error(error);
    msg($("#login-message"), "Não foi possível enviar o e-mail de recuperação.", "error");
  } else {
    msg($("#login-message"), "E-mail de recuperação enviado. Abra o link recebido para criar uma nova senha.", "success");
  }
};

$("#reset-form")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!supabase) return;

  const pass = $("#new-password").value;
  const pass2 = $("#new-password-confirm").value;

  if (pass.length < 8) {
    msg($("#reset-message"), "Use uma senha com pelo menos 8 caracteres.", "error");
    return;
  }
  if (pass !== pass2) {
    msg($("#reset-message"), "As duas senhas precisam ser iguais.", "error");
    return;
  }

  const { error } = await supabase.auth.updateUser({ password: pass });

  if (error) {
    msg($("#reset-message"), "Não foi possível alterar a senha.", "error");
    return;
  }

  recoveryMode = false;
  msg($("#reset-message"), "Senha alterada com sucesso.", "success");

  const { data: { user } } = await supabase.auth.getUser();
  if (user && isAdmin(user)) {
    showDashboard(user);
    await refresh();
  }
});

$("#logout").onclick = async () => {
  if (supabase) await supabase.auth.signOut();
};

$("#new-event").onclick = () => openEditor();
$("#admin-search").oninput = renderList;

async function refresh() {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("date", { ascending: false });

  if (error) {
    console.error(error);
    $("#admin-events").innerHTML = '<div class="state-card">Erro ao carregar eventos.</div>';
    return;
  }

  allEvents = (data || []).map(normalizeEvent);
  renderList();
}

function renderList() {
  const t = $("#admin-search").value.trim().toLowerCase();
  const list = allEvents.filter(e =>
    [e.title, e.city, e.category].join(" ").toLowerCase().includes(t)
  );

  $("#admin-events").innerHTML = list.length
    ? list.map(e => `
      <div class="admin-event-item ${e.id === currentEventId ? "active" : ""}" data-id="${e.id}">
        <strong>${esc(e.title || "Sem título")}</strong>
        <span>
          <i class="status-dot ${e.published === false ? "off" : ""}"></i>
          ${esc(e.category || "")} • ${esc(e.date || "")}
        </span>
      </div>`).join("")
    : '<div class="state-card">Nenhum evento cadastrado.</div>';

  $$(".admin-event-item").forEach(x => {
    x.onclick = () => openEditor(allEvents.find(e => e.id === x.dataset.id));
  });
}

function openEditor(e = null) {
  currentEventId = e?.id || null;
  mediaDraft = (e?.media || []).map((m, i) => ({ ...m, order: i }));

  $("#editor-placeholder").classList.add("hidden");
  $("#event-form").classList.remove("hidden");
  $("#delete-event").classList.toggle("hidden", !e);
  $("#editor-title").textContent = e ? "Editar evento" : "Novo evento";

  $("#event-title").value = e?.title || "";
  $("#event-date").value = e?.date || new Date().toISOString().slice(0,10);
  $("#event-city").value = e?.city || "Alexandria/RN";
  $("#event-category").value = e?.category || "Aniversário";
  $("#event-cover").value = e?.coverUrl || "";
  $("#event-description").value = e?.description || "";
  $("#event-published").checked = e?.published !== false;
  $("#event-featured").checked = !!e?.featured;

  $$("#services-checks input").forEach(
    i => i.checked = (e?.services || []).includes(i.value)
  );

  renderMedia();
  renderList();
}

const selectedServices = () => $$("#services-checks input:checked").map(i => i.value);

$("#event-form").onsubmit = async e => {
  e.preventDefault();
  if (!supabase) return;

  $("#save-status").textContent = "Salvando...";
  const data = toPayload();

  try {
    if (currentEventId) {
      const { error } = await supabase
        .from("events")
        .update(data)
        .eq("id", currentEventId);
      if (error) throw error;
    } else {
      const { data: created, error } = await supabase
        .from("events")
        .insert({
          ...data,
          created_at: new Date().toISOString()
        })
        .select("id")
        .single();

      if (error) throw error;
      currentEventId = created.id;
    }

    $("#save-status").textContent = "Salvo.";
    await refresh();

    const saved = allEvents.find(e => e.id === currentEventId);
    if (saved) openEditor(saved);
  } catch (err) {
    console.error(err);
    $("#save-status").textContent = "Erro ao salvar.";
  }
};

$("#delete-event").onclick = async () => {
  if (!currentEventId || !supabase || !confirm("Excluir este evento?")) return;

  // Apaga os arquivos do Storage que pertencem ao evento.
  const stored = mediaDraft.filter(m => m.storagePath).map(m => m.storagePath);
  if (stored.length) {
    const { error: storageError } = await supabase.storage
      .from(supabaseConfig.bucket)
      .remove(stored);
    if (storageError) console.warn("Alguns arquivos não puderam ser apagados:", storageError);
  }

  const { error } = await supabase.from("events").delete().eq("id", currentEventId);
  if (error) {
    console.error(error);
    alert("Não foi possível excluir o evento.");
    return;
  }

  currentEventId = null;
  mediaDraft = [];
  $("#event-form").classList.add("hidden");
  $("#editor-placeholder").classList.remove("hidden");
  await refresh();
};

$("#upload-media").onclick = async () => {
  if (!supabase) return;

  const file = $("#media-file").files[0];
  if (!file) {
    msg($("#media-status"), "Escolha uma foto ou vídeo.", "error");
    return;
  }

  if (!currentEventId) {
    msg($("#media-status"), "Salve o evento primeiro. Depois envie os arquivos.", "error");
    return;
  }

  // Limite atual do plano Free do projeto: 50 MB por arquivo.
  const maxBytes = 50 * 1024 * 1024;
  if (file.size > maxBytes) {
    msg($("#media-status"), "Esse arquivo passa de 50 MB. Comprima o vídeo antes de enviar.", "error");
    return;
  }

  msg($("#media-status"), "Enviando arquivo...");

  try {
    const path = `${supabaseConfig.adminUid}/${currentEventId}/${Date.now()}-${slug(file.name)}`;

    const { error: uploadError } = await supabase.storage
      .from(supabaseConfig.bucket)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || undefined
      });

    if (uploadError) throw uploadError;

    const { data: publicData } = supabase.storage
      .from(supabaseConfig.bucket)
      .getPublicUrl(path);

    const url = publicData.publicUrl;

    mediaDraft.push({
      type: file.type.startsWith("video/") ? "video" : "image",
      url,
      caption: $("#media-caption").value.trim(),
      storagePath: path,
      order: mediaDraft.length
    });

    $("#media-file").value = "";
    $("#media-caption").value = "";
    renderMedia();

    msg($("#media-status"), "Arquivo enviado. Clique em Salvar evento para registrar a mídia.", "success");
  } catch (err) {
    console.error(err);
    msg($("#media-status"), `Erro ao enviar o arquivo: ${err.message || "verifique as permissões do Storage."}`, "error");
  }
};

$("#add-media-url").onclick = () => {
  const url = $("#media-url").value.trim();
  if (!url) {
    msg($("#media-status"), "Informe a URL.", "error");
    return;
  }

  mediaDraft.push({
    type: $("#media-type").value,
    url,
    caption: "",
    order: mediaDraft.length
  });

  $("#media-url").value = "";
  renderMedia();
};

function renderMedia() {
  $("#media-list").innerHTML = mediaDraft.map((m, i) => `
    <article class="admin-media-card" draggable="true" data-index="${i}">
      <div class="admin-media-preview">
        ${m.type === "video"
          ? `<video src="${esc(m.url)}" muted playsinline></video>`
          : `<img src="${esc(m.url)}" alt="">`}
      </div>
      <div class="admin-media-controls">
        <input data-caption="${i}" value="${esc(m.caption || "")}" placeholder="Legenda">
        <div class="admin-media-actions">
          ${m.type === "image" ? `<button type="button" class="small-btn" data-cover="${i}">Usar como capa</button>` : ""}
          <button type="button" class="small-btn" data-up="${i}">↑</button>
          <button type="button" class="small-btn" data-down="${i}">↓</button>
          <button type="button" class="small-btn danger" data-remove="${i}">Remover</button>
        </div>
      </div>
    </article>
  `).join("");

  $$("[data-caption]").forEach(x =>
    x.oninput = () => mediaDraft[+x.dataset.caption].caption = x.value
  );

  $$("[data-cover]").forEach(x =>
    x.onclick = () => {
      const m = mediaDraft[+x.dataset.cover];
      $("#event-cover").value = m.url;
      msg($("#media-status"), "Foto definida como capa. Salve o evento.", "success");
    }
  );

  $$("[data-up]").forEach(x => x.onclick = () => move(+x.dataset.up, -1));
  $$("[data-down]").forEach(x => x.onclick = () => move(+x.dataset.down, 1));
  $$("[data-remove]").forEach(x => x.onclick = () => removeMedia(+x.dataset.remove));

  enableDrag();
}

function move(i, d) {
  const j = i + d;
  if (j < 0 || j >= mediaDraft.length) return;
  [mediaDraft[i], mediaDraft[j]] = [mediaDraft[j], mediaDraft[i]];
  renderMedia();
}

async function removeMedia(i) {
  const m = mediaDraft[i];
  if (!confirm("Remover esta mídia?")) return;

  mediaDraft.splice(i, 1);
  renderMedia();

  if (m.storagePath && supabase) {
    const { error } = await supabase.storage
      .from(supabaseConfig.bucket)
      .remove([m.storagePath]);
    if (error) console.warn("Não foi possível remover o arquivo do Storage:", error);
  }
}

function enableDrag() {
  let from = null;

  $$(".admin-media-card").forEach(c => {
    c.ondragstart = () => {
      from = +c.dataset.index;
      c.classList.add("dragging");
    };
    c.ondragend = () => c.classList.remove("dragging");
    c.ondragover = e => e.preventDefault();
    c.ondrop = e => {
      e.preventDefault();
      const to = +c.dataset.index;
      if (from === null || from === to) return;
      const [item] = mediaDraft.splice(from, 1);
      mediaDraft.splice(to, 0, item);
      renderMedia();
    };
  });
}

init();
