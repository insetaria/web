// Allowed Sheets: sha256(Sheet ID) → environment label. Pre holds only what is ready to go to
// prod; dev holds future changes to preview without touching pre. Both export the same ZIP (💾).
const SHEET_ENVS = {
    "a6dc4df7ba0a4753960e05e01b8b7ab4e08d180cb2e35d273d670d652bd7f67a": "Prototipo de preproducción",
    "1029226337d17ec1f4368aee5d27d6b1d48447bcd30915e2dcdf3fbfffbc5f25": "Prototipo de desarrollo",
};

async function sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function buildDataStructure() {
    let ds = null;
    const env = SHEET_ENVS[await sha256(window.APP_GID)];
    if(env){
        window.APP_ENV = env;
        const configRows = await fetchGoogleSheetsCSVAsJson(window.APP_GID);
        ds = {
            gid: window.APP_GID
        };
        configRows.forEach(row => {
            const name = row.Nombre?.trim();
            const gid = row.GID?.trim();

            if (name && gid) {
                ds[name] = { gid };
            }
        });
    }
    return ds;
}

async function fetchFileContent(url) {
    const response = await fetch(url);
    const data = await response.text();
    return data;
}

function parseCSV(csv) {
    const rows = [];
    let row = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < csv.length; i++) {
        const char = csv[i];
        const nextChar = csv[i + 1];
        if (char === '"' && inQuotes && nextChar === '"') {
            current += '"';
            i++;
        } else if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            row.push(current);
            current = '';
        } else if ((char === '\n' || char === '\r') && !inQuotes) {
            if (char === '\r' && csv[i + 1] === '\n') i++;
            row.push(current);
            rows.push(row);
            row = [];
            current = '';
        } else {
            current += char;
        }
    }
    if (current !== '' || row.length > 0) {
        row.push(current);
        rows.push(row);
    }
    return rows.map(r => r.map(c => c.trim()));
}

async function fetchGoogleSheetsCSV(sheetId, sheetGID) {
    const targetUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${sheetGID}`;
    const csv = await fetchFileContent(targetUrl);
    return parseCSV(csv);
}

async function fetchGoogleSheetsCSVAsJson(sheetId, sheetGID = 0) {
    const array2D = await fetchGoogleSheetsCSV(sheetId, sheetGID);
    if (!array2D || array2D.length < 2) {
        return [];
    }
    const [headers, ...rows] = array2D;
    return rows.map(row => {
        let obj = {};
        headers.forEach((header, index) => {
            obj[header] = row[index] ?? "";
        });
        return obj;
    });
}

async function loadDataSheet() {
    const ds = await buildDataStructure();
    if(ds){
        try {
            const [a, b, c, d, e, f, g, h, i, j, k, l, m] = await Promise.all([
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.menu.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.sections.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.services.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.predators.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.methodology.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.projects.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.idi.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.footer.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.crops.gid),
                fetchGoogleSheetsCSVAsJson(ds.gid, ds.roadmap.gid),
                // Optional tab: without a "config" row in the index tab every setting keeps its default
                ds.config ? fetchGoogleSheetsCSVAsJson(ds.gid, ds.config.gid) : Promise.resolve([]),
                // Optional tab: without a "topics" row the prototype shows sample topics (TOPICS_DEMO)
                ds.topics ? fetchGoogleSheetsCSVAsJson(ds.gid, ds.topics.gid) : Promise.resolve([]),
                // Optional tab: without a "team" row the prototype shows sample people (TEAM_DEMO)
                ds.team ? fetchGoogleSheetsCSVAsJson(ds.gid, ds.team.gid) : Promise.resolve([]),
            ]);
            parseData(a, b, c, d, e, f, g, h, i, j, k, l, m);
            createToolsButton();
        } catch (e) {
            console.error("Error cargando base de datos:", e);
        }
    }
    document.dispatchEvent(new Event("appDataReady"));
}

// "config" tab: one setting per row, columns Variable | Tipo | Valor. Every row ends up in
// appData.config converted by its Tipo (booleano, numero, numero decimal, texto; case and accents
// ignored). Settings the code relies on are declared in CONFIG_DEFAULTS: a missing, empty or
// invalid value, or one of another type, falls back to the default (with a console warning).
const CONFIG_DEFAULTS = {
    carrousel_arrows: false,
    // Visual style of the top menu (clasico, cristal, isla cristal, encoge); empty → clasico
    menu_variant: "",
    // Visual style of the #footer (clasico, acento, rotulo, acento rotulo, doble acento, puntos, copyright abajo, acento inferior); empty → clasico
    footer_variant: "",
    // Visual style of the #contact block (clasico, cristal, flotante, flotante cristal, correo, correo sello, correo matasellos, correo solapa); empty → clasico
    contact_variant: "",
    // Visual style of the #projects cards (clasico, cristal, hitos, panel, cita, prensa); empty → clasico
    projects_variant: "",
    // Visual style of the #idi project cards (clasico, flotante, lateral, cuaderno, laboratorio, anillo); empty → clasico
    idi_variant: "",
    // Visual style of the #portfolio cards (clasico, redondeado, etiqueta, flotante, revista, visor, lupa); empty → clasico
    portfolio_variant: "",
    // Visual style of the #services cards (clasico, cristal, ahumado, vivo, icono flotante, flotante ahumado, flotante menta, flotante vivo, flotante vivo fondo); empty → clasico
    services_variant: "",
    // Visual style of the #about methodology steps (clasico, suave, hoja, linea, progreso, agua, burbuja); empty → clasico
    about_variant: "",
    // Visual style of the crops carousel (clasico, limpio, degradado, reflejo, degradado reflejo, luminoso); empty → clasico
    crops_variant: "",
    // Arrow look of the crops carousel (cuadrada, redonda, contorno, solida, chevron); empty → cuadrada
    crops_flechas_variant: "",
    // Pest list look of the crops (clasico, checks, puntos, flecha, guion, numerada, chips); empty → clasico
    crops_lista_variant: "",
    // Layout of the roadmap page (alterna, lateral, horizontal, pasos, diapositivas); empty → alterna
    roadmap_variant: "",
    // Layout of the roadmap card on the home page (boton, avance, dividido); empty → boton
    roadmap_portada_variant: "",
    // Layout of the team page (tarjetas, retratos, lista, compacto, pestañas); empty → tarjetas
    team_variant: "",
    // Seconds between hero background images (Fondo with several lines)
    hero_interval: 5,
};

const CONFIG_TYPES = {
    "booleano": raw => {
        const v = raw.toLowerCase();
        if (["si", "sí", "true"].includes(v)) return true;
        if (["no", "false"].includes(v)) return false;
        throw new Error("se esperaba SI o NO");
    },
    "numero": raw => {
        if (!/^[-+]?\d+$/.test(raw)) throw new Error("se esperaba un número entero");
        return Number(raw);
    },
    "numero decimal": raw => {
        const v = raw.replace(",", ".");
        if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(v)) throw new Error("se esperaba un número (decimales con coma o punto)");
        return Number(v);
    },
    "texto": raw => raw,
};

function normalizeConfigType(type) {
    return String(type ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
}

function parseConfig(rows) {
    const config = {};
    rows.forEach(row => {
        const name = String(row["Variable"] ?? "").trim();
        const raw = String(row["Valor"] ?? "").trim();
        if (!name || raw === "") return;
        const type = normalizeConfigType(row["Tipo"]);
        const convert = CONFIG_TYPES[type];
        if (!convert) {
            console.warn(`Config "${name}": tipo "${row["Tipo"] ?? ""}" no reconocido; se ignora.`);
            return;
        }
        try {
            config[name] = convert(raw);
        } catch (e) {
            console.warn(`Config "${name}" = "${raw}": ${e.message}; se ignora.`);
        }
    });
    for (const [name, fallback] of Object.entries(CONFIG_DEFAULTS)) {
        if (!(name in config)) {
            config[name] = fallback;
        } else if (typeof config[name] !== typeof fallback) {
            console.warn(`Config "${name}": se esperaba ${typeof fallback} y llegó ${typeof config[name]}; se usa ${fallback}.`);
            config[name] = fallback;
        }
    }
    return config;
}

function parseData(menu, sections, services, predators, methodology, projects, idi, footer, crops, roadmap, config = [], topics = [], team = []) {
    // Every section key in the Sheet, enabled or not (kept out of appData so 💾 never exports it):
    // lets a disabled row hide its section instead of falling back to sample content.
    window.SHEET_SECTION_KEYS = sections.map(x => String(x["Clave"] ?? "").trim());
    window.appData = {
        config: parseConfig(config),
        topics: topics
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                title: x["Título"],
                icon: x["Icono"] ?? "",
                summary: x["Resumen"] ?? "",
                text: x["Texto"] ?? "",
                image: x["Imagen"] ?? "",
            })),
        menu: menu
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                text: x["Texto"],
                link: x["Enlace"],
            })),
        sections: sections
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                internal: x["Descripción interna"],
                title: x["Título"],
                subtitle: x["Subtítulo"],
                text: x["Texto"],
                background: x["Fondo"],
                font: x["Fuente"],
                link: x["Enlace"],
                id: x["Clave"],
                page: String(x["Pagina"] ?? "").trim().toLowerCase() === "si"
            })),
        crops: crops
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => {
                const hasModal = String(x["Modal"] ?? "").trim().toLowerCase() === "si";
                return {
                    enabled: x["Habilitado"],
                    title: x["Título"],
                    text: x["Texto"],
                    image: x["Imagen"],
                    modal: hasModal,
                    modalImage: hasModal ? (x["ImagenModal"] ?? "") : "",
                    sheet: hasModal ? (x["Ficha"] ?? "") : "",
                    // Carousel position per number of crops on screen (validated in script.js)
                    order1: String(x["Orden 1"] ?? "").trim(),
                    order2: String(x["Orden 2"] ?? "").trim(),
                    order3: String(x["Orden 3"] ?? "").trim(),
                    order4: String(x["Orden 4"] ?? "").trim(),
                    order5: String(x["Orden 5"] ?? "").trim(),
                };
            }),
        methodology: methodology
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                icon: x["Icono"],
                text: x["Texto"]
            })),
        services: services
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => {
                const hasModal = String(x["Modal"] ?? "").trim().toLowerCase() === "si";
                return {
                    enabled: x["Habilitado"],
                    title: x["Título"],
                    text: x["Texto"],
                    image: x["Imagen"],
                    icon: x["Icono"],
                    modal: hasModal,
                    modalImage: hasModal ? (x["ImagenModal"] ?? "") : "",
                    sheet: hasModal ? (x["Ficha"] ?? "") : "",
                }
            }),
        predators: predators
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => {
                const hasModal = String(x["Modal"] ?? "").trim().toLowerCase() === "si";
                const hasPage = String(x["Página"] ?? "").trim().toLowerCase() === "si";
                return {
                    enabled: x["Habilitado"],
                    name: x["Nombre"],
                    state: x["Estadio"],
                    description: x["Descripción"],
                    image: x["Imagen"],
                    modal: hasModal,
                    modalImage: hasModal ? (x["ImagenModal"] ?? "") : "",
                    price: hasModal ? (x["Precio"] ?? "") : "", 
                    sheet: hasModal ? (x["Ficha"] ?? "") : "",
                    page: hasPage,
                    content: hasPage ? (x["Contenido"] ?? "") : "" 
                };
            }),
        projects : projects
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                title: x["Título"],
                description: x["Descripción"],
                link: x["Enlace"]
            })),
        idi : idi
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => {
                const hasModal = String(x["Modal"] ?? "").trim().toLowerCase() === "si";
                return {
                    enabled: x["Habilitado"],
                    title: x["Título"],
                    description: x["Descripción"],
                    image: x["Imagen"],
                    link: x["Enlace"],
                    modal: hasModal ? (x["Ficha"] ?? "") : "",
                    modalImage: hasModal ? (x["ImagenModal"] ?? "") : "",
                    sheet: x["Ficha"]
                };
            }),
        roadmap: roadmap
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                date: x["Fecha"],
                title: x["Título"],
                text: x["Texto"] || x["Descripción"] || x["Descripcion"] || "",
                image: x["Imagen"]
            })),
        team: team
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                name: x["Nombre"] ?? "",
                group: x["Grupo"] ?? "",
                role: x["Cargo"] ?? "",
                text: x["Texto"] ?? "",
                image: x["Imagen"] ?? "",
                link: x["Enlace"] ?? "",
            })),
        footer: footer
            .filter(x => isEnabled(x["Habilitado"]))
            .map(x => ({
                enabled: x["Habilitado"],
                title: x["Título"],
                image: x["Imagen"],
                description: x["Descripción"],
                link: x["Enlace"]
            }))
    };

    // Asignar un `id` único por colección. Este id se usa como slug en las
    // URLs de detalle (/<collection>/<id>.html) y como clave para emparejar
    // URL -> item en findDetailItem. Se construye aquí, en la capa de
    // parseo, para que al exportar el ZIP el `database.js` resultante ya
    // contenga el campo `id` y producción no tenga que recalcular nada.
    assignCollectionIds("crops", window.appData.crops);
    assignCollectionIds("predators", window.appData.predators);
    assignCollectionIds("services", window.appData.services);
    assignCollectionIds("projects", window.appData.projects);
    assignCollectionIds("idi", window.appData.idi);
}

/**
 * Regla de composición del id por colección.
 * Si quieres cambiar cómo se genera el id de una colección, es aquí.
 */
function computeId(collection, item) {
    let raw = "";
    switch (collection) {
        case "crops":
            raw = item.title || "";
            break;
        case "predators":
            // name + state -> "anthocoris-nemoralis-adulto"
            raw = `${item.name || ""} ${item.state || ""}`;
            break;
        case "services":
        case "projects":
        case "idi":
            raw = item.title || item.name || "";
            break;
        default:
            raw = item.name || item.title || "";
    }
    return normalizeStatic(raw);
}

/**
 * Asigna item.id a cada elemento del array, garantizando unicidad.
 * Si detecta colisión, añade sufijo numérico y avisa por consola para
 * que el editor de la hoja se entere de que tiene filas que chocan.
 */
function assignCollectionIds(collection, items) {
    if (!Array.isArray(items)) return;
    const seen = new Map(); // id base -> cuántas veces lo hemos visto
    items.forEach(item => {
        const base = computeId(collection, item);
        if (!base) {
            console.warn(`[ids] item sin id en "${collection}":`, item);
            item.id = "";
            return;
        }
        const count = seen.get(base) || 0;
        if (count === 0) {
            item.id = base;
        } else {
            item.id = `${base}-${count + 1}`;
            console.warn(
                `[ids] colisión en "${collection}": el id "${base}" ya existe. ` +
                `Asignado "${item.id}". Revisa la hoja para asegurar unicidad.`
            );
        }
        seen.set(base, count + 1);
    });
}

// Prototype tools: floating 🛠️ button (bottom-left, shown on hover) with a menu of actions.
const SWITCHERS_HIDDEN_KEY = "insectaria_hide_variant_switchers";

// Hidden by default: only an explicit "Mostrar" from the 🛠️ menu (stored "0") shows them.
function areSwitchersHidden() {
    try { return localStorage.getItem(SWITCHERS_HIDDEN_KEY) !== "0"; } catch (_e) { return true; }
}

function setSwitchersHidden(hidden) {
    document.documentElement.classList.toggle("hide-variant-switchers", hidden);
    try { localStorage.setItem(SWITCHERS_HIDDEN_KEY, hidden ? "1" : "0"); } catch (_e) { /* private mode */ }
}

function createToolsButton() {
    const container = document.createElement("div");
    container.className = "proto-tools";
    container.innerHTML = `
        <div class="proto-tools-menu" hidden>
            <button type="button" data-action="save">💾 Guardar (exportar ZIP)</button>
            <button type="button" data-action="switchers"></button>
        </div>
        <button type="button" class="proto-tools-toggle" title="Herramientas del prototipo (${window.APP_ENV || ""})">🛠️</button>`;
    const menu = container.querySelector(".proto-tools-menu");
    const switchersItem = container.querySelector('[data-action="switchers"]');
    const refreshLabels = () => {
        switchersItem.textContent = areSwitchersHidden() ? "👁 Mostrar selectores de diseño" : "🙈 Ocultar selectores de diseño";
    };
    const setOpen = open => {
        menu.hidden = !open;
        container.classList.toggle("is-open", open);
    };
    container.querySelector(".proto-tools-toggle").addEventListener("click", () => {
        refreshLabels();
        setOpen(menu.hidden);
    });
    container.querySelector('[data-action="save"]').addEventListener("click", () => {
        setOpen(false);
        handleCompleteExport();
    });
    switchersItem.addEventListener("click", () => {
        setSwitchersHidden(!areSwitchersHidden());
        setOpen(false);
    });
    document.addEventListener("click", e => {
        if (!container.contains(e.target)) setOpen(false);
    });
    document.body.appendChild(container);
}

async function ensureJSZip() {
    if (window.JSZip) return;

    await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");
}

function getFormattedTimestamp() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}.${month}.${day}_${hours}.${minutes}.${seconds}`;
}

async function handleCompleteExport() {
    try {
        await ensureJSZip();
        const zip = new JSZip();
        const databaseContent = `window.appData = ${JSON.stringify(window.appData, null, 2)};\ndocument.dispatchEvent(new Event("appDataReady"));`;
        
        zip.file("database.js", databaseContent);
        console.log("[ZIP] añadido: database.js");

        const collections = [
            { key: "predators", basePath: "predators" },
            { key: "services", basePath: "services" },
            { key: "projects", basePath: "projects" },
            { key: "crops", basePath: "crops" }
        ];

        for (const col of collections) {
            const items = window.appData[col.key];
            if (!items) continue;

            for (const item of items) {
                // Si el item declara "page", se respeta; si no, basta con tener content.
                const hasPage = item.hasOwnProperty("page") ? item.page === true : true;
                const hasContent = item.content && item.content.trim().length > 0;

                if (!hasPage || !hasContent) continue;

                // El id se calcula al parsear los datos (en parseData) y
                // es la única fuente de verdad para el slug del fichero.
                // Fallback por seguridad si un item antiguo no lo tuviese.
                const slug = item.id || normalizeStatic(item.name || item.title || "");
                if (!slug) continue;

                const html = generateStaticHTML(col.key, item);

                zip.file(
                    `${col.basePath}/${slug}.html`,
                    html
                );

                console.log(`[ZIP] añadido: ${col.basePath}/${slug}.html`);
            }
        }

        // Generar páginas de secciones con page: true (ej. roadmap)
        const sections = window.appData.sections || [];
        for (const section of sections) {
            if (!section.page) continue;
            const slug = (section.id || "").replace(/^#/, "").trim();
            if (!slug) continue;
            const html = generateSectionStaticHTML(section);
            zip.file(`sections/${slug}.html`, html);
            console.log(`[ZIP] añadido: sections/${slug}.html`);
        }

        console.log("[ZIP] generando archivo...");

        const timestamp = getFormattedTimestamp();
        const filename = `insectaria-${timestamp}.zip`;

        const blob = await zip.generateAsync({
            type: "blob",
            compression: "DEFLATE",
            compressionOptions: {
                level: 6
            }
        });

        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();

        setTimeout(() => URL.revokeObjectURL(url), 2000);

        console.log(`[ZIP] descargado: ${filename}`);

    } catch (err) {
        console.error("[EXPORT ZIP] error:", err);
    }
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
    });
}

async function downloadFile(filename, content, mime = "text/html") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;

    document.body.appendChild(a);
    a.click();
    a.remove();

    // 👇 CLAVE: retrasar revoke
    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

function normalizeStatic(text) {
    return (text || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");
}

/**
 * Genera una plantilla HTML "vacía" para una página secundaria.
 * Es esencialmente un clon del index.html de la raíz: el renderizado
 * lo hará el propio script.js al detectar la URL (pathname) y cargar
 * database.js o prototype.js según corresponda.
 *
 * Usa rutas con "../" porque la página vive en /<collection>/slug.html
 * (un nivel por debajo de la raíz).
 */
function generateStaticHTML(type, item) {
    const title = item.name || item.title || "";
    const description = (item.description || "").replace(/"/g, "&quot;");
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link href="../assets/img/logos/icon.png" rel="icon">
    <meta name="theme-color" content="#4CAF50">

    <title>${title} · Insectaria</title>
    <meta name="author" content="insectaria.com">
    <meta name="description" content="${description}">
    <meta name="robots" content="index, follow">

    <meta property="og:type" content="article">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="../assets/img/logos/icon.png">

    <script src="../script.js"></script>
    <link rel="stylesheet" href="../assets/vendor/icofont/icofont.min.css">
    <link rel="stylesheet" href="../styles.css">
</head>
<body>
</body>
</html>`;
}

/**
 * Genera el HTML para una página de sección autogenerada.
 * Similar a generateStaticHTML pero usando los metadatos de la sección
 * para el title/description, y con doble '../' porque vive en /sections/.
 */
function generateSectionStaticHTML(section) {
    const title = section.title || "";
    const description = (section.text || "").replace(/"/g, "&quot;");
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link href="../assets/img/logos/icon.png" rel="icon">
    <meta name="theme-color" content="#4CAF50">

    <title>${title} · Insectaria</title>
    <meta name="author" content="insectaria.com">
    <meta name="description" content="${description}">
    <meta name="robots" content="index, follow">

    <meta property="og:type" content="article">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="../assets/img/logos/icon.png">

    <script src="../script.js"></script>
    <link rel="stylesheet" href="../assets/vendor/icofont/icofont.min.css">
    <link rel="stylesheet" href="../styles.css">
</head>
<body>
</body>
</html>`;
}

loadDataSheet();

const prototypeModal = () => modal(
    window.APP_ENV || "Prototipo",
    "<p><strong>Entorno de prototipado</strong></p>\
     <p> \
         Esta aplicación se encuentra en fase de validación funcional. \
         Los datos mostrados pueden no ser definitivos y podrían contener inexactitudes. \
         <strong>No debe utilizarse como referencia oficial<strong>. \
     </p>"
);

const render = renderSections;
renderSections = function(){
    render();
    prototypeModal();
}

const renderDetail = renderDetailPage;
renderDetailPage = function(collection, slug){
    renderDetail(collection, slug);
    prototypeModal();
    // En modo prototipo, el "← Volver" no debe recargar una página que no
    // existe todavía: lo redirigimos a history.back() para que use el SPA.
    const backLink = document.querySelector(".detail-page .back-link");
    if (backLink) {
        backLink.addEventListener("click", (e) => {
            e.preventDefault();
            if (window.history.length > 1) {
                window.history.back();
            } else {
                // Fallback: si entró directo a /predators/xxx.html?gid=...
                // y no hay historial, simulamos un "ir al index".
                const target = `${getBasePath()}${getGidSuffix()}`;
                window.history.pushState({ type: "index" }, "", target);
                navigateSPA({ type: "index" });
            }
        });
    }
}

const renderSection = renderSectionDetailPage;
renderSectionDetailPage = function(slug){
    renderSection(slug);
    prototypeModal();
    const backLink = document.querySelector("#section-detail .back-link");
    if (backLink) {
        backLink.addEventListener("click", (e) => {
            e.preventDefault();
            if (window.history.length > 1) {
                window.history.back();
            } else {
                const target = `${getBasePath()}${getGidSuffix()}`;
                window.history.pushState({ type: "index" }, "", target);
                navigateSPA({ type: "index" });
            }
        });
    }
}

// ============================================================
//  Navegación SPA (solo en modo prototipo)
//  Las páginas de detalle (/predators/xxx.html, /services/...,
//  /projects/..., /idi/...) no existen físicamente hasta que se
//  exporta el ZIP con el botón 💾. Para poder navegar a ellas en
//  prototipo interceptamos window.open y pintamos el detalle en
//  la misma URL sin recargar.
// ============================================================

const KNOWN_DETAIL_COLLECTIONS = [
    "predators",
    "services",
    "projects",
    "idi",
    "crops",
    "sections"
];

/**
 * Si la URL apunta a /<collection>/<slug>.html (opcional ?gid=...),
 * devuelve { collection, slug }. Si no, null.
 * Acepta rutas relativas ("./predators/foo.html") o absolutas.
 */
function parseDetailUrl(url) {
    if (!url) return null;
    try {
        const u = new URL(url, window.location.href);
        const match = u.pathname.match(/\/([^/]+)\/([^/]+)\.html?$/i);
        if (!match) return null;
        const collection = match[1].toLowerCase();
        const slug = match[2].toLowerCase();
        if (!KNOWN_DETAIL_COLLECTIONS.includes(collection)) return null;
        return { collection, slug, href: u.pathname + u.search };
    } catch (_e) {
        return null;
    }
}

/**
 * Limpia el body antes de repintar (secciones, footer, modal...).
 * Respeta cualquier cosa que no sea contenido generado por los renders.
 */
function clearRenderedBody() {
    document.body
        .querySelectorAll("section, footer, #modal, #menu, .variant-switcher")
        .forEach(el => el.remove());
    // Resetea el CSS inyectado para el detalle, porque al volver a la
    // home no estorba pero tampoco lo queremos duplicado al ir a otro.
}

/**
 * Renderiza la vista correspondiente a un "page" detectado.
 */
function navigateSPA(page) {
    clearRenderedBody();
    window.scrollTo(0, 0);
    if (page.type === "detail") {
        if (page.collection === "sections") {
            renderSectionDetailPage(page.slug);
        } else {
            renderDetailPage(page.collection, page.slug);
        }
    } else {
        renderSections();
        requestAnimationFrame(() => {
            if (window.location.hash) {
                smoothScroll(window.location.hash, 1000);
            }
        });
    }
}

// 1) Interceptar window.open para URLs de detalle
const originalWindowOpen = window.open.bind(window);
window.open = function (url, target, features) {
    const detail = parseDetailUrl(url);
    if (detail) {
        // Pushea la URL "como si" hubiéramos navegado y pinta el detalle.
        window.history.pushState(
            { type: "detail", collection: detail.collection, slug: detail.slug },
            "",
            detail.href
        );
        navigateSPA({ type: "detail", collection: detail.collection, slug: detail.slug });
        return null;
    }
    return originalWindowOpen(url, target, features);
};

// 2) Botón atrás/adelante del navegador
window.addEventListener("popstate", () => {
    navigateSPA(detectPage());
});

// 3) Interceptar clicks en <a> que apunten a páginas de detalle
//    (ej: "Ver historia completa" en roadmap, etc.)
document.addEventListener("click", (e) => {
    // Already handled (e.g. onclick="window.open(...);return false", which window.open above
    // has just navigated): resolving its href="#" against the new URL would push the page twice.
    if (e.defaultPrevented) return;
    const link = e.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href");
    if (href.startsWith("#")) return;
    const detail = parseDetailUrl(href);
    if (detail) {
        e.preventDefault();
        window.history.pushState(
            { type: "detail", collection: detail.collection, slug: detail.slug },
            "",
            detail.href
        );
        navigateSPA({ type: "detail", collection: detail.collection, slug: detail.slug });
    }
});
// ============================================================
//  Sección de temas (#topics) — solo prototipo
//  - TOPICS_DEMO: contenido de ejemplo mientras el Sheet no tenga la pestaña "topics" o la fila
//    "#topics" en sections. No entra en appData, así que el 💾 nunca lo exporta.
// ============================================================

window.TOPICS_DEMO = {
    section: {
        id: "#topics",
        title: "AGRONOMÍA APLICADA",
        subtitle: "MÁS QUE INSECTOS: ACOMPAÑAMOS TODO EL CULTIVO",
        text: "Contenido de ejemplo: crea la pestaña «topics» y la fila «#topics» en sections para sustituirlo.",
    },
    items: [
        {
            title: "Agronomía", icon: "icofont-leaf", summary: "Diagnóstico y manejo del cultivo",
            text: "Analizamos cada parcela como un sistema: suelo, variedad, riego, nutrición y entorno.\nDiseñamos el plan de manejo con el agricultor y lo ajustamos durante la campaña según lo que vemos en campo.",
            image: "",
        },
        {
            title: "Gestión integral", icon: "icofont-chart-flow-1", summary: "Del plan de campaña a la cosecha",
            text: "Coordinamos tratamientos, sueltas de fauna auxiliar y labores para que encajen en el calendario del cultivo.\nUn único interlocutor para la sanidad vegetal de la explotación, con seguimiento y registro de cada actuación.",
            image: "",
        },
        {
            title: "Investigación", icon: "icofont-microscope", summary: "Ensayos en campo real",
            text: "Probamos en parcelas comerciales nuevas estrategias de control antes de recomendarlas.\nColaboramos con centros de investigación para trasladar resultados al campo cuanto antes.",
            image: "",
        },
        {
            title: "Formación", icon: "icofont-education", summary: "Técnicos y agricultores",
            text: "Jornadas y cursos sobre manejo integrado, identificación de plagas y uso de fauna auxiliar.\nFormación a medida para cooperativas y equipos técnicos.",
            image: "",
        },
    ],
};

// ============================================================
//  Página de equipo (#team) — contenido de ejemplo solo en prototipo, mientras el Sheet no tenga
//  la fila "#team" en sections (con Pagina = si) ni la pestaña "team". No entra en appData, así
//  que el 💾 nunca lo exporta.
// ============================================================

window.TEAM_DEMO = {
    section: {
        id: "#team",
        page: true,
        title: "EQUIPO",
        subtitle: "LAS PERSONAS DETRÁS DE INSECTARIA",
        text: "Contenido de ejemplo: crea la pestaña «team» y la fila «#team» (Pagina = si) en sections para sustituirlo.",
    },
    items: [
        { name: "Nombre Apellido", group: "Equipo", role: "Dirección técnica", text: "Ingeniera agrónoma especializada en control biológico.", image: "", link: "" },
        { name: "Otro Nombre", group: "Equipo", role: "Técnico de campo", text: "Seguimiento de parcelas y sueltas de fauna auxiliar.", image: "", link: "" },
        { name: "Persona Ejemplo", group: "Equipo", role: "Laboratorio", text: "Cría e identificación de insectos.", image: "", link: "" },
        { name: "Becaria Ejemplo", group: "Becarios", role: "Prácticas de máster", text: "Ensayo de eficacia en frutales.", image: "", link: "" },
        { name: "Becario Ejemplo", group: "Becarios", role: "Prácticas de grado", text: "", image: "", link: "" },
        { name: "Colaborador Ejemplo", group: "Colaboradores", role: "Universidad · Grupo de entomología", text: "", image: "", link: "https://example.com" },
    ],
};

// ============================================================
//  Selector de diseño por sección (solo prototipo). Las secciones con variantes (roadmap, equipo…)
//  llaman a mountVariantSwitcher tras pintarse; la elección se recuerda en este navegador y
//  manda sobre la variable de config "<sección>_variant".
// ============================================================

// Which switchers are available, one entry per selector. false = still being finished locally:
// no bar, and a pick saved earlier in this browser is ignored (the section shows its config /
// default layout). Selectors not listed here are available.
const VARIANT_SWITCHERS_ENABLED = {
    crops: true,            // Cultivos: estilo del carrusel
    crops_flechas: true,    // Cultivos: flechas
    crops_lista: true,      // Cultivos: lista de plagas
    about: true,            // ¿Cómo lo hacemos?
    services: false,        // Servicios
    portfolio: false,       // Depredadores
    idi: false,             // I+D+I
    projects: false,        // Proyectos (premios, convenios, prensa)
    contact: false,         // Contacto
    footer: false,          // Pie de página
    menu: true,             // Menú superior
    roadmap: true,          // Página de hoja de ruta
    roadmap_portada: true,  // Tarjeta de hoja de ruta en portada
    team: true,             // Página de equipo
    team_portada: true,     // Tarjeta de equipo en portada
};
const isSwitcherEnabled = key => VARIANT_SWITCHERS_ENABLED[key] !== false;

function variantStorageKey(sectionKey) {
    return `insectaria_variant_${sectionKey}`;
}

// Selectors hidden from the 🛠️ menu stay hidden after reloads
document.documentElement.classList.toggle("hide-variant-switchers", areSwitchersHidden());

window.getPreviewVariant = function (sectionKey) {
    if (!isSwitcherEnabled(sectionKey)) return "";
    try {
        return localStorage.getItem(variantStorageKey(sectionKey)) || "";
    } catch (_e) {
        return "";
    }
};

/** Bar right before `sectionEl` with one button per layout; picking one re-renders the section. */
window.mountVariantSwitcher = function (sectionEl, { key, variants, current, note = "", rerender }) {
    document.querySelector(`.variant-switcher[data-for="${key}"]`)?.remove();
    if (!isSwitcherEnabled(key)) return;
    const bar = document.createElement("div");
    bar.className = "variant-switcher";
    bar.dataset.for = key;
    bar.innerHTML = `
        <span class="variant-switcher-label">Diseño «${key}»${note ? ` · ${note}` : ""}:</span>
        ${Object.entries(variants).map(([k, v]) =>
            `<button type="button" data-variant="${k}" class="${k === current ? "is-active" : ""}">${v.label}</button>`
        ).join("")}`;
    bar.querySelectorAll("[data-variant]").forEach(btn => {
        btn.addEventListener("click", () => {
            try { localStorage.setItem(variantStorageKey(key), btn.dataset.variant); } catch (_e) { /* private mode */ }
            rerender(btn.dataset.variant);
        });
    });
    sectionEl.before(bar);
};
