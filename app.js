import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { supabaseConfig, isSupabaseConfigured } from "./supabase-config.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s = "") => String(s).replace(/[&<>"']/g, m => ({
  "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"
}[m]));
const fmt = (v) => {
  if (!v) return "";
  const [y,m,d] = v.split("-");
  return `${d}/${m}/${y}`;
};

let events = [];
let supabase = null;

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

async function load() {
  $("#portfolio-loading").classList.remove("hidden");

  if (!isSupabaseConfigured) {
    $("#portfolio-loading").textContent = "O portfólio ainda não foi conectado ao Supabase.";
    return;
  }

  try {
    supabase = createClient(supabaseConfig.url, supabaseConfig.publishableKey);

    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("published", true)
      .order("date", { ascending: false });

    if (error) throw error;
    events = (data || []).map(normalizeEvent);
  } catch (e) {
    console.error("Erro ao carregar portfólio:", e);
    $("#portfolio-loading").textContent = "Não foi possível carregar os eventos agora.";
    return;
  }

  $("#portfolio-loading").classList.add("hidden");
  buildFilters();
  render();
}

function buildFilters() {
  const cats = [...new Set(events.map(e => e.category).filter(Boolean))].sort();
  const sv = [...new Set(events.flatMap(e => e.services || []))].sort();

  $("#filter-event").innerHTML =
    '<option value="todos">Todos</option>' +
    cats.map(v => `<option>${esc(v)}</option>`).join("");

  $("#filter-service").innerHTML =
    '<option value="todos">Todos</option>' +
    sv.map(v => `<option>${esc(v)}</option>`).join("");
}

let mainCategory = "todos";

function filtered() {
  const c = $("#filter-event").value;
  const s = $("#filter-service").value;
  const t = $("#filter-search").value.trim().toLowerCase();

  return events.filter(e => {
    const hay = [
      e.title, e.city, e.description, e.category,
      ...(e.services || []),
      ...(e.media || []).map(m => m.caption)
    ].join(" ").toLowerCase();

    const mainCategoryOk =
      mainCategory === "todos" ||
      e.category === mainCategory ||
      (mainCategory === "Outros" && !["Aniversário","Casamento","Formatura","Show","Evento escolar","Festa pública"].includes(e.category));

    return mainCategoryOk &&
      (c === "todos" || e.category === c) &&
      (s === "todos" || (e.services || []).includes(s)) &&
      (!t || hay.includes(t));
  });
}

function cover(e) {
  return e.coverUrl ||
    (e.media || []).find(m => m.type === "image")?.url ||
    "logo-tharlyan.jpeg";
}

function render() {
  const list = filtered();
  $("#portfolio-empty").classList.toggle("hidden", !!list.length);

  $("#portfolio-grid").innerHTML = list.map(e => `
    <article class="event-card" data-event="${esc(e.id)}">
      <div class="event-cover">
        <img src="${esc(cover(e))}" alt="${esc(e.title)}" loading="lazy">
        ${e.featured ? '<span class="featured-badge">Destaque</span>' : ""}
      </div>
      <div class="event-body">
        <div class="event-meta">${esc(e.category || "Evento")} • ${fmt(e.date)}</div>
        <h3>${esc(e.title)}</h3>
        <p>${esc(e.city || "")}${e.description ? ` — ${esc(e.description.slice(0,110))}${e.description.length > 110 ? "…" : ""}` : ""}</p>
        <div class="event-tags">
          ${(e.services || []).slice(0,4).map(s => `<span class="tag">${esc(s)}</span>`).join("")}
        </div>
      </div>
    </article>
  `).join("");

  $$(".event-card").forEach(x => x.onclick = () => openEvent(x.dataset.event));
}

function openEvent(id) {
  const e = events.find(x => x.id === id);
  if (!e) return;

  const media = [...(e.media || [])].sort((a,b) => (a.order || 0) - (b.order || 0));

  $("#modal-content").innerHTML = `
    <article class="modal-event">
      <span class="eyebrow">${esc(e.category || "Evento")} • ${fmt(e.date)}</span>
      <h2>${esc(e.title)}</h2>
      <p>${esc(e.city || "")}</p>
      <p>${esc(e.description || "")}</p>
      <div class="event-tags">
        ${(e.services || []).map(s => `<span class="tag">${esc(s)}</span>`).join("")}
      </div>
      <div class="modal-media-grid">
        ${media.map(m => `
          <div class="media-item">
            ${m.type === "video"
              ? `<video controls playsinline preload="metadata" src="${esc(m.url)}"></video>`
              : `<img src="${esc(m.url)}" alt="${esc(m.caption || e.title)}" loading="lazy">`}
            ${m.caption ? `<div class="media-caption">${esc(m.caption)}</div>` : ""}
          </div>
        `).join("")}
      </div>
    </article>`;

  $("#modal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  $("#modal").classList.add("hidden");
  document.body.style.overflow = "";
}

["#filter-event","#filter-service","#filter-search"].forEach(
  s => $(s).addEventListener("input", render)
);

$$("[data-category-card]").forEach(card => {
  card.addEventListener("click", () => {
    mainCategory = card.dataset.categoryCard;
    $$("[data-category-card]").forEach(c => c.classList.remove("active"));
    card.classList.add("active");
    $("#filter-event").value = "todos";
    render();
    document.querySelector("#portfolio-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});
$$("[data-close-modal]").forEach(x => x.onclick = closeModal);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

$(".menu-toggle").onclick = () => {
  const nav = $(".nav");
  nav.classList.toggle("open");
  $(".menu-toggle").setAttribute("aria-expanded", nav.classList.contains("open"));
};
$$(".nav a").forEach(a => a.onclick = () => {
  $(".nav").classList.remove("open");
  $(".menu-toggle").setAttribute("aria-expanded", "false");
});

load();
