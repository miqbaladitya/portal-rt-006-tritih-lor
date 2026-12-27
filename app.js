(() => {
  "use strict";

  const CFG = window.PORTAL_CONFIG;
  const COOLDOWN_STORAGE_KEY = "portal_rt06_last_submit_ts";
  const VALID_VIEWS = ["beranda", "jadwal", "layanan"];
  const MONTH_NAMES = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
  ];
  const DAY_NAMES = [
    "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"
  ];

  const state = {
    currentView: "beranda",
    loading: false,
    error: null,
    updatedAt: null,
    hasLoadedOnce: false,
    pengumuman: [],
    jadwal: [],
    kontakPengurus: [],
    kontakSource: "fallback", // "sheets" | "fallback"
    jadwalTab: "kegiatan", // "kegiatan" | "ronda"
    jadwalSearch: "",
    rondaHariFilter: "all",
    rondaBlokFilter: "all",
    submitting: false,
    lastSubmittedRefId: ""
  };

  // ==================== SAFE DOM HELPERS (XSS-FREE) ====================

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, val] of Object.entries(attrs)) {
      if (val === null || val === undefined || val === false) continue;
      if (key === "className") {
        node.className = val;
      } else if (key === "text") {
        node.textContent = String(val);
      } else if (key === "href") {
        const safeUrl = sanitizeUrl(val);
        if (safeUrl) node.setAttribute("href", safeUrl);
      } else if (key === "onClick" && typeof val === "function") {
        node.addEventListener("click", val);
      } else if (key === "dataset" && typeof val === "object") {
        for (const [dKey, dVal] of Object.entries(val)) {
          node.dataset[dKey] = String(dVal);
        }
      } else {
        node.setAttribute(key, val === true ? "" : String(val));
      }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child === null || child === undefined || child === false) continue;
      if (typeof child === "string" || typeof child === "number") {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  function svgIcon(paths, className = "h-4 w-4") {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", className);
    for (const spec of paths) {
      const shape = document.createElementNS(ns, spec.tag);
      for (const [k, v] of Object.entries(spec.attrs)) {
        shape.setAttribute(k, v);
      }
      svg.appendChild(shape);
    }
    return svg;
  }

  function sanitizeUrl(url) {
    const str = String(url || "").trim();
    if (str.startsWith("#")) return str;
    if (/^https:\/\/wa\.me\/[0-9]+(\?.*)?$/i.test(str)) return str;
    return "";
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function buildWaUrl(noWa, jabatan = "Pengurus RT", customText = "") {
    let digits = String(noWa || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) {
      digits = "62" + digits.slice(1);
    }
    const labelJabatan = String(jabatan || "Pengurus RT").trim() || "Pengurus RT";
    const text =
      customText ||
      `Halo ${labelJabatan} (RT. 006 RW. 001), saya warga ingin bertanya.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  function formatPhoneDisplay(phone) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "-";
    if (digits.startsWith("62")) {
      digits = `0${digits.slice(2)}`;
    }
    return digits.replace(/(\d{4})(\d{4})(\d+)/, "$1-$2-$3");
  }

  function parseIsoDateOnly(value) {
    const s = String(value || "").trim();
    const match = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date;
  }

  function formatTanggalIndo(value, includeDay = false) {
    const raw = String(value || "").trim();
    if (!raw) return "-";
    const d = parseIsoDateOnly(raw);
    if (!d) return raw;
    const text = `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
    return includeDay ? `${DAY_NAMES[d.getDay()]}, ${text}` : text;
  }

  function formatUpdatedTime(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}, ${hh}.${mm} WIB`;
  }

  function isPinnedValue(value) {
    if (value === true || value === 1) return true;
    const s = String(value || "").trim().toLowerCase();
    return s === "ya" || s === "true" || s === "1" || s === "yes";
  }

  function getKategoriBadgeClass(kategori) {
    const k = String(kategori || "").trim().toLowerCase();
    if (k === "penting" || k === "darurat") {
      return "bg-rose-50 text-rose-700 ring-rose-200";
    }
    if (k === "kegiatan") {
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    }
    if (k === "keamanan") {
      return "bg-sky-50 text-sky-700 ring-sky-200";
    }
    return "bg-slate-100 text-slate-700 ring-slate-200";
  }

  // ==================== ROUTING ====================

  function getViewFromHash() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim().toLowerCase();
    return VALID_VIEWS.includes(raw) ? raw : "beranda";
  }

  function switchView(view, updateHash = false) {
    const target = VALID_VIEWS.includes(view) ? view : "beranda";
    state.currentView = target;

    if (updateHash && window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`;
    }

    document.querySelectorAll("[data-view]").forEach((sec) => {
      sec.classList.toggle("hidden", sec.dataset.view !== target);
    });

    document.querySelectorAll(".nav-desktop-link").forEach((link) => {
      const active = link.dataset.navLink === target;
      link.className = active
        ? "nav-desktop-link rounded-lg bg-white px-4 py-2 text-sm font-bold text-brand-800 shadow-sm transition-colors"
        : "nav-desktop-link rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-900";
      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll(".nav-mobile-link").forEach((link) => {
      const active = link.dataset.navLink === target;
      link.className = active
        ? "nav-mobile-link flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-bold text-brand-700 transition-colors"
        : "nav-mobile-link flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold text-slate-500 transition-colors";
      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // ==================== API FETCH (GET ?resource=all) ====================

  function normalizePengumuman(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => {
        if (!item || typeof item !== "object") return false;
        const st = String(item.status || "aktif").trim().toLowerCase();
        return st === "aktif";
      })
      .map((item) => ({
        id: String(item.id || ""),
        tanggal: String(item.tanggal || ""),
        judul: String(item.judul || "(Tanpa Judul)"),
        kategori: String(item.kategori || "Umum"),
        isi: String(item.isi || ""),
        disematkan: isPinnedValue(item.disematkan),
        penulis: String(item.penulis || "Pengurus RT")
      }))
      .sort((a, b) => {
        if (a.disematkan !== b.disematkan) return a.disematkan ? -1 : 1;
        const da = parseIsoDateOnly(a.tanggal)?.getTime() || Date.parse(a.tanggal) || 0;
        const db = parseIsoDateOnly(b.tanggal)?.getTime() || Date.parse(b.tanggal) || 0;
        return db - da;
      });
  }

  function normalizeJadwal(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => {
        if (!item || typeof item !== "object") return false;
        const st = String(item.status || "aktif").trim().toLowerCase();
        return st === "aktif";
      })
      .map((item) => ({
        id: String(item.id || ""),
        tipe: String(item.tipe || "").trim().toLowerCase(),
        judul_atau_blok: String(item.judul_atau_blok || "-"),
        hari_atau_tanggal: String(item.hari_atau_tanggal || ""),
        waktu: String(item.waktu || "-"),
        lokasi_atau_pos: String(item.lokasi_atau_pos || ""),
        petugas_atau_pj: String(item.petugas_atau_pj || ""),
        catatan: String(item.catatan || "")
      }))
      .filter((item) => item.tipe === "kegiatan" || item.tipe === "ronda");
  }

  function normalizeKontakPengurus(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => {
        if (!item || typeof item !== "object") return false;
        const st = String(item.status || "aktif").trim().toLowerCase();
        return st === "aktif";
      })
      .map((item) => ({
        id: String(item.id || "").trim(),
        nama: String(item.nama || "").trim(),
        jabatan: String(item.jabatan || "Pengurus RT").trim(),
        noWa: String(item.no_wa ?? item.noWa ?? item.whatsapp ?? "").trim(),
        keterangan: String(item.keterangan || "").trim()
      }))
      .filter((item) => item.nama.length > 0);
  }

  function getActivePengurusList() {
    if (state.kontakPengurus.length > 0) {
      return state.kontakPengurus;
    }
    return CFG.pengurus;
  }

  function setRefreshBusy(isBusy) {
    const btn = document.getElementById("btn-refresh-global");
    const icon = document.getElementById("icon-refresh-global");
    if (btn) btn.disabled = isBusy;
    if (icon) icon.classList.toggle("animate-spin", isBusy);
  }

  async function loadPublicData() {
    if (state.loading) return;
    state.loading = true;
    state.error = null;
    setRefreshBusy(true);
    renderStats();
    renderPengumuman();
    renderJadwal();

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CFG.requestTimeoutMs);

    try {
      const url = `${CFG.endpointUrl}?resource=all`;
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal
      });

      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }

      const payload = await res.json();
      if (!payload || payload.ok !== true || !payload.data) {
        throw new Error(payload?.message || "Respons data dari server tidak valid.");
      }

      state.pengumuman = normalizePengumuman(payload.data.pengumuman);
      state.jadwal = normalizeJadwal(payload.data.jadwal);

      const remoteKontak = normalizeKontakPengurus(payload.data.kontak_pengurus);
      if (remoteKontak.length > 0) {
        state.kontakPengurus = remoteKontak;
        state.kontakSource = "sheets";
      } else {
        state.kontakPengurus = [];
        state.kontakSource = "fallback";
      }

      state.updatedAt = payload.updated_at || new Date().toISOString();
      state.hasLoadedOnce = true;
      state.error = null;

      syncRondaBlokOptions();
    } catch (err) {
      if (!state.hasLoadedOnce) {
        state.kontakPengurus = [];
        state.kontakSource = "fallback";
      }
      if (err && err.name === "AbortError") {
        state.error = "Waktu koneksi habis. Pastikan jaringan internet stabil lalu coba muat ulang.";
      } else {
        state.error = "Gagal memuat data terbaru dari pengurus RT. Silakan coba muat ulang beberapa saat lagi.";
      }
    } finally {
      window.clearTimeout(timer);
      state.loading = false;
      setRefreshBusy(false);
      renderStats();
      renderPengumuman();
      renderJadwal();
      renderPengurus();
    }
  }

  // ==================== RENDERING: BERANDA ====================

  function renderProfilAndPengurus() {
    const profilEl = document.getElementById("profil-singkat-text");
    if (profilEl) {
      profilEl.textContent = CFG.identitas.profilSingkat;
    }
    renderPengurus();
  }

  function renderPengurus() {
    const grid = document.getElementById("pengurus-grid");
    if (!grid) return;
    clearNode(grid);

    const list = getActivePengurusList();

    list.forEach((p) => {
      const initials = p.nama
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0] || "")
        .join("")
        .toUpperCase();

      const waUrl = buildWaUrl(p.noWa, p.jabatan);

      const actionNode = waUrl
        ? el(
            "a",
            {
              href: waUrl,
              target: "_blank",
              rel: "noopener noreferrer",
              "aria-label": `Hubungi ${p.nama} (${p.jabatan}) lewat WhatsApp`,
              className:
                "inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-95"
            },
            [
              svgIcon(
                [
                  {
                    tag: "path",
                    attrs: {
                      d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
                    }
                  }
                ],
                "h-3.5 w-3.5"
              ),
              el("span", { text: "WA" })
            ]
          )
        : el("span", {
            className: "shrink-0 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500",
            text: "No. belum ada"
          });

      const infoChildren = [
        el("div", {
          className: "truncate text-sm font-extrabold text-slate-900",
          text: p.nama
        }),
        el("div", {
          className: "text-xs font-semibold text-brand-700",
          text: p.jabatan
        }),
        el("div", {
          className: "mt-0.5 text-[11px] text-slate-500",
          text: formatPhoneDisplay(p.noWa)
        })
      ];

      const card = el(
        "div",
        {
          className:
            "flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-brand-200"
        },
        [
          el("div", { className: "flex min-w-0 items-center gap-3" }, [
            el(
              "div",
              {
                className:
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-extrabold text-brand-700 ring-1 ring-inset ring-brand-100",
                "aria-hidden": "true",
                text: initials || "RT"
              }
            ),
            el("div", { className: "min-w-0" }, infoChildren)
          ]),
          actionNode
        ]
      );
      grid.appendChild(card);
    });
  }

  function renderStats() {
    const statP = document.getElementById("stat-pengumuman");
    const statK = document.getElementById("stat-kegiatan");
    const statR = document.getElementById("stat-ronda");
    if (!statP || !statK || !statR) return;

    if (!state.hasLoadedOnce) {
      statP.textContent = "-";
      statK.textContent = "-";
      statR.textContent = "-";
      return;
    }

    const kegiatanCount = state.jadwal.filter((j) => j.tipe === "kegiatan").length;
    const rondaCount = state.jadwal.filter((j) => j.tipe === "ronda").length;
    statP.textContent = String(state.pengumuman.length);
    statK.textContent = String(kegiatanCount);
    statR.textContent = String(rondaCount);
  }

  function renderSkeletonList(container, count = 3) {
    clearNode(container);
    for (let i = 0; i < count; i += 1) {
      container.appendChild(
        el("div", { className: "rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-2.5" }, [
          el("div", { className: "flex gap-2" }, [
            el("div", { className: "skeleton h-5 w-20 rounded-full" }),
            el("div", { className: "skeleton h-5 w-24 rounded-full" })
          ]),
          el("div", { className: "skeleton h-5 w-3/4 rounded-md" }),
          el("div", { className: "skeleton h-4 w-full rounded-md" }),
          el("div", { className: "skeleton h-4 w-2/3 rounded-md" })
        ])
      );
    }
  }

  function renderErrorState(container, message) {
    clearNode(container);
    container.appendChild(
      el(
        "div",
        {
          className:
            "rounded-2xl border border-amber-200 bg-amber-50/80 p-5 text-center space-y-3",
          role: "alert"
        },
        [
          el(
            "div",
            { className: "mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700" },
            [
              svgIcon(
                [
                  { tag: "path", attrs: { d: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" } },
                  { tag: "line", attrs: { x1: "12", y1: "9", x2: "12", y2: "13" } },
                  { tag: "line", attrs: { x1: "12", y1: "17", x2: "12.01", y2: "17" } }
                ],
                "h-5 w-5"
              )
            ]
          ),
          el("div", { className: "space-y-1" }, [
            el("p", { className: "text-sm font-bold text-amber-900", text: "Data belum dapat dimuat" }),
            el("p", { className: "text-xs text-amber-800 sm:text-sm", text: message })
          ]),
          el(
            "button",
            {
              type: "button",
              onClick: loadPublicData,
              className:
                "inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-800 active:scale-95"
            },
            [
              svgIcon(
                [
                  { tag: "path", attrs: { d: "M21 12a9 9 0 1 1-2.64-6.36" } },
                  { tag: "polyline", attrs: { points: "21 3 21 9 15 9" } }
                ],
                "h-3.5 w-3.5"
              ),
              el("span", { text: "Muat Ulang" })
            ]
          )
        ]
      )
    );
  }

  function renderEmptyState(container, title, subtitle) {
    clearNode(container);
    container.appendChild(
      el(
        "div",
        { className: "rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center space-y-2" },
        [
          el(
            "div",
            { className: "mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400" },
            [
              svgIcon(
                [
                  { tag: "path", attrs: { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" } },
                  { tag: "polyline", attrs: { points: "14 2 14 8 20 8" } }
                ],
                "h-5 w-5"
              )
            ]
          ),
          el("p", { className: "text-sm font-bold text-slate-700", text: title }),
          el("p", { className: "text-xs text-slate-500", text: subtitle })
        ]
      )
    );
  }

  function renderPengumuman() {
    const container = document.getElementById("pengumuman-container");
    const meta = document.getElementById("pengumuman-meta");
    if (!container || !meta) return;

    if (state.loading && !state.hasLoadedOnce) {
      meta.textContent = "Memuat pengumuman terbaru...";
      renderSkeletonList(container, 3);
      return;
    }

    if (state.error && !state.hasLoadedOnce) {
      meta.textContent = "Gagal terhubung ke sumber data.";
      renderErrorState(container, state.error);
      return;
    }

    if (state.error && state.hasLoadedOnce) {
      meta.textContent = `Gagal memperbarui. Menampilkan data terakhir.`;
    } else if (state.updatedAt) {
      meta.textContent = `Diperbarui: ${formatUpdatedTime(state.updatedAt)}`;
    } else {
      meta.textContent = "";
    }

    if (state.pengumuman.length === 0) {
      renderEmptyState(
        container,
        "Belum ada pengumuman aktif",
        "Informasi resmi dari pengurus RT. 006 RW. 001 akan tampil di sini."
      );
      return;
    }

    clearNode(container);

    // Optional non-blocking notice if refresh failed while showing cached data
    if (state.error && state.hasLoadedOnce) {
      container.appendChild(
        el(
          "div",
          {
            className: "flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800",
            role: "alert"
          },
          [
            el("span", { text: state.error }),
            el("button", {
              type: "button",
              onClick: loadPublicData,
              className: "shrink-0 font-bold underline hover:text-amber-900",
              text: "Coba lagi"
            })
          ]
        )
      );
    }

    state.pengumuman.forEach((item) => {
      const badges = [];
      if (item.disematkan) {
        badges.push(
          el(
            "span",
            {
              className:
                "inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200"
            },
            [
              svgIcon(
                [
                  { tag: "path", attrs: { d: "M12 17v5" } },
                  { tag: "path", attrs: { d: "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" } }
                ],
                "h-3 w-3"
              ),
              el("span", { text: "Disematkan" })
            ]
          )
        );
      }

      badges.push(
        el("span", {
          className: `inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${getKategoriBadgeClass(item.kategori)}`,
          text: item.kategori
        })
      );

      const preview = item.isi.length > 155 ? `${item.isi.slice(0, 155).trim()}...` : item.isi;

      const card = el(
        "article",
        {
          className: item.disematkan
            ? "rounded-2xl border border-amber-200 bg-white p-4 shadow-sm ring-1 ring-amber-100 transition hover:shadow-md sm:p-5"
            : "rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow-md sm:p-5"
        },
        [
          el("div", { className: "flex flex-wrap items-center justify-between gap-2" }, [
            el("div", { className: "flex flex-wrap items-center gap-1.5" }, badges),
            el("time", {
              className: "text-[11px] font-medium text-slate-500",
              text: formatTanggalIndo(item.tanggal)
            })
          ]),
          el("h3", {
            className: "mt-2.5 text-[15px] font-extrabold leading-snug text-slate-900 sm:text-base",
            text: item.judul
          }),
          el("p", {
            className: "mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600",
            text: preview
          }),
          el("div", { className: "mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5" }, [
            el("span", {
              className: "text-xs font-medium text-slate-500",
              text: `Oleh: ${item.penulis}`
            }),
            el("button", {
              type: "button",
              onClick: () => openPengumumanModal(item),
              className:
                "inline-flex items-center gap-1 text-xs font-bold text-brand-700 transition hover:text-brand-900",
              text: "Baca selengkapnya →"
            })
          ])
        ]
      );

      container.appendChild(card);
    });
  }

  // ==================== MODAL PENGUMUMAN ====================

  function openPengumumanModal(item) {
    const modal = document.getElementById("pengumuman-modal");
    const badgesEl = document.getElementById("modal-badges");
    const titleEl = document.getElementById("modal-title");
    const metaEl = document.getElementById("modal-meta");
    const bodyEl = document.getElementById("modal-body");
    if (!modal || !badgesEl || !titleEl || !metaEl || !bodyEl) return;

    clearNode(badgesEl);
    if (item.disematkan) {
      badgesEl.appendChild(
        el("span", {
          className:
            "rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200",
          text: "Disematkan"
        })
      );
    }
    badgesEl.appendChild(
      el("span", {
        className: `rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${getKategoriBadgeClass(item.kategori)}`,
        text: item.kategori
      })
    );

    titleEl.textContent = item.judul;
    metaEl.textContent = `${formatTanggalIndo(item.tanggal, true)} · Oleh ${item.penulis}`;
    bodyEl.textContent = item.isi || "(Tidak ada rincian tambahan)";

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.classList.add("overflow-hidden");
    document.getElementById("modal-close-btn")?.focus();
  }

  function closePengumumanModal() {
    const modal = document.getElementById("pengumuman-modal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    document.body.classList.remove("overflow-hidden");
  }

  // ==================== RENDERING: JADWAL & RONDA ====================

  function syncRondaBlokOptions() {
    const select = document.getElementById("ronda-blok-select");
    if (!select) return;
    const prev = state.rondaBlokFilter;
    const unique = Array.from(
      new Set(
        state.jadwal
          .filter((j) => j.tipe === "ronda")
          .map((j) => j.judul_atau_blok.trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, "id"));

    clearNode(select);
    select.appendChild(el("option", { value: "all", text: "Semua Blok / Pos" }));
    unique.forEach((blok) => {
      select.appendChild(el("option", { value: blok, text: blok }));
    });
    state.rondaBlokFilter = unique.includes(prev) ? prev : "all";
    select.value = state.rondaBlokFilter;
  }

  function renderRondaHariPills() {
    const strip = document.getElementById("ronda-hari-pills");
    if (!strip) return;
    clearNode(strip);

    const options = [{ value: "all", label: "Semua Hari" }].concat(
      CFG.urutanHari.map((h) => ({ value: h.toLowerCase(), label: h }))
    );

    options.forEach((opt) => {
      const active = state.rondaHariFilter === opt.value;
      strip.appendChild(
        el("button", {
          type: "button",
          onClick: () => {
            state.rondaHariFilter = opt.value;
            renderRondaHariPills();
            renderJadwal();
          },
          className: active
            ? "shrink-0 rounded-full bg-brand-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition"
            : "shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-200",
          text: opt.label
        })
      );
    });
  }

  function updateJadwalTabUI() {
    document.querySelectorAll(".jadwal-tab-btn").forEach((btn) => {
      const active = btn.dataset.jadwalTab === state.jadwalTab;
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.className = active
        ? "jadwal-tab-btn rounded-lg bg-white px-3 py-2.5 text-sm font-extrabold text-brand-800 shadow-sm transition"
        : "jadwal-tab-btn rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:text-slate-900";
    });

    const isRonda = state.jadwalTab === "ronda";
    const hariPills = document.getElementById("ronda-hari-pills");
    const blokWrap = document.getElementById("ronda-blok-wrap");
    const searchInput = document.getElementById("jadwal-search");

    if (hariPills) hariPills.classList.toggle("hidden", !isRonda);
    if (blokWrap) blokWrap.classList.toggle("hidden", !isRonda);
    if (searchInput) {
      searchInput.placeholder = isRonda
        ? "Cari blok, hari, pos, atau nama petugas..."
        : "Cari nama agenda, lokasi, atau penanggung jawab...";
    }
  }

  function renderJadwalMetaRow(iconPaths, label, value) {
    if (!value) return null;
    return el("div", { className: "flex items-start gap-2 text-xs text-slate-600 sm:text-sm" }, [
      svgIcon(iconPaths, "mt-0.5 h-4 w-4 shrink-0 text-slate-400"),
      el("div", { className: "min-w-0" }, [
        el("span", { className: "font-semibold text-slate-700", text: `${label}: ` }),
        el("span", { text: value })
      ])
    ]);
  }

  function renderJadwal() {
    const container = document.getElementById("jadwal-container");
    if (!container) return;

    updateJadwalTabUI();

    if (state.loading && !state.hasLoadedOnce) {
      renderSkeletonList(container, 3);
      return;
    }

    if (state.error && !state.hasLoadedOnce) {
      renderErrorState(container, state.error);
      return;
    }

    const q = state.jadwalSearch.trim().toLowerCase();
    let items = state.jadwal.filter((item) => item.tipe === state.jadwalTab);

    if (state.jadwalTab === "ronda") {
      if (state.rondaHariFilter !== "all") {
        items = items.filter(
          (item) => item.hari_atau_tanggal.trim().toLowerCase().includes(state.rondaHariFilter)
        );
      }
      if (state.rondaBlokFilter !== "all") {
        items = items.filter(
          (item) => item.judul_atau_blok.trim() === state.rondaBlokFilter
        );
      }
    }

    if (q) {
      items = items.filter((item) => {
        const hay = [
          item.judul_atau_blok,
          item.hari_atau_tanggal,
          item.waktu,
          item.lokasi_atau_pos,
          item.petugas_atau_pj,
          item.catatan
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }

    if (state.jadwalTab === "kegiatan") {
      items.sort((a, b) => {
        const da = parseIsoDateOnly(a.hari_atau_tanggal)?.getTime() || Date.parse(a.hari_atau_tanggal) || Number.MAX_SAFE_INTEGER;
        const db = parseIsoDateOnly(b.hari_atau_tanggal)?.getTime() || Date.parse(b.hari_atau_tanggal) || Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    } else {
      const dayIdx = (val) => {
        const lower = String(val || "").toLowerCase();
        const found = CFG.urutanHari.findIndex((d) => lower.includes(d.toLowerCase()));
        return found === -1 ? 99 : found;
      };
      items.sort((a, b) => {
        const diff = dayIdx(a.hari_atau_tanggal) - dayIdx(b.hari_atau_tanggal);
        return diff !== 0 ? diff : a.judul_atau_blok.localeCompare(b.judul_atau_blok, "id");
      });
    }

    if (items.length === 0) {
      renderEmptyState(
        container,
        state.jadwalTab === "ronda"
          ? "Jadwal ronda tidak ditemukan"
          : "Belum ada agenda kegiatan",
        q || state.rondaHariFilter !== "all" || state.rondaBlokFilter !== "all"
          ? "Coba ubah filter hari, blok, atau kata kunci pencarian."
          : "Data jadwal terbaru dari pengurus RT akan muncul otomatis di sini."
      );
      return;
    }

    clearNode(container);

    items.forEach((item) => {
      const isRonda = item.tipe === "ronda";
      const dateLabel = isRonda
        ? item.hari_atau_tanggal || "-"
        : formatTanggalIndo(item.hari_atau_tanggal, true);

      const petugasList = isRonda
        ? item.petugas_atau_pj
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const bodyRows = [
        renderJadwalMetaRow(
          [
            { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
            { tag: "polyline", attrs: { points: "12 6 12 12 16 14" } }
          ],
          "Waktu",
          item.waktu
        ),
        renderJadwalMetaRow(
          [
            { tag: "path", attrs: { d: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" } },
            { tag: "circle", attrs: { cx: "12", cy: "10", r: "3" } }
          ],
          isRonda ? "Pos" : "Lokasi",
          item.lokasi_atau_pos
        )
      ];

      if (!isRonda && item.petugas_atau_pj) {
        bodyRows.push(
          renderJadwalMetaRow(
            [
              { tag: "path", attrs: { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" } },
              { tag: "circle", attrs: { cx: "9", cy: "7", r: "4" } }
            ],
            "PJ",
            item.petugas_atau_pj
          )
        );
      }

      const cardChildren = [
        el("div", { className: "flex flex-wrap items-center justify-between gap-2" }, [
          el("span", {
            className: isRonda
              ? "inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200"
              : "inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200",
            text: dateLabel
          }),
          el("span", {
            className: "text-[11px] font-semibold uppercase tracking-wide text-slate-400",
            text: isRonda ? "Ronda Malam" : "Kegiatan RT"
          })
        ]),
        el("h3", {
          className: "mt-2 text-[15px] font-extrabold text-slate-900 sm:text-base",
          text: item.judul_atau_blok
        }),
        el("div", { className: "mt-2.5 space-y-1.5" }, bodyRows)
      ];

      if (isRonda && petugasList.length > 0) {
        cardChildren.push(
          el("div", { className: "mt-3 border-t border-slate-100 pt-2.5" }, [
            el("div", {
              className: "mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500",
              text: "Petugas Ronda"
            }),
            el(
              "div",
              { className: "flex flex-wrap gap-1.5" },
              petugasList.map((nama) =>
                el("span", {
                  className:
                    "rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700",
                  text: nama
                })
              )
            )
          ])
        );
      }

      if (item.catatan) {
        cardChildren.push(
          el("p", {
            className:
              "mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 ring-1 ring-inset ring-slate-200/70",
            text: item.catatan
          })
        );
      }

      container.appendChild(
        el(
          "article",
          {
            className:
              "rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-brand-200 sm:p-5"
          },
          cardChildren
        )
      );
    });
  }

  // ==================== LAYANAN WARGA (FORM + POST) ====================

  function getSelectedJenisLayanan() {
    const checked = document.querySelector('input[name="jenis_layanan"]:checked');
    return checked ? checked.value : "surat_pengantar";
  }

  function syncFormByJenis() {
    const jenis = getSelectedJenisLayanan();
    const isSurat = jenis === "surat_pengantar";
    const select = document.getElementById("input-keperluan");
    const labelKeperluan = document.getElementById("label-keperluan");
    const labelKeterangan = document.getElementById("label-keterangan");
    const textarea = document.getElementById("input-keterangan");
    const hint = document.getElementById("layanan-hint");
    const submitLabel = document.getElementById("submit-label");

    if (labelKeperluan) {
      clearNode(labelKeperluan);
      labelKeperluan.appendChild(
        document.createTextNode(isSurat ? "Jenis Surat Pengantar " : "Kategori Laporan ")
      );
      labelKeperluan.appendChild(el("span", { className: "text-red-600", text: "*" }));
    }

    if (select) {
      const options = isSurat ? CFG.keperluanSurat : CFG.kategoriLaporan;
      clearNode(select);
      select.appendChild(
        el("option", {
          value: "",
          text: isSurat ? "-- Pilih jenis surat --" : "-- Pilih kategori laporan --"
        })
      );
      options.forEach((opt) => {
        select.appendChild(el("option", { value: opt, text: opt }));
      });
    }

    if (labelKeterangan) {
      clearNode(labelKeterangan);
      labelKeterangan.appendChild(
        document.createTextNode(
          isSurat ? "Keperluan / Keterangan Singkat " : "Kronologi / Detail Laporan "
        )
      );
      labelKeterangan.appendChild(el("span", { className: "text-red-600", text: "*" }));
    }

    if (textarea) {
      textarea.placeholder = isSurat
        ? "Contoh: Untuk perpanjangan KTP di kantor kecamatan hari Senin."
        : "Contoh: Lampu jalan di pertigaan Blok B padam sejak 2 hari lalu.";
    }

    if (hint) {
      clearNode(hint);
      if (isSurat) {
        hint.appendChild(document.createTextNode("Demi keamanan privasi, formulir ini "));
        hint.appendChild(el("strong", { text: "tidak meminta NIK/No. KK" }));
        hint.appendChild(
          document.createTextNode(
            ". Harap siapkan KTP/KK asli atau fotokopi saat pengambilan surat di pengurus RT."
          )
        );
      } else {
        hint.textContent =
          "Sampaikan laporan secara singkat, jelas, dan faktual agar pengurus RT dapat segera menindaklanjuti.";
      }
    }

    if (submitLabel && !state.submitting) {
      submitLabel.textContent = isSurat ? "Kirim Pengajuan Surat" : "Kirim Laporan Warga";
    }
  }

  function clearFormErrors() {
    ["nama", "wa", "alamat", "keperluan", "keterangan"].forEach((key) => {
      const p = document.getElementById(`err-${key}`);
      if (p) {
        p.textContent = "";
        p.classList.add("hidden");
      }
    });
    const banner = document.getElementById("form-error-banner");
    if (banner) {
      banner.textContent = "";
      banner.classList.add("hidden");
    }
  }

  function setFieldError(key, message) {
    const p = document.getElementById(`err-${key}`);
    if (p) {
      p.textContent = message;
      p.classList.remove("hidden");
    }
  }

  function showFormBannerError(message) {
    const banner = document.getElementById("form-error-banner");
    if (banner) {
      banner.textContent = message;
      banner.classList.remove("hidden");
    }
  }

  function normalizeWaInput(raw) {
    let digits = String(raw || "").replace(/[^\d+]/g, "");
    if (digits.startsWith("+62")) {
      digits = `62${digits.slice(3)}`;
    }
    return digits.replace(/\D/g, "");
  }

  function getCooldownRemainingSec() {
    try {
      const last = Number(window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY) || "0");
      if (!last) return 0;
      const elapsed = Date.now() - last;
      if (elapsed >= CFG.submitCooldownMs) return 0;
      return Math.ceil((CFG.submitCooldownMs - elapsed) / 1000);
    } catch {
      return 0;
    }
  }

  function setSubmitBusy(busy) {
    state.submitting = busy;
    const btn = document.getElementById("btn-submit-layanan");
    const spinner = document.getElementById("submit-spinner");
    const label = document.getElementById("submit-label");
    if (btn) btn.disabled = busy;
    if (spinner) spinner.classList.toggle("hidden", !busy);
    if (label) {
      if (busy) {
        label.textContent = "Mengirim...";
      } else {
        label.textContent =
          getSelectedJenisLayanan() === "surat_pengantar"
            ? "Kirim Pengajuan Surat"
            : "Kirim Laporan Warga";
      }
    }
  }

  function showSuccessCard(data, submittedPayload) {
    const form = document.getElementById("layanan-form");
    const card = document.getElementById("layanan-success");
    const msgEl = document.getElementById("success-message");
    const refEl = document.getElementById("success-ref-id");
    const jenisBadge = document.getElementById("success-jenis-badge");
    const kepBadge = document.getElementById("success-keperluan-badge");
    const waBtn = document.getElementById("btn-wa-confirm");
    const waLabel = document.getElementById("btn-wa-confirm-label");
    const copyLabel = document.getElementById("btn-copy-ref-label");

    if (!form || !card) return;

    const refId = String(data.ref_id || "-");
    state.lastSubmittedRefId = refId;

    const isSurat = submittedPayload.jenis_layanan === "surat_pengantar";
    let penerimaId = CFG.defaultWaPenerima[submittedPayload.jenis_layanan] || "ketua";
    if (
      !isSurat &&
      /keamanan/i.test(submittedPayload.keperluan_atau_kategori || "")
    ) {
      penerimaId = "keamanan";
    }
    const activePengurus = getActivePengurusList();
    const penerima =
      activePengurus.find(
        (p) =>
          (p.id && p.id.toLowerCase() === penerimaId) ||
          new RegExp(penerimaId, "i").test(p.jabatan || "")
      ) || activePengurus[0];

    if (msgEl) {
      msgEl.textContent =
        data.message ||
        "Pengajuan berhasil diterima oleh pengurus RT. 006 RW. 001. Simpan nomor referensi di bawah ini untuk memudahkan konfirmasi.";
    }
    if (refEl) refEl.textContent = refId;
    if (jenisBadge) {
      jenisBadge.textContent = isSurat ? "Surat Pengantar" : "Laporan / Aduan";
    }
    if (kepBadge) {
      kepBadge.textContent = submittedPayload.keperluan_atau_kategori;
    }
    if (copyLabel) copyLabel.textContent = "Salin Kode Referensi";

    if (waBtn && penerima) {
      const waText = [
        `Halo ${penerima.jabatan} RT. 006 RW. 001 (${penerima.nama}),`,
        `Saya baru mengirim ${isSurat ? "pengajuan surat pengantar" : "laporan warga"} melalui Portal Warga.`,
        `Kode Ref: ${refId}`,
        `Nama: ${submittedPayload.nama_lengkap}`,
        `Keperluan/Kategori: ${submittedPayload.keperluan_atau_kategori}`
      ].join("\n");
      const waUrl = buildWaUrl(penerima.noWa, penerima.jabatan, waText);
      const safeWaUrl = sanitizeUrl(waUrl);
      if (safeWaUrl) {
        waBtn.setAttribute("href", safeWaUrl);
        waBtn.classList.remove("hidden");
      } else {
        waBtn.removeAttribute("href");
        waBtn.classList.add("hidden");
      }
      if (waLabel) {
        waLabel.textContent = `Konfirmasi ke WA ${penerima.jabatan}`;
      }
    }

    form.classList.add("hidden");
    card.classList.remove("hidden");
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleLayananSubmit(event) {
    event.preventDefault();
    if (state.submitting) return;
    clearFormErrors();

    const jenis = getSelectedJenisLayanan();
    const nama = (document.getElementById("input-nama")?.value || "").trim();
    const waRaw = (document.getElementById("input-wa")?.value || "").trim();
    const waClean = normalizeWaInput(waRaw);
    const alamat = (document.getElementById("input-alamat")?.value || "").trim();
    const keperluan = (document.getElementById("input-keperluan")?.value || "").trim();
    const keterangan = (document.getElementById("input-keterangan")?.value || "").trim();
    const honeypot = document.getElementById("website_hp")?.value || "";

    let hasError = false;

    if (nama.length < 2) {
      setFieldError("nama", "Nama lengkap wajib diisi (minimal 2 karakter).");
      hasError = true;
    } else if (nama.length > 100) {
      setFieldError("nama", "Nama lengkap maksimal 100 karakter.");
      hasError = true;
    }

    if (!waClean || waClean.length < 8 || waClean.length > 16 || !(waClean.startsWith("08") || waClean.startsWith("62"))) {
      setFieldError("wa", "Masukkan nomor WhatsApp valid (awalan 08 atau 62, 8–16 digit).");
      hasError = true;
    }

    if (!alamat) {
      setFieldError("alamat", "Alamat / blok / nomor rumah wajib diisi.");
      hasError = true;
    } else if (alamat.length > 100) {
      setFieldError("alamat", "Alamat / blok maksimal 100 karakter.");
      hasError = true;
    }

    if (!keperluan) {
      setFieldError(
        "keperluan",
        jenis === "surat_pengantar"
          ? "Pilih jenis surat pengantar."
          : "Pilih kategori laporan."
      );
      hasError = true;
    }

    if (keterangan.length < 5) {
      setFieldError("keterangan", "Mohon isi keterangan singkat (minimal 5 karakter).");
      hasError = true;
    } else if (keterangan.length > 1000) {
      setFieldError("keterangan", "Keterangan maksimal 1000 karakter.");
      hasError = true;
    }

    if (hasError) {
      showFormBannerError("Mohon periksa kembali kolom yang bertanda merah.");
      return;
    }

    const cooldown = getCooldownRemainingSec();
    if (cooldown > 0) {
      showFormBannerError(
        `Pengajuan sebelumnya baru saja terkirim. Mohon tunggu ${cooldown} detik sebelum mengirim lagi.`
      );
      return;
    }

    const payload = {
      jenis_layanan: jenis,
      nama_lengkap: nama,
      no_wa: waClean,
      alamat_blok: alamat,
      keperluan_atau_kategori: keperluan,
      keterangan,
      website_hp: honeypot
    };

    setSubmitBusy(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CFG.requestTimeoutMs);

    try {
      // Gunakan text/plain;charset=utf-8 agar tidak memicu CORS preflight (OPTIONS) di Apps Script
      const res = await fetch(CFG.endpointUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        redirect: "follow",
        signal: controller.signal
      });

      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }

      const result = await res.json();
      if (!result || result.ok !== true) {
        showFormBannerError(
          result?.message || "Pengajuan belum dapat diproses. Silakan periksa data lalu coba lagi."
        );
        return;
      }

      try {
        window.sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now()));
      } catch {
        // Ignore storage errors (private mode, etc.)
      }

      // Reset form hanya saat sukses
      document.getElementById("layanan-form")?.reset();
      syncFormByJenis();
      updateKeteranganCounter();
      showSuccessCard(result, payload);
    } catch (err) {
      if (err && err.name === "AbortError") {
        showFormBannerError(
          "Waktu pengiriman habis. Data Anda masih tersimpan di form — silakan tekan kirim kembali."
        );
      } else {
        showFormBannerError(
          "Gagal mengirim ke server. Data Anda masih tersimpan di form — pastikan koneksi internet aktif lalu coba lagi."
        );
      }
    } finally {
      window.clearTimeout(timer);
      setSubmitBusy(false);
    }
  }

  function updateKeteranganCounter() {
    const textarea = document.getElementById("input-keterangan");
    const counter = document.getElementById("keterangan-count");
    if (textarea && counter) {
      counter.textContent = `${textarea.value.length}/1000`;
    }
  }

  async function copyRefId() {
    const ref = state.lastSubmittedRefId;
    const label = document.getElementById("btn-copy-ref-label");
    if (!ref || ref === "-") return;
    try {
      await navigator.clipboard.writeText(ref);
      if (label) {
        label.textContent = "Kode Tersalin!";
        window.setTimeout(() => {
          label.textContent = "Salin Kode Referensi";
        }, 2000);
      }
    } catch {
      // Fallback select
      const refEl = document.getElementById("success-ref-id");
      if (refEl) {
        const range = document.createRange();
        range.selectNodeContents(refEl);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
      if (label) label.textContent = "Silakan tekan Salin";
    }
  }

  // ==================== INIT & EVENT LISTENERS ====================

  function init() {
    document.title = CFG.identitas.judulSitus;
    renderProfilAndPengurus();
    renderRondaHariPills();
    syncFormByJenis();
    updateKeteranganCounter();

    // Navigation links
    document.querySelectorAll("[data-nav-link]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        switchView(link.dataset.navLink, true);
      });
    });

    window.addEventListener("hashchange", () => {
      switchView(getViewFromHash(), false);
    });

    // Reload triggers
    document.getElementById("btn-refresh-global")?.addEventListener("click", loadPublicData);
    document.querySelectorAll('[data-action="reload-data"]').forEach((btn) => {
      btn.addEventListener("click", loadPublicData);
    });

    // Jadwal tabs & filters
    document.querySelectorAll(".jadwal-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.jadwalTab = btn.dataset.jadwalTab;
        renderJadwal();
      });
    });

    document.getElementById("jadwal-search")?.addEventListener("input", (e) => {
      state.jadwalSearch = e.target.value || "";
      renderJadwal();
    });

    document.getElementById("ronda-blok-select")?.addEventListener("change", (e) => {
      state.rondaBlokFilter = e.target.value || "all";
      renderJadwal();
    });

    // Layanan form events
    document.querySelectorAll('input[name="jenis_layanan"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        clearFormErrors();
        syncFormByJenis();
      });
    });

    document.getElementById("input-keterangan")?.addEventListener("input", updateKeteranganCounter);
    document.getElementById("layanan-form")?.addEventListener("submit", handleLayananSubmit);
    document.getElementById("btn-copy-ref")?.addEventListener("click", copyRefId);
    document.getElementById("btn-new-submission")?.addEventListener("click", () => {
      document.getElementById("layanan-success")?.classList.add("hidden");
      document.getElementById("layanan-form")?.classList.remove("hidden");
      clearFormErrors();
    });

    // Modal close handlers
    document.getElementById("modal-close-btn")?.addEventListener("click", closePengumumanModal);
    document.getElementById("modal-ok-btn")?.addEventListener("click", closePengumumanModal);
    document.getElementById("pengumuman-modal")?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closePengumumanModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePengumumanModal();
    });

    // Set initial route & fetch data
    switchView(getViewFromHash(), false);
    loadPublicData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
