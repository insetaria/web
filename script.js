var autoScrolling = null;

function smoothScroll(target, duration = 800) {
    const targetElement = typeof target === 'string' ? document.querySelector(target) : target;
    if (!targetElement) return;

    Array.from(document.querySelectorAll('.menu-item'))
        .filter(item => item.getAttribute('href')?.startsWith('#'))
        .forEach(item => {
            const href = item.getAttribute('href');
            if (href === `#${targetElement.id}`) {
                autoScrolling = item;
                autoScrolling.parentElement.classList.add('active');
            } else {
                item.parentElement.classList.remove('active');
            }
            
        });

    const menuHeight = document.getElementById('menu')?.offsetHeight || 0;
    const targetPosition = Math.round(targetElement.offsetTop - menuHeight);
    const startPosition = Math.round(window.pageYOffset);
    const distance = targetPosition - startPosition;

    if (Math.abs(distance) < 2) {
        activateMenuLink();
        return;
    }

    const adjustedDuration = Math.min(Math.abs(distance) * 0.8, duration);
    let startTime = null;

    function animation(currentTime) {
        if (startTime === null) startTime = currentTime;
        const timeElapsed = currentTime - startTime;
        const run = easeOutQuad(timeElapsed, startPosition, distance, adjustedDuration);
        window.scrollTo(0, run);
        if (timeElapsed < adjustedDuration) {
            requestAnimationFrame(animation);
        } else {
            activateMenuLink(targetElement);
        }
    }

    function easeOutQuad(t, b, c, d) {
        t /= d;
        return -c * t * (t - 2) + b;
    }

    requestAnimationFrame(animation);

    function activateMenuLink() {
        if(autoScrolling){
            autoScrolling.parentElement.classList.add('active');
            lockActiveMenu(autoScrolling);
            autoScrolling = null;
        }
    }
}

function renderParagraphs(text) {
    if (!text) return '';
    const blockTags = /^<(hr|h[1-6]|ul|ol|li|div|table|blockquote|pre|figure)\b/i;
    return text.split('\n').map(line => {
        const t = line.trim();
        if (!t) return `<p class="spacer"></p>`;
        if (blockTags.test(t)) return t;
        return `<p>${t}</p>`;
    }).join('');
}

/** Marks the menu link of the section being read: the last section whose top has passed a reading
 *  line just under the (sticky) menu; at the very bottom of the page, the last linked section that
 *  is visible. After a menu click the clicked link stays marked until the user scrolls (menuLock). */
const MENU_READ_OFFSET = 0.25;  // reading line: menu bottom + this share of the viewport below it
function updateActiveMenu() {
    if (autoScrolling || menuLock) return;
    const menuItems = Array.from(document.querySelectorAll('.menu-item'))
        .filter(item => item.getAttribute('href')?.startsWith('#'));
    const menuHeight = document.getElementById('menu')?.offsetHeight || 0;
    const scrollY = window.scrollY || document.documentElement.scrollTop;
    const windowHeight = window.innerHeight;
    const nearBottom = scrollY + windowHeight >= document.documentElement.scrollHeight - 10;
    const line = scrollY + menuHeight + (windowHeight - menuHeight) * MENU_READ_OFFSET;

    let current = null, currentTop = -Infinity;
    menuItems.forEach(item => {
        const section = document.querySelector(item.getAttribute('href'));
        if (!section) return;
        const top = section.getBoundingClientRect().top + scrollY;
        const visible = top < scrollY + windowHeight;
        if ((top <= line || (nearBottom && visible)) && top >= currentTop) {
            current = item;
            currentTop = top;
        }
    });
    menuItems.forEach(link => link.parentElement.classList.toggle('active', link === current));
}

/** Keeps the clicked menu link marked once its smooth scroll ends, until the user scrolls. */
let menuLock = null;
function lockActiveMenu(item) {
    menuLock = item;
    const release = () => {
        menuLock = null;
        ["wheel", "touchstart", "keydown", "mousedown"].forEach(t => window.removeEventListener(t, release));
    };
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(t => window.addEventListener(t, release, { passive: true }));
}


// Menu (#menu) visual styles: same bar (logo, links, hamburger under 1200px), different look.
// Each style is a mix of features (CSS classes menu-f-<name>): cristal (frosted glass bar), borde
// (an even mint bottom border), isla (links in a grey capsule, the active one on a white pill),
// encoge (taller bar that shrinks once you scroll), ventana (white bar with a see-through hole
// where the link capsule is: the page shows through it, blurred). Prototype: always the chosen
// final style (MENU_FINAL_VARIANT), no switcher. Prod uses it too when config "menu_final" is
// SI (useFinalStyle); otherwise prod shows "clasico" (no config variant any more).
const MENU_VARIANTS = {
    clasico: { label: "Clásico", features: [] },
    cristal: { label: "Cristal", features: ["cristal"] },
    "isla-cristal": { label: "Isla cristal", features: ["isla", "encoge", "ventana"] },
    encoge: { label: "Encoge al bajar", features: ["cristal", "borde", "encoge"] },
};
const MENU_FINAL_VARIANT = "isla-cristal";

function renderMenu() {
    const variantKey = useFinalStyle("menu") ? MENU_FINAL_VARIANT : "clasico";
    const existingMenu = document.getElementById('menu');
    const container = existingMenu || document.getElementById('menu-container') || document.createElement('nav');
    container.id = 'menu';
    container.role = 'navigation';
    container.className = [`menu--${variantKey}`, ...MENU_VARIANTS[variantKey].features.map(f => `menu-f-${f}`)].join(" ");
    container.innerHTML = `
        <div class="logo">
            <a href="${getBasePath()}${getGidSuffix()}" class="nolink">
                <img src="${getBasePath()}assets/img/logos/logo.png" width="auto" height="35px" alt="Insectaria" title="Insectaria" style="cursor: pointer;display: list-item; text-align: -webkit-match-parent;">
            </a>
        </div>
        <div class="menu-group">
            <div id="hamburger"><span></span><span></span><span></span></div>
            <ul class="menu-list">
                ${database.menu
                    .map(item => {
                        var attributes = ''
                        if(item.link){
                            const isExternal = item.link.startsWith('http');
                            const isAnchor = item.link.startsWith('#');
                            const isDetail = detectPage().type === "detail";
                            let finalHref = item.link;
                            if (isAnchor && isDetail) {
                                finalHref = `${getBasePath()}${getGidSuffix()}${item.link}`;
                            }
                            attributes = isExternal
                                ? `href="${item.link}" target="_blank" rel="noopener noreferrer"`
                                : `href="${finalHref}"`;
                        }

                        const content = item.text.startsWith("icofont") 
                            ? `<i class="${item.text}"></i>` 
                            : item.text;

                        // "-" is a separator row in the Sheet: styles can draw it as a divider
                        const sep = item.text.trim() === "-" ? ' class="menu-sep"' : "";
                        return `<li${sep}><a ${attributes} class="menu-item nolink">${content}</a></li>`;
                    })
                    .join('')}
            </ul>
        </div>
    `;
    
    if (!container.isConnected) {
        document.body.appendChild(container);
    }

    const menuElement = document.getElementById('menu');
    
    const hamburger = document.getElementById('hamburger');
    if (hamburger) {
        hamburger.onclick = () => menuElement.classList.toggle('show');
    }

    const menuItems = container.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            // The pointer stays over the clicked link while the page scrolls away (and touch screens
            // keep :hover after a tap): drop its hover look until the pointer leaves it, so only the
            // section in view stays marked.
            this.classList.add('just-clicked');
            this.addEventListener('pointerleave', () => this.classList.remove('just-clicked'), { once: true });
            this.blur();

            if (href && href.startsWith('#')) {
                e.preventDefault();
                const targetElement = document.querySelector(href);
                if (targetElement) {
                    smoothScroll(targetElement, 1000);
                }
            } 
            
            if (menuElement) menuElement.classList.remove('show');
        });
    });
    window.addEventListener('scroll', updateActiveMenu);
    window.addEventListener('scroll', markMenuScrolled, { passive: true });
    markMenuScrolled();
    updateActiveMenu();
    mountMenuWindow(container, MENU_VARIANTS[variantKey].features.includes("ventana"));
}

/** "Encoge al bajar": #menu gets .is-scrolled once the page leaves the very top. Shrinking the
 *  (sticky, in-flow) bar moves the page by its height difference, which can push the scroll back
 *  across a single threshold and make it flicker; so it shrinks past 80px and grows back only
 *  near the very top (hysteresis wider than that difference). */
const MENU_SHRINK_AT = 80;
const MENU_GROW_AT = 4;
function markMenuScrolled() {
    const menu = document.getElementById("menu");
    if (!menu) return;
    const y = window.scrollY;
    if (y > MENU_SHRINK_AT) menu.classList.add("is-scrolled");
    else if (y < MENU_GROW_AT) menu.classList.remove("is-scrolled");
}

/** "Isla cristal": the white bar (#menu::before) is clipped with an even-odd path that leaves a
 *  hole the shape of the link capsule, so the page shows through the capsule's frosted glass.
 *  The path is kept in sync with the capsule (size / position change while the bar shrinks). */
let menuWindowObserver = null;
function mountMenuWindow(menu, enabled) {
    menuWindowObserver?.disconnect();
    menu.style.removeProperty("--menu-hole");
    const list = menu.querySelector(".menu-list");
    if (!enabled || !list) return;
    const update = () => {
        if (getComputedStyle(list).flexDirection === "column") {  // hamburger: plain bar
            menu.style.removeProperty("--menu-hole");
            return;
        }
        const m = menu.getBoundingClientRect(), l = list.getBoundingClientRect();
        const x = l.left - m.left, y = l.top - m.top, w = l.width, h = l.height, r = h / 2;
        const W = m.width, H = m.height;
        menu.style.setProperty("--menu-hole", `path(evenodd, "M0 0H${W}V${H}H0Z M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z")`);
        // the glass is drawn by #menu::after over the same box (blur on the list itself drifts)
        menu.style.setProperty("--hole-x", `${x}px`);
        menu.style.setProperty("--hole-y", `${y}px`);
        menu.style.setProperty("--hole-w", `${w}px`);
        menu.style.setProperty("--hole-h", `${h}px`);
    };
    menuWindowObserver = new ResizeObserver(update);
    menuWindowObserver.observe(menu);
    menuWindowObserver.observe(list);
    update();
}

// Hero. Prototype: low full-width banner, title (h1) and subtitle (h2) on top at the same size,
// a horizontal accent divider, then the text lines (h3) below (same layout on desktop and mobile). Elsewhere (prod): the full-screen original (hero--clasico)
// until the banner is released. Both cross-fade the Fondo images (one per line).
const HERO_INTERVAL_DEFAULT = 5;
const HERO_FIRST_DELAY = 1;  // seconds before the first change after load (then every interval)
let heroSlideshowTimer = null;
let heroSlideshowObserver = null;

function renderHero(section) {
    const heroSection = document.getElementById('hero') || document.createElement('section');
    heroSection.id = 'hero';
    heroSection.role= 'main';

    // Fondo: one image per line (cross-fade); a color line (#…, rgb…, hsl…) sets the base color;
    // "# <url>" (hash + space) comments a line out
    const backgrounds = splitLines(section.background).filter(line => !/^#(\s|$)/.test(line));
    const isColor = v => /^(#|rgba?\(|hsla?\()/i.test(v);
    const images = backgrounds.filter(v => !isColor(v));
    heroSection.style.backgroundImage = "";
    heroSection.style.backgroundColor = backgrounds.find(isColor) || "";

    const lines = splitLines(section.text);
    const hasSubtitle = section.subtitle && section.subtitle !== "--";
    const finalLook = useFinalStyle("hero");  // prototype, or prod with config hero_final
    heroSection.className = finalLook ? "hero-banner" : "hero--clasico";
    if (!finalLook) {
        heroSection.innerHTML = `
        ${images.map((img, i) => `<div class="hero-bg${i === 0 ? " is-active" : ""}" style="background-image: url('${resolveAsset(img)}')"></div>`).join("")}
        <div class="container">
            <a class="nolink" ${section.link ? `onclick="smoothScroll('${section.link}')"` : ''}>
                <h1>${section.title}</h1>
                <h2>${section.subtitle}</h2>
                ${lines.map(line => `<h3>${line}</h3>`).join('')}
            </a>
        </div>
    `;
        if (section.font) heroSection.style.color = section.font;
        if (!document.getElementById('hero')) document.body.append(heroSection);
        startHeroSlideshow(heroSection);
        return;
    }
    heroSection.innerHTML = `
        ${images.map((img, i) => `<div class="hero-bg${i === 0 ? " is-active" : ""}" style="background-image: url('${resolveAsset(img)}')"></div>`).join("")}
        <div class="container">
            <a class="nolink" ${section.link ? `onclick="smoothScroll('${section.link}')"` : ''}>
                <div class="hero-content">
                    <h1 class="hero-title">${section.title}</h1>
                    ${hasSubtitle ? `<h2 class="hero-sub">${section.subtitle}</h2>` : ""}
                    ${lines.length ? `<span class="hero-divider" aria-hidden="true"></span>
                    <h3 class="hero-text">${lines.join("<br>")}</h3>` : ""}
                </div>
            </a>
        </div>
    `;
    if (section.font) {
        heroSection.style.color = section.font;
    }
    if (!document.getElementById('hero')) {
        document.body.append(heroSection);
    }
    startHeroSlideshow(heroSection);
    fitHeroTitle(heroSection);
}

/** Keeps the hero h1 and h2 on one line each, at one shared font size (CSS size as the max, down
 *  to HERO_TITLE_MIN px) shrunk until both fit; below that they wrap. Re-fits when the hero is resized. */
const HERO_TITLE_MIN = 16;
let heroTitleObserver = null;
function fitHeroTitle(root) {
    heroTitleObserver?.disconnect();
    const heads = [...root.querySelectorAll(".hero-title, .hero-sub")];
    if (!heads.length) return;
    const overflows = () => heads.some(h => h.scrollWidth > h.clientWidth);
    const fit = () => {
        heads.forEach(h => { h.style.fontSize = ""; h.classList.add("is-fitting"); });
        let size = parseFloat(getComputedStyle(heads[0]).fontSize);
        while (overflows() && size > HERO_TITLE_MIN) {
            size -= 1;
            heads.forEach(h => { h.style.fontSize = `${size}px`; });
        }
        heads.forEach(h => { if (h.scrollWidth > h.clientWidth) h.classList.remove("is-fitting"); });
    };
    let lastWidth = 0;
    heroTitleObserver = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === lastWidth) return;  // only width changes matter
        lastWidth = entry.contentRect.width;
        fit();
    });
    heroTitleObserver.observe(root);
    document.fonts?.ready.then(fit);
}

/** Cycles the .hero-bg layers every config "hero_interval" seconds; each fade lasts the whole interval (CSS).
 *  The first change starts HERO_FIRST_DELAY seconds after load; it pauses while the hero is off screen. */
function startHeroSlideshow(root) {
    const stop = () => { clearTimeout(heroSlideshowTimer); clearInterval(heroSlideshowTimer); };
    stop();
    heroSlideshowObserver?.disconnect();
    const layers = root.querySelectorAll(".hero-bg");
    if (layers.length < 2) return;
    const seconds = Number(database.config?.hero_interval) > 0 ? Number(database.config.hero_interval) : HERO_INTERVAL_DEFAULT;
    root.style.setProperty("--hero-fade", `${seconds}s`);
    let current = 0;
    const step = () => {
        if (!root.isConnected) { stop(); return heroSlideshowObserver?.disconnect(); }
        const prev = layers[current];
        current = (current + 1) % layers.length;
        const next = layers[current];
        // Older layers drop to 0 instantly (hidden behind the active one), then reflow so the
        // incoming layer's fade starts from 0; the outgoing one stays opaque underneath.
        layers.forEach(l => { if (l !== prev) l.classList.remove("is-prev"); });
        prev.classList.replace("is-active", "is-prev");
        void next.offsetWidth;
        next.classList.add("is-active");
    };
    const start = () => {
        stop();
        heroSlideshowTimer = setTimeout(() => {
            step();
            heroSlideshowTimer = setInterval(step, seconds * 1000);
        }, HERO_FIRST_DELAY * 1000);
    };
    // Fires once right away with the current visibility, then on every enter/leave of the viewport
    heroSlideshowObserver = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    heroSlideshowObserver.observe(root);
}

// Crops carousel visual styles: same carousel (order, arrows, drag, autoplay), different look of
// each crop. Arrows and pest list have their own looks: only the classic ones (prod) and the final
// ones (prototype) exist: arrows cuadrada | redonda, pest list clasico | checks.
const CROPS_VARIANTS = {
    clasico: { label: "Clásico" },
    limpio: { label: "Limpio" },
    degradado: { label: "Degradado" },
    reflejo: { label: "Reflejo" },
    "degradado-reflejo": { label: "Degradado + reflejo" },
    luminoso: { label: "Separador luminoso" },
};

// Final looks in the prototype, all fixed (no switcher): carousel style CROPS_FINAL_STYLE (picked
// 2026-12-05), arrows CROPS_FINAL_ARROWS and pest list CROPS_FINAL_LIST. The other CROPS_VARIANTS
// styles keep their CSS but are no longer offered. Prod uses them too when config "crops_final" is
// SI (useFinalStyle); otherwise all classic (clasico / cuadrada / clasico, 5 / 4 / 3 / 1).
const CROPS_FINAL_STYLE = "degradado";
const CROPS_FINAL_ARROWS = "redonda";
const CROPS_FINAL_LIST = "checks";

/** Pest lines of a crop ("- Pulgones" per line) as a list, or null if the text is not a list. */
function cropPestList(text) {
    const lines = String(text ?? "").split("\n").map(l => l.trim()).filter(Boolean);
    if (!lines.length || !lines.every(l => /^[-•·*]\s*/.test(l))) return null;
    return lines.map(l => l.replace(/^[-•·*]\s*/, ""));
}

/** Crop text: as a pest list when the style asks for it and the text is a list, else as before. */
function renderCropText(crop, asList) {
    if (!crop.text) return "";
    const pests = asList && cropPestList(crop.text);
    return pests
        ? `<ul class="crop-pests">${pests.map(p => `<li>${p}</li>`).join("")}</ul>`
        : ` <p>${renderParagraphs(crop.text)}</p>`;
}

function renderWhere(section) {
    const finalLook = useFinalStyle("crops");  // prototype, or prod with config crops_final
    const variantKey = finalLook ? CROPS_FINAL_STYLE : "clasico";
    const arrowsLook = finalLook ? CROPS_FINAL_ARROWS : "cuadrada";
    const listKey = finalLook ? CROPS_FINAL_LIST : "clasico";
    const listLook = listKey === "clasico" ? null : listKey;
    const whereSection = document.getElementById('where') || document.createElement('section');

    whereSection.id = 'where';
    whereSection.role = 'contentinfo';
    // Side gutters for the arrows everywhere but the original look (square arrows over Clásico)
    const gutter = !(variantKey === "clasico" && arrowsLook === "cuadrada");
    // Prototype: at most 3 crops at once (room for longer texts), then 2 and 1 (.crops-3 in
    // styles.css). Prod without "crops_final" keeps 5 / 4 / 3 / 1.
    const threeMax = finalLook;
    whereSection.className = [
        `crops--${variantKey}`, `arrows--${arrowsLook}`, listLook ? `lista--${listLook}` : "", gutter ? "arrows-gutter" : "",
        threeMax ? "crops-3" : "",
    ].filter(Boolean).join(" ");

    if (section.background) {
        whereSection.style.backgroundColor = section.background;
    }

    if (section.font) {
        whereSection.style.color = section.font;
    }

    // Sheet "config" → carrousel_arrows; false when missing (e.g. database.js exported before it existed)
    const showArrows = database.config?.carrousel_arrows === true;

    whereSection.innerHTML = `
        <div class="container">
            ${section.title ? `<h2 class="text-shadow">${section.title}</h2>` : ''}
            <div class="description">
                ${section.subtitle ? `<h3>${section.subtitle}</h3>` : ''}
                ${section.text ? `<p>${section.text}</p>` : ''}
            </div>
            <div class="where-content">
                ${database.crops && database.crops.length > 0 ?
                    `<div class="crops-carousel${showArrows ? " has-arrows" : ""}">
                     ${showArrows ? `<button type="button" class="crops-arrow crops-arrow-prev" aria-label="Anterior"><i class="icofont-rounded-left"></i></button>` : ''}
                     <div class="crops-content">
                        <div class="crops-track">
                            ${database.crops.map((crop, i) => `
                                <div class="crop-entry" data-crop-index="${i}">
                                    ${crop.image ? `
                                        <div class="crop-media"><img
                                            src="${resolveAsset(crop.image)}"
                                            alt="${crop.title}"
                                            class="crop-image"
                                        ></div>` : ''
                                    }
                                    <h4>${crop.title}</h4>
                                    ${renderCropText(crop, Boolean(listLook))}
                                </div>
                            `).join('')}
                        </div>
                     </div>
                     ${showArrows ? `<button type="button" class="crops-arrow crops-arrow-next" aria-label="Siguiente"><i class="icofont-rounded-right"></i></button>` : ''}
                    </div>`
                : ''}
            </div>
        </div>
    `;

    if (!document.getElementById('where')) {
        document.body.append(whereSection);
    }

    const cards = whereSection.querySelectorAll('.crop-entry');

    cards.forEach((card, index) => {
        const crop = database.crops[index];

        if (crop.modal && crop.sheet) {
            card.style.cursor = 'pointer';
            card.classList.add('hoverable');
            card.addEventListener('click', () => {
                const modalContent = `
                    <div>
                        ${renderModalImageBlock(crop.image, crop.modalImage, crop.title)}
                        ${renderParagraphs(crop.sheet)}
                    </div>
                `;

                modal(crop.title, modalContent);
            });
        }
    });

    initCropsCarousel(whereSection);
    whereSection.querySelectorAll(".text-shadow").forEach(applyTextShadow);
}

/**
 * Order of the crops in the carousel when `visible` crops fit on screen, as indexes into `crops`.
 * Each crop may ask for a 1-based position in `order<visible>` (Sheet columns "Orden 1".."Orden 5").
 * Crops with a valid position are placed first, in row order; a taken position moves the crop to
 * the next free one (or the previous one, at the end). A position past the end means "last".
 * Crops without a position fill the remaining gaps in row order. Invalid values (not a positive
 * integer) are ignored with a console warning. Always returns every index exactly once.
 * @param {Array<Object>} crops
 * @param {number} visible
 * @returns {number[]}
 */
function computeCropOrder(crops, visible) {
    const total = crops.length;
    const slots = new Array(total).fill(null);
    const placed = new Set();
    const key = 'order' + visible;

    crops.forEach((crop, i) => {
        const raw = String(crop[key] ?? '').trim();
        if (!raw) return;
        if (!/^\d+$/.test(raw) || Number(raw) < 1) {
            console.warn(`Cultivo "${crop.title}": "Orden ${visible}" = "${raw}" no es una posición válida; se ignora.`);
            return;
        }
        const wanted = Math.min(Number(raw), total) - 1;
        let slot = -1;
        for (let s = wanted; s < total && slot < 0; s++) if (slots[s] === null) slot = s;
        for (let s = wanted - 1; s >= 0 && slot < 0; s--) if (slots[s] === null) slot = s;
        slots[slot] = i;
        placed.add(i);
    });

    let next = 0;
    crops.forEach((_crop, i) => {
        if (placed.has(i)) return;
        while (slots[next] !== null) next++;
        slots[next] = i;
    });
    return slots;
}

function initCropsCarousel(scope) {
    const container = scope.querySelector('.crops-content');
    const track = scope.querySelector('.crops-track');
    if (!container || !track) return;
    const carousel = container.closest('.crops-carousel') || container;
    const prevButton = carousel.querySelector('.crops-arrow-prev');
    const nextButton = carousel.querySelector('.crops-arrow-next');

    const entries = Array.from(track.children);
    if (entries.length === 0) return;

    const total = entries.length;
    let index = 0;
    let currentX = 0;
    let intervalId = null;
    let isActive = false;
    let isHovering = false;
    let isTabVisible = !document.hidden;
    let isInViewport = false;

    function getVisible() {
        const v = getComputedStyle(container).getPropertyValue('--visible').trim();
        return parseInt(v, 10) || 1;
    }

    function shouldBeActive() {
        return total > getVisible();
    }

    function attachClickListener(node, crop) {
        if (crop && crop.modal && crop.sheet) {
            node.style.cursor = 'pointer';
            node.classList.add('hoverable');
            node.addEventListener('click', () => {
                const modalContent = `
                    <div>
                        ${renderModalImageBlock(crop.image, crop.modalImage, crop.title)}
                        ${renderParagraphs(crop.sheet)}
                    </div>
                `;
                modal(crop.title, modalContent);
            });
        }
    }

    function getStep() {
        const first = track.children[total];
        const second = track.children[total + 1];
        if (!first) return 0;
        if (!second) return first.offsetWidth;
        return second.offsetLeft - first.offsetLeft;
    }

    function basePosition() {
        return -getStep() * total;
    }

    function setX(x, animated = true) {
        currentX = x;
        track.style.transition = animated ? 'transform 0.6s ease' : 'none';
        track.style.transform = `translateX(${x}px)`;
    }

    function goToIndex(i, animated = true) {
        index = i;
        setX(basePosition() - getStep() * index, animated);
    }

    // Real on-screen translate (it differs from currentX while an animation is running).
    function readX() {
        try {
            return new DOMMatrixReadOnly(getComputedStyle(track).transform).m41;
        } catch (e) {
            return currentX;
        }
    }

    // Freezes the track where it is and brings index back into 0..total-1 by jumping to the
    // identical clone, so a drag or arrow click in the middle of an animation never runs out
    // of clones. fromPosition: take the index from what is on screen instead of the target.
    function settle(fromPosition) {
        const step = getStep();
        if (!step) return;
        let x = readX();
        const i = fromPosition ? Math.round((basePosition() - x) / step) : index;
        const wrapped = ((i % total) + total) % total;
        x += (i - wrapped) * step;
        index = wrapped;
        setX(x, false);
        void track.offsetWidth; // apply the jump before the next animated move
    }

    function advance() {
        goToIndex(index + 1, true);
    }

    function moveBy(direction) {
        if (!isActive) return;
        stop();
        settle(false);
        goToIndex(index + direction, true);
        start();
    }

    function start() {
        stop();
        if (isActive && !isDragging && !isHovering && isTabVisible && isInViewport) {
            intervalId = setInterval(advance, 4000);
        }
    }

    function stop() {
        if (intervalId) { clearInterval(intervalId); intervalId = null; }
    }

    function activate() {
        if (isActive) return;
        isActive = true;

        const ordered = Array.from(track.children); // originals, in the current carousel order
        const clonesEnd = ordered.map(e => e.cloneNode(true));
        const clonesStart = ordered.map(e => e.cloneNode(true));
        clonesEnd.forEach(c => track.appendChild(c));
        clonesStart.reverse().forEach(c => track.insertBefore(c, track.firstChild));

        [...clonesEnd, ...clonesStart].forEach(node => attachClickListener(node, database.crops[Number(node.dataset.cropIndex)]));

        container.style.cursor = 'grab';
        container.style.userSelect = 'none';
        carousel.classList.add('is-active');

        requestAnimationFrame(() => {
            setX(basePosition() - getStep() * index, false);
            start();
        });
    }

    function deactivate() {
        if (!isActive) return;
        isActive = false;
        stop();

        Array.from(track.children).forEach(child => {
            if (!entries.includes(child)) track.removeChild(child);
        });

        index = 0;
        track.style.transition = 'none';
        track.style.transform = 'translateX(0px)';
        currentX = 0;

        container.style.cursor = '';
        container.style.userSelect = '';
        carousel.classList.remove('is-active');
    }

    function evaluate() {
        if (shouldBeActive()) {
            activate();
        } else {
            deactivate();
        }
    }

    track.addEventListener('transitionend', () => {
        if (!isActive) return;
        if (index >= total) {
            index = 0;
            setX(basePosition(), false);
        } else if (index < 0) {
            index = total - 1;
            setX(basePosition() - getStep() * index, false);
        }
    });

    // --- Drag / swipe ---
    // A short swipe is enough: past DRAG_THRESHOLD of a card (or a quick flick) moves one card
    // in that direction; mostly vertical touch gestures are left to the page scroll.
    const DRAG_THRESHOLD = 0.15;
    const FLICK_SPEED = 0.3;   // px per ms, averaged over the last FLICK_WINDOW ms
    const FLICK_WINDOW = 80;
    let isDragging = false;
    let dragDecided = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartTranslate = 0;
    let dragStartIndex = 0;
    let moveSamples = []; // [time, clientX] of recent moves, to measure the flick speed
    let suppressNextClick = false;

    function onDragStart(clientX, clientY, isTouch) {
        if (!isActive) return;
        isDragging = true;
        dragDecided = !isTouch; // a mouse drag is always horizontal
        dragStartX = clientX;
        dragStartY = clientY;
        moveSamples = [[performance.now(), clientX]];
        stop();
        settle(true);
        dragStartIndex = index;
        dragStartTranslate = currentX;
        container.classList.add('dragging');
    }

    function cancelDrag() {
        isDragging = false;
        container.classList.remove('dragging');
        goToIndex(dragStartIndex, true);
        start();
    }

    function onDragMove(clientX, clientY) {
        if (!isActive || !isDragging) return;
        const delta = clientX - dragStartX;
        if (!dragDecided) {
            const dy = clientY - dragStartY;
            if (Math.abs(delta) < 6 && Math.abs(dy) < 6) return;
            if (Math.abs(dy) > Math.abs(delta)) { cancelDrag(); return; }
            dragDecided = true;
        }
        if (Math.abs(delta) > 3) {
            suppressNextClick = true;
        }
        const now = performance.now();
        moveSamples.push([now, clientX]);
        while (moveSamples.length > 2 && now - moveSamples[0][0] > FLICK_WINDOW) moveSamples.shift();
        setX(dragStartTranslate + delta, false);
    }

    function onDragEnd() {
        if (!isActive || !isDragging) return;
        isDragging = false;
        container.classList.remove('dragging');

        const step = getStep();
        const delta = currentX - dragStartTranslate;
        const steps = step ? -delta / step : 0;
        let moved = Math.trunc(steps);
        const rest = steps - moved;
        const first = moveSamples[0];
        const last = moveSamples[moveSamples.length - 1];
        const recent = performance.now() - last[0] < 100;
        const velocity = last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;
        const flick = recent && Math.abs(velocity) > FLICK_SPEED && Math.sign(-velocity) === Math.sign(steps);
        if (Math.abs(rest) > DRAG_THRESHOLD || flick) moved += Math.sign(steps);
        goToIndex(dragStartIndex + moved, true);

        start();
    }

    container.addEventListener('click', (e) => {
        if (suppressNextClick) {
            e.preventDefault();
            e.stopPropagation();
            suppressNextClick = false;
        }
    }, true);

    // Browsers replay a tap as mouse events after touchend; ignore them or they would stop the
    // slide the swipe just started.
    let lastTouchTime = 0;
    container.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || performance.now() - lastTouchTime < 800) return;
        onDragStart(e.clientX, e.clientY, false);
    });
    window.addEventListener('mousemove', (e) => onDragMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', onDragEnd);

    container.addEventListener('touchstart', (e) => {
        lastTouchTime = performance.now();
        suppressNextClick = false;
        onDragStart(e.touches[0].clientX, e.touches[0].clientY, true);
    }, { passive: true });
    container.addEventListener('touchmove', (e) => onDragMove(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    container.addEventListener('touchend', () => { lastTouchTime = performance.now(); onDragEnd(); });
    container.addEventListener('touchcancel', () => { if (isDragging) cancelDrag(); });

    if (prevButton) prevButton.addEventListener('click', () => moveBy(-1));
    if (nextButton) nextButton.addEventListener('click', () => moveBy(1));

    // Touch screens fire a fake mouseenter on tap and never the mouseleave: only real hover pauses.
    const canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
    container.addEventListener('mouseenter', () => { if (!canHover) return; isHovering = true; if (isActive && !isDragging) stop(); });
    container.addEventListener('mouseleave', () => { isHovering = false; if (isActive && !isDragging) start(); });

    document.addEventListener('visibilitychange', () => {
        isTabVisible = !document.hidden;
        if (isActive) {
            if (isTabVisible) start();
            else stop();
        }
    });

    const observer = new IntersectionObserver(([entry]) => {
        isInViewport = entry.isIntersecting;
        if (isActive) {
            if (isInViewport) start();
            else stop();
        }
    }, { threshold: 0, rootMargin: '-80px 0px -80px 0px' });
    observer.observe(container);

    // The crop order depends on how many fit on screen: rebuild the track when that changes.
    let orderedFor = null;
    function applyOrder() {
        const visible = getVisible();
        if (visible === orderedFor) return false;
        orderedFor = visible;
        deactivate();
        computeCropOrder(database.crops, visible).forEach(i => track.appendChild(entries[i]));
        return true;
    }

    window.addEventListener('resize', () => {
        if (applyOrder()) { evaluate(); return; }
        const wasActive = isActive;
        evaluate();
        if (isActive && wasActive) {
            setX(basePosition() - getStep() * index, false);
        }
    });

    applyOrder();
    evaluate();
}

// ============================================================
//  Section layout variants. A section with several layouts declares a table {key: {label, …}};
//  prod uses config "<section>_variant" (or the section's default), the prototype adds a switcher
//  (window.mountVariantSwitcher / window.getPreviewVariant, defined only in prototype.js).
// ============================================================

function normalizeVariantKey(value) {
    return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, "-");
}

/** Layout key: prototype pick > config "<sectionKey>_variant" > `fallback` (prototype: first layout if none). */
/**
 * Whether a section whose final design is decided shows it: always in the prototype (prototype.js
 * defines mountVariantSwitcher); in prod only when the config boolean "<key>_final" is true (Sheet
 * "SI"). A missing config tab or row counts as false: prod keeps its classic look.
 * Keys: hero, menu, about, portfolio (4 per row), crops (style, arrows, pest list, 3 at most),
 * modal_close (close button of the modal windows).
 */
function useFinalStyle(key) {
    return typeof window.mountVariantSwitcher === "function" || window.database?.config?.[`${key}_final`] === true;
}

function resolveSectionVariant(sectionKey, variants, fallback = null) {
    const picked = normalizeVariantKey(window.getPreviewVariant?.(sectionKey));
    if (variants[picked]) return picked;
    const raw = database.config?.[`${sectionKey}_variant`];
    const configured = normalizeVariantKey(raw);
    if (variants[configured]) return configured;
    if (configured) console.warn(`Config "${sectionKey}_variant" = "${raw}": diseño desconocido (${Object.keys(variants).join(", ")}).`);
    return fallback || (window.APP_GID ? Object.keys(variants)[0] : null);
}

function splitLines(text) {
    return String(text ?? "").split("\n").map(line => line.trim()).filter(line => line && line !== "--");
}

// ============================================================
//  Temas (#topics): a set of topics (icon, title, summary). Shown whenever there is data (Sheet
//  row + items, or the prototype's sample). Wide screens: static cards (icon, title, summary; not
//  clickable). When they no longer fit in one row: accordion whose head is only the title and whose
//  panel shows the summary as a green lead (plus the image, if any).
// ============================================================

/**
 * Topics section: cards while they all fit in one row, accordion below that width (card min
 * width and gap must match .topics-cards in styles.css). Accordion heads carry data-topic="<i>",
 * panels data-topic-panel="<i>"; a click on the open topic closes it.
 */
const TOPICS_LAYOUTS = {
    tarjetas: items => `
        <div class="topics-cards">${items.map(topicCard).join("")}</div>`,
    acordeon: items => `
        <div class="topics-accordion">${items.map((t, i) => `
            <div class="topics-accordion-item">
                ${topicAccordionHead(t, i)}
                ${topicPanel(t, i)}
            </div>`).join("")}
        </div>`,
};
const TOPICS_CARD_MIN = 200;
const TOPICS_CARD_GAP = 16;
let topicsResizeObserver = null;

function topicsCardsFit(count, width) {
    return count * TOPICS_CARD_MIN + (count - 1) * TOPICS_CARD_GAP <= width;
}

const hasTopicValue = v => v && v !== "--";
const topicIcon = topic => (hasTopicValue(topic.icon) ? `<i class="${topic.icon} topics-icon"></i>` : "");

function topicCard(topic) {
    const summary = hasTopicValue(topic.summary) ? `<span class="topics-summary">${topic.summary}</span>` : "";
    return `<div class="topics-card">${topicIcon(topic)}<span class="topics-title">${topic.title}</span>${summary}</div>`;
}

function topicAccordionHead(topic, index) {
    return `<button type="button" class="topics-accordion-head" data-topic="${index}" aria-expanded="false">
        ${topicIcon(topic)}<span class="topics-title">${topic.title}</span>
    </button>`;
}

function topicPanel(topic, index) {
    const image = hasTopicValue(topic.image)
        ? `<img class="topics-image" src="${resolveAsset(topic.image)}" alt="${topic.title}" loading="lazy">` : "";
    const lead = hasTopicValue(topic.summary) ? `<p class="topics-lead">${topic.summary}</p>` : "";
    return `<div class="topics-panel${image ? " has-image" : ""}" data-topic-panel="${index}" role="region" hidden>
        <div class="topics-text">${lead}</div>${image}
    </div>`;
}

/** Section header + topics to render: Sheet data, else the prototype's sample (window.TOPICS_DEMO). */
function getTopicsData() {
    return resolveSectionData("topics", window.TOPICS_DEMO);
}

/**
 * Section row "#<key>" + its collection `database[key]`, else the prototype's sample `demo`
 * ({ section, items }) or null. A "#<key>" row that exists but is disabled (empty or future
 * date) hides the section: the sample only stands in while the Sheet has no such row at all.
 */
function resolveSectionData(key, demo) {
    const id = `#${key}`;
    const section = database.sections?.find(s => s.id === id);
    const items = database[key] || [];
    if (section && items.length) return { section, items, demo: false };
    const rowExists = (window.SHEET_SECTION_KEYS || window.appData?.sections?.map(s => s.id) || [])
        .includes(id);
    if (!section && rowExists) return null;
    if (demo) return { section: section || demo.section, items: items.length ? items : demo.items, demo: !items.length };
    return null;
}

/** Shows topic `index` (or none with -1) and syncs aria state of every trigger. */
function selectTopic(root, index) {
    root.querySelectorAll("[data-topic]").forEach(btn => {
        const on = Number(btn.dataset.topic) === index;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-expanded", String(on));
    });
    root.querySelectorAll("[data-topic-panel]").forEach(panel => {
        panel.hidden = Number(panel.dataset.topicPanel) !== index;
    });
}

function renderTopics() {
    topicsResizeObserver?.disconnect();
    const data = getTopicsData();
    const existing = document.getElementById("topics");
    if (!data) {
        existing?.remove();
        return;
    }
    const { section, items } = data;
    const sec = existing || document.createElement("section");
    sec.id = "topics";
    sec.role = "contentinfo";
    const bg = section.background && section.background !== "--" ? section.background : "";
    sec.style.backgroundColor = bg && !/\.(jpe?g|png|webp|gif|svg)$/i.test(bg) ? bg : "";
    sec.style.backgroundImage = bg && /\.(jpe?g|png|webp|gif|svg)$/i.test(bg) ? `url(${resolveAsset(bg)})` : "";
    sec.style.color = section.font && section.font !== "--" ? section.font : "";
    const has = v => v && v !== "--";
    sec.innerHTML = `
        <div class="container">
            <div class="topics-header">
                ${has(section.title) ? `<h2 class="text-shadow">${section.title}</h2>` : ""}
                ${has(section.subtitle) ? `<h3>${section.subtitle}</h3>` : ""}
                ${has(section.text) ? `<div class="topics-intro">${renderParagraphs(section.text)}</div>` : ""}
            </div>
            <div class="topics-body"></div>
        </div>`;
    if (!existing) {
        // Always right before the crops section, whatever was rendered first
        const where = document.getElementById("where");
        where ? where.before(sec) : document.body.append(sec);
    }
    const body = sec.querySelector(".topics-body");
    let current = -1;
    let layoutKey = null;

    /** (Re)builds the body with layout `key`, keeping the open topic. */
    const mountLayout = key => {
        layoutKey = key;
        sec.className = `topics topics--${key}`;
        body.innerHTML = TOPICS_LAYOUTS[key](items);
        selectTopic(sec, current);
        sec.querySelectorAll("[data-topic]").forEach(btn => {
            btn.addEventListener("click", () => {
                const index = Number(btn.dataset.topic);
                current = index === current ? -1 : index;
                selectTopic(sec, current);
                // On small screens the panel can open below the fold (e.g. under the cards)
                const panel = sec.querySelector(`[data-topic-panel="${current}"]`);
                if (panel && panel.getBoundingClientRect().top > window.innerHeight - 120) {
                    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }
            });
        });
    };
    const fittingKey = () => (topicsCardsFit(items.length, body.clientWidth) ? "tarjetas" : "acordeon");

    body.style.setProperty("--topics-count", items.length);
    mountLayout(fittingKey());
    topicsResizeObserver = new ResizeObserver(() => {
        if (!body.isConnected) return topicsResizeObserver.disconnect();
        const key = fittingKey();
        if (key !== layoutKey) mountLayout(key);
    });
    topicsResizeObserver.observe(body);
    sec.querySelectorAll(".text-shadow").forEach(applyTextShadow);
}

// About (#about): intro + methodology steps (icon circle, text, connectors). Prototype: always the
// final style "progreso" (rings filled up to each step), no switcher. Prod uses it too when config
// "about_final" is SI (useFinalStyle); otherwise prod keeps "clasico".
const ABOUT_FINAL_VARIANT = "progreso";

let aboutObserver = null;

function renderAbout(section) {
    const variantKey = useFinalStyle("about") ? ABOUT_FINAL_VARIANT : "clasico";
    const aboutSection = document.getElementById('about') || document.createElement('section');
    aboutSection.id = 'about';
    aboutSection.role= 'contentinfo';
    aboutSection.className = `about--${variantKey}`;
    if (section.background) aboutSection.style.backgroundColor = section.background;
    if (section.font) aboutSection.style.color = section.font;
    aboutSection.innerHTML = `
        <div class="container">
            <div class="about-content">
                ${section.title ? `<h2 class="text-shadow">${section.title}</h2>` : ''}
                <div class="description">
                    <h3>${section.text}</h3>
                </div>
            </div>
            ${ database.methodology && database.methodology.length > 0 ?
            `<div class="methodology-content">
                ${database.methodology.map((methodology, index) => `
                <div class="methodology-entry" style="--step: ${index + 1}; --steps: ${database.methodology.length}">
                    <span class="methodology-icon-wrap">
                        <i class="${methodology.icon} methodology-icon"></i>
                    </span>
                    <h3>${methodology.text}</h3>
                </div>
                `).join('')}
            </div>`: ``
            }
        </div>
    `;
    if (!document.getElementById('about')) {
        document.body.append(aboutSection);
    }
    aboutSection.querySelectorAll(".text-shadow").forEach(applyTextShadow);
    // "Progreso" rings load the first time the steps scroll into view
    aboutObserver?.disconnect();
    const steps = aboutSection.querySelector(".methodology-content");
    if (variantKey === "progreso" && steps) {
        aboutObserver = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            aboutSection.classList.add("is-inview");
            aboutObserver.disconnect();
        }, { threshold: 0.4 });
        // next frame: the empty rings are painted first, so the fill is always animated
        requestAnimationFrame(() => aboutObserver?.observe(steps));
    }
}

// Services (#services) visual styles: same cards (icon, title, text, photo on hover) over the
// section photo, different look. Prod uses config "services_variant" (empty → clasico).
const SERVICES_VARIANTS = {
    clasico: { label: "Clásico" },
    cristal: { label: "Cristal" },
    ahumado: { label: "Cristal ahumado" },
    vivo: { label: "Cristal vivo" },
    "icono-flotante": { label: "Icono flotante", floating: true },
    "flotante-ahumado": { label: "Flotante ahumado", floating: true },
    "flotante-menta": { label: "Flotante menta", floating: true },
    "flotante-vivo": { label: "Flotante vivo", floating: true },
    "flotante-vivo-fondo": { label: "Flotante vivo con fondo", floating: true },
};

function renderServices(section, variantOverride) {
    const variantKey = variantOverride || resolveSectionVariant("services", SERVICES_VARIANTS, "clasico");
    const servicesSection = document.getElementById('services') || document.createElement('section');
    servicesSection.id = 'services';
    servicesSection.role = 'contentinfo';
    servicesSection.className = `services--${variantKey}${SERVICES_VARIANTS[variantKey].floating ? " services-floating" : ""}`;

    if (section.background){
        servicesSection.style.backgroundImage = `url(${resolveAsset(section.background)})`;
        servicesSection.classList.add('bg');
    }
    
    servicesSection.innerHTML = `
        <div class="container">
            <div class="grid">
                ${database.services.map((service, index) => `
                    <div class="service-card hover-bg">
                        <div class="card ${(service.modal && service.sheet) ? 'clickable-card hover-shadow' : ''}" 
                             data-index="${index}" 
                             ${service.image ? `style="--hover-bg: url('${resolveAsset(service.image)}')"` : ``}>
                            <div class="service-info">
                                <div class="icon"><i class="${service.icon} service-icon"></i></div>
                                <h4>${service.title}</h4>
                                <p>${service.text}</p>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
            ${database.services.length > 4 
                ? `<div id="services-trigger" style="display: none;">
                        <a href="${section.link}" class="nolink trigger-button" style="cursor: pointer;">${section.title}</a>
                   </div>` 
                : ``}
        </div> 
    `;

    const cards = servicesSection.querySelectorAll('.service-card');

    cards.forEach((wrapper, index) => {
        const card = wrapper.querySelector('.card');
        const service = database.services[index];

        if (service.modal && service.sheet) {
            card.style.cursor = 'pointer';

            card.addEventListener('click', () => {
                const modalContent = `
                    <div>
                        ${renderModalImageBlock(service.image, service.modalImage, service.title)}
                        ${renderParagraphs(service.sheet)}
                    </div>
                `;
                modal(service.title, modalContent);
            });
        }
    });
    
    if (database.services.length > 5) {
        const triggerContainer = servicesSection.querySelector('#services-trigger');
        const triggerLink = triggerContainer.querySelector('.trigger-button');
        
        let isExpanded = false;

        const updateVisibility = (showAll) => {
            cards.forEach((card, index) => {
                card.style.display = (showAll || index < 5) ? 'block' : 'none';
            });
            triggerLink.textContent = showAll ? section.subtitle : section.title;
            isExpanded = showAll;
        };

        triggerContainer.style.display = 'block';
        updateVisibility(false);

        triggerLink.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation(); 

            if (!isExpanded) {
                updateVisibility(true);
            } else {
                updateVisibility(false);
                setTimeout(() => {
                    if (section.link) {
                        const target = document.querySelector(section.link);
                        if (target) {
                            smoothScroll(target, 1000);
                        }
                    }
                }, 10); 
            }
        });
    }

    if (section.font) servicesSection.style.color = section.font;
    if (!document.getElementById('services')) document.body.append(servicesSection);
    window.mountVariantSwitcher?.(servicesSection, {
        key: "services", variants: SERVICES_VARIANTS, current: variantKey, rerender: v => renderServices(section, v),
    });
}

function renderModalImageBlock(defaultImage, modalImages, alt) {
    let mainImageSrc = defaultImage;
    let thumbnailsHTML = '';
    
    if (modalImages && modalImages.trim() !== '') {
        const modalImagesArray = modalImages
            .split('\n')
            .map(line => line.trim())
            .filter(line => line !== '');
            
        if (modalImagesArray.length > 0) {
            mainImageSrc = resolveAsset(modalImagesArray[0]);
        }
        if (modalImagesArray.length > 1) {
            thumbnailsHTML = modalImagesArray
                .map((src, index) => {
                    const isActive = index === 0 ? 'active' : '';
                    return `
                    <div class="modal-thumbnail-wrapper ${isActive}" 
                        onclick="
                            const container = this.closest('.modal-image-container');
                            const mainImg = container.querySelector('.modal-image');
                            const childImg = this.querySelector('.modal-thumbnail');
                            
                            if (childImg && mainImg.src !== childImg.src) {
                                const currentActive = container.querySelector('.modal-thumbnail-wrapper.active');
                                if (currentActive) currentActive.classList.remove('active');
                                
                                this.classList.add('active');
                                mainImg.src = childImg.src;
                            }
                        "
                    >
                        <img src="${resolveAsset(src)}" alt="Thumbnail" class="modal-thumbnail" />
                    </div>`;
                })
                .join('');
        }
    }
    
    // SVGs limpios para las flechas
    const expandIconSVG = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="icon-expand"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M20.25 20.25v-4.5m0 4.5h-4.5m4.5 0l-5.25-5.25" /></svg>`;
    const shrinkIconSVG = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="icon-shrink"><path stroke-linecap="round" stroke-linejoin="round" d="M9 3.75v4.5m0 0H4.5m4.5 0L3.75 3.75M15 20.25v-4.5m0 0h4.5m-4.5 0l5.25 5.25" /></svg>`;

    const imageBlock = `
        <div class="modal-image-container">
            <div class="modal-image-rel-wrapper">
                <img src="${mainImageSrc}" alt="${alt || 'Modal Image'}" class="modal-image" />
                
                <button class="modal-resize-btn" onclick="this.closest('.modal-image-container').classList.toggle('is-expanded')">
                    ${expandIconSVG}
                    ${shrinkIconSVG}
                </button>
            </div>
            ${thumbnailsHTML ? `<div class="modal-thumbnails-gallery">${thumbnailsHTML}</div>` : ''}
        </div>
    `;
    return imageBlock;
}

// Portfolio (#portfolio, predators) visual styles: same cards (photo, name, stage, description),
// different look. Prod uses config "portfolio_variant" (empty → clasico).
const PORTFOLIO_VARIANTS = {
    clasico: { label: "Clásico" },
    redondeado: { label: "Redondeado" },
    etiqueta: { label: "Etiqueta sobre foto" },
    flotante: { label: "Panel flotante" },
    revista: { label: "Revista" },
    visor: { label: "Visor" },
    lupa: { label: "Lupa" },
};

const PORTFOLIO_ZOOM = 1.6;

// Prototype only: how the catalogue stays short when it has more than PORTFOLIO_MORE_LIMIT predators
// (long on mobile, 1 per row). Second switcher "portfolio_more"; prod always shows every card.
const PORTFOLIO_MORE_LIMIT = 4;
const PORTFOLIO_MORE_VARIANTS = {
    todos: { label: "Todos (actual)" },
    boton: { label: "Botón «Ver todos»" },
    progresivo: { label: "De 4 en 4" },
    fundido: { label: "Fundido a blanco" },
    carrusel: { label: "Carrusel en móvil" },
    compacto: { label: "Lista compacta en móvil" },
};
// With few real predators the prototype repeats them up to this count so the "more" styles show.
const PORTFOLIO_MORE_DEMO_COUNT = 11;

/** Cards to paint: the real ones, or (prototype, ≤ limit, a "more" style picked) repeated for the preview. */
function portfolioItems(moreKey) {
    const real = database.predators;
    if (moreKey === "todos" || !real.length || real.length > PORTFOLIO_MORE_LIMIT) return real;
    return Array.from({ length: PORTFOLIO_MORE_DEMO_COUNT }, (_, i) => real[i % real.length]);
}

/**
 * Wires the "more" behaviour of #portfolio (prototype only). Cards past PORTFOLIO_MORE_LIMIT carry
 * `.is-extra`; the section class `portfolio-collapsed` hides them (boton, progresivo) or the grid is
 * clipped with a white fade (fundido). carrusel / compacto are CSS only (mobile) plus the dots.
 */
function initPortfolioMore(sectionEl, moreKey) {
    const grid = sectionEl.querySelector(".grid");
    const cards = [...grid.querySelectorAll(".predator-card")];
    if (moreKey === "carrusel") {
        const dots = sectionEl.querySelector(".portfolio-dots");
        if (!dots) return;
        dots.innerHTML = cards.map((_, i) => `<span class="${i ? "" : "is-active"}"></span>`).join("");
        grid.addEventListener("scroll", () => {
            const step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 1;
            const current = Math.round(grid.scrollLeft / step);
            [...dots.children].forEach((d, i) => d.classList.toggle("is-active", i === current));
        }, { passive: true });
        return;
    }
    const button = sectionEl.querySelector(".portfolio-more-btn");
    if (!button) return;
    const extra = cards.length - PORTFOLIO_MORE_LIMIT;
    let shown = PORTFOLIO_MORE_LIMIT;  // progresivo: cards visible now

    const paint = () => {
        if (moreKey === "progresivo") {
            cards.forEach((c, i) => c.classList.toggle("is-extra", i >= shown));
            const left = cards.length - shown;
            button.textContent = left > 0 ? `Ver ${Math.min(PORTFOLIO_MORE_LIMIT, left)} más · quedan ${left}` : "Ver menos";
            return;
        }
        const collapsed = sectionEl.classList.contains("portfolio-collapsed");
        button.textContent = collapsed ? `Ver todos (${cards.length})` : "Ver menos";
        if (moreKey === "fundido") {
            const last = cards[PORTFOLIO_MORE_LIMIT - 1];
            if (collapsed) grid.style.maxHeight = `${last.offsetTop + last.offsetHeight + 90}px`;
            else if (grid.style.maxHeight !== "none") {
                grid.style.maxHeight = `${grid.scrollHeight}px`;  // animate open, then let it grow freely
                grid.addEventListener("transitionend", () => { grid.style.maxHeight = "none"; }, { once: true });
            }
        }
    };
    const backToTop = () => sectionEl.scrollIntoView({ behavior: "smooth", block: "start" });

    button.addEventListener("click", () => {
        if (moreKey === "progresivo") {
            if (shown >= cards.length) { shown = PORTFOLIO_MORE_LIMIT; backToTop(); }
            else shown += PORTFOLIO_MORE_LIMIT;
        } else {
            const collapsing = !sectionEl.classList.contains("portfolio-collapsed");
            sectionEl.classList.toggle("portfolio-collapsed", collapsing);
            if (collapsing) backToTop();
        }
        paint();
    });
    if (moreKey !== "progresivo") cards.slice(PORTFOLIO_MORE_LIMIT).forEach(c => c.classList.add("is-extra"));
    if (moreKey === "fundido") {
        // Heights change when photos load or the layout switches columns: keep the clip in step
        new ResizeObserver(() => sectionEl.classList.contains("portfolio-collapsed") && paint()).observe(grid);
        grid.querySelectorAll("img").forEach(img => img.addEventListener("load", paint, { once: true }));
    }
    paint();
    if (extra <= 0) button.parentElement.remove();
}

function renderPredators(section, variantOverride, moreOverride) {
    const variantKey = variantOverride || resolveSectionVariant("portfolio", PORTFOLIO_VARIANTS, "clasico");
    const isPrototype = typeof window.mountVariantSwitcher === "function";
    const moreKey = isPrototype
        ? moreOverride || resolveSectionVariant("portfolio_more", PORTFOLIO_MORE_VARIANTS, "todos")
        : "todos";
    const items = portfolioItems(moreKey);
    const hasMore = moreKey !== "todos" && items.length > PORTFOLIO_MORE_LIMIT;
    const predatorsSection = document.getElementById('portfolio') || document.createElement('section');
    predatorsSection.id = 'portfolio';
    predatorsSection.role = 'contentinfo';
    // Final layout: rows of 4, then 2, then 1 (never 3 + 1). Prod without "portfolio_final" keeps rows of 3.
    const fourPerRow = useFinalStyle("portfolio");  // prototype, or prod with config portfolio_final
    predatorsSection.className = [
        `portfolio--${variantKey}`, fourPerRow && "portfolio-4", hasMore && `portfolio-more--${moreKey}`,
        hasMore && ["boton", "fundido"].includes(moreKey) && "portfolio-collapsed",
    ].filter(Boolean).join(" ");
    predatorsSection.innerHTML = `
        <div class="container">
            <div>
                <h2 class="text-shadow">${section.title}</h2>
                <p>${section.text}</p>
            </div>
            <div class="grid">
                ${items.map((predator, index) => {
                    const hasModal = predator.modal && (predator.sheet || predator.price || predator.modalImage);
                    const hasExternalPage = predator.page === true && predator.content;
                    const isClickable = hasModal || hasExternalPage;

                    return `
                    <div class="predator-card">
                        <div class="card ${isClickable ? 'clickable-card' : ''}" data-index="${index}">
                            ${predator.image ? `<div class="predator-image"><img src="${resolveAsset(predator.image)}" alt="${predator.name}"></div>` : ''}
                            <div class="predator-info">
                                <h3><i>${predator.name}</i></h3>
                                <h4>${predator.state}</h4>
                                <p>${predator.description}</p>
                            </div>
                        </div>
                    </div>
                `}).join('')}
            </div>
            ${hasMore && moreKey === "carrusel" ? '<div class="portfolio-dots" aria-hidden="true"></div>' : ""}
            ${hasMore && ["boton", "progresivo", "fundido"].includes(moreKey)
                ? '<div class="portfolio-more"><button type="button" class="portfolio-more-btn section-summary-link"></button></div>'
                : ""}
        </div>
    `;

    if (section.font) predatorsSection.style.color = section.font;
    if (!document.getElementById('portfolio')) document.body.append(predatorsSection);

    const cards = predatorsSection.querySelectorAll('.card.clickable-card');
    cards.forEach(card => {
        const index = card.getAttribute('data-index');
        const predator = items[index];

        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
            const slug = predator.id || slugify(predator.name);
            const hasPage = predator.page === true && predator.content;
            const detailUrl = hasPage ? buildDetailUrl("predators", slug) : null;

            if (predator.modal && (predator.price || predator.sheet || predator.modalImage)) {
                let priceTable = '';
                if (predator.price) {
                    const rows = predator.price.trim().split('\n');
                    const tableRows = rows.map(row => {
                        const cells = row.split('|').map(cell => `<td>${cell.trim()}</td>`).join('');
                        return `<tr>${cells}</tr>`;
                    }).join('');
                    priceTable = `
                        <table class="price-table">
                            <tbody class="price-table-body">
                                ${tableRows}
                            </tbody>
                        </table>
                        <br/>
                    `;
                }
                const pageLink = detailUrl
                    ? `<p style="margin-top:1rem; text-align: right;"><a href="#" onclick="window.open('${detailUrl}','_blank');return false" class="nolink"><strong style="padding-right: 2rem;">Más información 🠊</strong></a></p>`
                    : "";
                const modalContent = `
                    <div>
                        ${renderModalImageBlock(predator.image, predator.modalImage, predator.name)}
                        ${predator.sheet ? '<br/><hr/>' + renderParagraphs(predator.sheet) + '<br/><hr/>': ''}
                        ${priceTable}
                        ${pageLink}
                    </div>
                `;
                modal(`<i>${predator.name}</i> - ${predator.state}`, modalContent);

            } else if (detailUrl) {
                window.open(detailUrl, '_blank');
            }
        });
    });
    // "Lupa": a round lens follows the pointer over each photo showing it PORTFOLIO_ZOOM times bigger.
    // The lens holds a copy of the photo sized zoom × the box, so object-fit crops it the same way.
    if (variantKey === "lupa") {
        predatorsSection.querySelectorAll(".predator-image").forEach(box => {
            const photo = box.querySelector("img");
            if (!photo) return;
            const lens = document.createElement("div");
            lens.className = "predator-lens";
            const big = photo.cloneNode();
            big.alt = "";
            lens.append(big);
            box.append(lens);
            box.addEventListener("pointermove", e => {
                const r = box.getBoundingClientRect();
                const x = e.clientX - r.left, y = e.clientY - r.top, half = lens.offsetWidth / 2;
                big.style.width = `${r.width * PORTFOLIO_ZOOM}px`;
                big.style.height = `${r.height * PORTFOLIO_ZOOM}px`;
                lens.style.left = `${x}px`;
                lens.style.top = `${y}px`;
                big.style.transform = `translate(${half - x * PORTFOLIO_ZOOM}px, ${half - y * PORTFOLIO_ZOOM}px)`;
            });
        });
    }
    predatorsSection.querySelectorAll(".text-shadow").forEach(applyTextShadow);
    if (hasMore) initPortfolioMore(predatorsSection, moreKey);
    window.mountVariantSwitcher?.(predatorsSection, {
        key: "portfolio", variants: PORTFOLIO_VARIANTS, current: variantKey, rerender: v => renderPredators(section, v, moreKey),
    });
    const repeated = items.length > database.predators.length;
    window.mountVariantSwitcher?.(predatorsSection, {
        key: "portfolio_more", variants: PORTFOLIO_MORE_VARIANTS, current: moreKey,
        note: `más de ${PORTFOLIO_MORE_LIMIT}${repeated ? ` · hay ${database.predators.length}, se repiten para la prueba` : ""}`,
        rerender: v => renderPredators(section, variantKey, v),
    });
}


// Projects (#projects: awards, agreements, press) visual styles: same cards (title, description,
// article link) over the section photo, different look. Prod uses config "projects_variant".
const PROJECTS_VARIANTS = {
    clasico: { label: "Clásico" },
    cristal: { label: "Cristal" },
    hitos: { label: "Hitos" },
    panel: { label: "Panel único" },
    cita: { label: "Cita" },
    prensa: { label: "Prensa" },
};

/** "unirioja.es" from an article URL (for the Prensa style); "" when it cannot be parsed. */
function linkSource(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    } catch (_e) {
        return "";
    }
}

function renderProjects(section, variantOverride) {
    const variantKey = variantOverride || resolveSectionVariant("projects", PROJECTS_VARIANTS, "clasico");
    const projectsSection = document.getElementById('projects') || document.createElement('section');
    projectsSection.id = 'projects';
    projectsSection.role = 'contentinfo';
    projectsSection.className = `bg projects--${variantKey}`;
    
    if (section.background) projectsSection.style.backgroundImage = `url(${resolveAsset(section.background)})`;
    if (section.font) projectsSection.style.color = section.font;

    projectsSection.innerHTML = `
        <div class="container">
            <div class="grid">
                ${database.projects.map(project => {
                    const hasLink = project.link && project.link.trim() !== "";
                    const cardContent = `
                        <div class="card">
                            <div class="project-info">
                                ${hasLink && linkSource(project.link) ? `<span class="project-source">${linkSource(project.link)}</span>` : ""}
                                <h3>${project.title}</h3>
                                <p>${project.description}</p>
                                ${hasLink ? '<p>(<span>Ir al artículo</span>)</p>' : ""}
                            </div>
                        </div>
                    `;
                    return `
                        <div class="project-card">
                            ${hasLink 
                                ? `<a href="${project.link}" target="_blank" rel="noopener noreferrer" class="nolink">${cardContent}</a>` 
                                : cardContent
                            }
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    if (!document.getElementById('projects')) {
        document.body.append(projectsSection);
    }

    const projectCards = projectsSection.querySelectorAll('.project-card');
    let isExpanded = false;

    const updateProjectVisibility = (showAll) => {
        projectCards.forEach((card, index) => {
            card.style.display = (showAll || index < 3) ? 'block' : 'none';
        });
        const triggerButton = document.getElementById('projects-trigger');
        if (triggerButton) {
            triggerButton.textContent = showAll ? section.subtitle || "Mostrar menos" : section.title || "Mostrar más";
        }
        isExpanded = showAll;
    };

    if (database.projects.length > 3) {
        const container = projectsSection.querySelector('.container');
        const triggerHTML = `
            <div id="projects-trigger-container" style="text-align:center; margin-top:1rem;">
                <div id="projects-trigger" class="trigger-button card" style="cursor:pointer;">${section.title}</div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', triggerHTML);

        updateProjectVisibility(false);

        const triggerButton = document.getElementById('projects-trigger');
        triggerButton.addEventListener('click', () => {
            updateProjectVisibility(!isExpanded);
            if (!isExpanded) {
                const target = document.getElementById('projects');
                if (target) smoothScroll(target, 800);
            }
        });
    }
    window.mountVariantSwitcher?.(projectsSection, {
        key: "projects", variants: PROJECTS_VARIANTS, current: variantKey, rerender: v => renderProjects(section, v),
    });
}

// I+D+I (#idi) visual styles: same project cards (title, logo, description, article link),
// different look. Prod uses config "idi_variant" (empty → clasico).
const IDI_VARIANTS = {
    clasico: { label: "Clásico" },
    flotante: { label: "Logo flotante" },
    lateral: { label: "Lateral" },
    cuaderno: { label: "Cuaderno" },
    laboratorio: { label: "Laboratorio" },
    anillo: { label: "Anillo" },
};

function renderIdi(section, variantOverride) {
    const variantKey = variantOverride || resolveSectionVariant("idi", IDI_VARIANTS, "clasico");
    let idiSection = document.getElementById('idi');
    if (!idiSection) {
        idiSection = document.createElement('section');
        idiSection.id = 'idi';
        idiSection.role = 'contentinfo';
        document.body.appendChild(idiSection);
    }
    idiSection.className = `idi--${variantKey}`;

    idiSection.innerHTML = `
        <div class="container">
            <div>
                <h2 class="text-shadow">${section.title}</h2>
                <p>${section.text}</p>
            </div>
            <div class="grid" id="idi-grid">
                ${database.idi.map((idi, index) => {
                    const hasLink = idi.link && idi.link.trim() !== "";
                    const hasModal = idi.modal && idi.sheet && idi.sheet.trim() !== "";
                    const classes = `class="card${(hasLink || hasModal) ? ' hover-shadow':''}"`;
                    const cardInner = `
                        <div ${classes}>
                            <h3>${idi.title}</h3>
                            ${idi.image ? `<img src="${resolveAsset(idi.image)}" class="idi-item-image">` : ''}
                            <p>${idi.description || ''}</p>
                            ${(hasLink && !hasModal) ? '<p>(<span>Ir al artículo</span>)</p>' : ''}
                        </div>
                    `;
                    return `
                        <div class="idi-card hover-bg" data-index="${index}">
                            ${(hasLink && !hasModal) ? `<a href="${idi.link}" target="_blank" rel="noopener noreferrer" class="nolink">${cardInner}</a>` : cardInner}
                        </div>
                    `;
                }).join('')}
            </div>
            ${database.idi.length > 3 
                ? `<div id="idi-trigger-container" style="text-align:center; margin-top: 1rem;">
                        <div id="idi-trigger" class="trigger-button card">Mostrar más</div>
                   </div>` 
                : ''}
        </div>
    `;

    const idiCards = idiSection.querySelectorAll('.idi-card');
    let isExpanded = false;

    const updateVisibility = (showAll) => {
        idiCards.forEach((card, index) => {
            card.style.display = (showAll || index < 3) ? 'block' : 'none';
        });
        const triggerButton = document.getElementById('idi-trigger');
        if (triggerButton) {
            triggerButton.textContent = showAll ? "Mostrar menos" : "Mostrar más";
        }
        isExpanded = showAll;
    };

    if (database.idi.length > 3) {
        updateVisibility(false);
        const triggerButton = document.getElementById('idi-trigger');
        triggerButton.addEventListener('click', () => {
            updateVisibility(!isExpanded);
            if (isExpanded) {
                const target = document.getElementById('idi');
                if (target) smoothScroll(target, 800);
            }
        });
    }

    idiCards.forEach(card => {
        const index = parseInt(card.getAttribute('data-index'), 10);
        const idi = database.idi[index];
        if (idi.sheet) {
            card.style.cursor = 'pointer';
            card.addEventListener('click', (e) => {
                if (e.target.closest('a')) return;

                const modalContent = `
                    <div>
                        ${renderModalImageBlock(idi.image, idi.modalImage, idi.title)}
                        ${renderParagraphs(idi.sheet)}
                        ${idi.link ? `<p>(<a href="${idi.link}" target="_blank" rel="noopener noreferrer">Ir al artículo</a>)</p>` : ''}
                    </div>
                `;
                modal(idi.title, modalContent);
            });
        }
    });
    idiSection.querySelectorAll(".text-shadow").forEach(applyTextShadow);
    window.mountVariantSwitcher?.(idiSection, {
        key: "idi", variants: IDI_VARIANTS, current: variantKey, rerender: v => renderIdi(section, v),
    });
}

// Contact (#contact) visual styles: same block (icon, title, email, address; links to the map)
// over the section photo, different look. Prod uses config "contact_variant" (empty → clasico).
const CONTACT_VARIANTS = {
    clasico: { label: "Clásico" },
    cristal: { label: "Cristal" },
    flotante: { label: "Icono flotante", floating: true },
    "flotante-cristal": { label: "Flotante cristal", floating: true },
    correo: { label: "Correo aéreo", airmail: true },
    "correo-sello": { label: "Correo con sello", airmail: true },
    "correo-matasellos": { label: "Sello y matasellos", airmail: true },
    "correo-solapa": { label: "Sobre con solapa", airmail: true },
};

function renderContact(section, variantOverride) {
    const variantKey = variantOverride || resolveSectionVariant("contact", CONTACT_VARIANTS, "clasico");
    const contactSection = document.getElementById('contact') || document.createElement('footer');
    contactSection.id = 'contact';
    contactSection.role = 'contentinfo';
    const look = CONTACT_VARIANTS[variantKey];
    contactSection.className = `bg contact--${variantKey}${look.floating ? " contact-floating" : ""}${look.airmail ? " contact-airmail" : ""}`;
    if (section.background) contactSection.style.backgroundImage = `url(${resolveAsset(section.background)})`;
    if (section.font) contactSection.style.color = section.font;

    contactSection.innerHTML = `
        <div class="container">
            <a target="_blank" class='nolink' ${section.link ? `href='${section.link}'`:''}>
                <div class="icon"><i class="icofont-envelope"></i></div>
                <div class="contact-content">
                    ${section.title ? `<h2>${section.title}</h2>` : ''}
                    ${section.subtitle ? `<h3>${section.subtitle}</h3>`: ''}
                    ${section.text ? `<h3>${section.text}</h3>`: ''}
                </div>
            </a>
        </div>
    `;
    if (section.font) {
        contactSection.style.color = section.font;
    }
    if (!document.getElementById('contact')) {
        document.body.append(contactSection);
    }
    window.mountVariantSwitcher?.(contactSection, {
        key: "contact", variants: CONTACT_VARIANTS, current: variantKey, rerender: v => renderContact(section, v),
    });
}

// Footer (#footer) visual styles: same content (logo, copyright, collaborator logos), different
// look. Prod uses config "footer_variant" (empty → clasico).
// Each style is a mix of features (CSS classes footer-f-<name>): acento (mint line on top, dividers
// between logos), inferior (mint line along the bottom), rotulo (label between two fading lines),
// puntos (small mint dots between logos instead of lines), copyabajo (copyright last, under a
// fine rule).
const FOOTER_VARIANTS = {
    clasico: { label: "Clásico", features: [] },
    acento: { label: "Línea de acento", features: ["acento"] },
    rotulo: { label: "Rótulo con líneas", features: ["rotulo"] },
    "acento-rotulo": { label: "Acento + rótulo", features: ["acento", "rotulo"] },
    "doble-acento": { label: "Doble acento", features: ["acento", "inferior", "rotulo"] },
    puntos: { label: "Puntos", features: ["acento", "rotulo", "puntos"] },
    "copyright-abajo": { label: "Copyright abajo", features: ["acento", "rotulo", "copyabajo"] },
    "acento-inferior": { label: "Acento inferior", features: ["inferior", "rotulo", "copyabajo"] },
};

function renderFooter(section, variantOverride) {
    if (!database.footer) return;
    const variantKey = variantOverride || resolveSectionVariant("footer", FOOTER_VARIANTS, "clasico");

    const footerSection = document.getElementById('footer') || document.createElement('section');
    footerSection.id = 'footer';
    footerSection.role = 'contentinfo';
    footerSection.className = [`footer--${variantKey}`, ...FOOTER_VARIANTS[variantKey].features.map(f => `footer-f-${f}`)].join(" ");

    footerSection.style.backgroundColor = section.background;
    footerSection.style.color = section.font;

    footerSection.innerHTML = `
        <div class="container">
            ${section.title ? `<h2 class="text-shadow">${section.title}</h2>` : ''}
            <div class="footer-brand">
                <img src="${getBasePath()}assets/img/logos/logo.png" width="auto" height="35px" alt="Insectaria" title="Insectaria" style="max-height: 60px; height: auto;aspect-ratio: 6 / 1; max-width: calc(100% - 1rem);">
            </div>
            ${section.subtitle ? `<h3 class="footer-copy">${section.subtitle}</h3>` : ''}
            ${section.text ? `<p class="footer-colab">${section.text}</p><hr class="footer-rule">` : ''}
            <div class="footer-list">
                ${database.footer.map(collab => `
                    <div class="footer-row">
                        ${collab.link 
                            ? `<a href="${collab.link}" target="_blank" rel="noopener noreferrer" class="nolink">`
                            : ''
                        }
                        ${collab.image 
                            ? `<img src="${resolveAsset(collab.image)}" alt="${collab.title}" class="footer-logo">`
                            : ''
                        }
                        ${collab.title
                            ? `<p class="footer-title">${collab.title || ''}</p>`
                            : ''
                        }
                        ${collab.description 
                            ? `<p class="footer-description">${collab.description}</p>`
                            : ''
                        }
                        ${collab.link ? `</a>` : ''}
                    </div>
                `).join('')}
            </div>
            
        </div>
    `;

    if (!document.getElementById('footer')) {
        document.body.append(footerSection);
    }
    window.mountVariantSwitcher?.(footerSection, {
        key: "footer", variants: FOOTER_VARIANTS, current: variantKey, rerender: v => renderFooter(section, v),
    });
}

// Close button of the modal window. Final style "anillo" (picked 2026-12-05: light grey disc with a
// white ring on the window's top-right corner, half outside), always in the prototype; in prod only
// with config "modal_close_final" = SI (useFinalStyle), otherwise the original ✖ ("clasico").
// The other colour variants (anillo-*) keep their CSS but are no longer offered.
const MODAL_CLOSE_FINAL = "anillo";
const MODAL_CLOSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/** Applies the close-button style to the modal: final in the prototype / with modal_close_final, else clasico. */
function applyModalCloseStyle(modalEl) {
    const key = useFinalStyle("modal_close") ? MODAL_CLOSE_FINAL : "clasico";
    const button = modalEl.querySelector(".modal-close");
    modalEl.classList.add(`modal-close--${key}`);
    button.innerHTML = key === "clasico" ? "✖" : MODAL_CLOSE_SVG;
    button.setAttribute("aria-label", "Cerrar");
}

function renderModal() {
    if (document.getElementById('modal')) return;
    const modal = document.createElement('div');
    modal.id = 'modal';
    modal.role = 'modal';
    modal.classList.add('hidden');
    modal.innerHTML = `
        <div class="modal-window">
            <button class="modal-close">✖</button>
            <h2 class="modal-title text-shadow"></h2>
            <hr>
            <div class="modal-content" id="modal-content"></div>
        </div>
    `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    modal.querySelector('.modal-close').addEventListener('click', closeModal);
    applyModalCloseStyle(modal);
}
function modal(title, htmlContent) {
    const modal = document.getElementById('modal');
    document.querySelectorAll('.modal-title').forEach(item => {
        item.innerHTML = title;
        applyTextShadow(item);
    });
    const modalContent = document.getElementById('modal-content');
    modalContent.innerHTML = htmlContent;
    modalContent.scrollTop = 0;
    modal.classList.remove('hidden');
    scrollBarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollBarWidth > 0) {
        document.body.style.paddingRight = `${scrollBarWidth}px`;
    }
}
function closeModal() {
    const modal = document.getElementById('modal');
    if (modal) {
        modal.classList.add('hidden');
    }
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
}
function applyTextShadow(el) {
    const old = el.querySelector('.text-shadow-clone');
    if (old) old.remove();
    const clone = el.cloneNode(true);
    clone.classList.remove('text-shadow');
    clone.classList.add('text-shadow-clone');
    clone.removeAttribute('id');
    el.appendChild(clone);
}

// ============================================================
//  Equipo (#team): personas agrupadas por "Grupo" (Equipo, Becarios, Colaboradores…) en el orden
//  en que aparecen. Varios diseños (TEAM_VARIANTS); prod usa config "team_variant" (vacío →
//  tarjetas), el prototipo añade el selector de diseño.
// ============================================================

const hasValue = v => v && String(v).trim() !== "" && v !== "--";

/** [[group, [{ person, index }]]] in order of first appearance; `index` is the row in `items`. */
function groupTeam(items) {
    const groups = new Map();
    items.forEach((person, index) => {
        const group = (person.group || "").trim();
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push({ person, index });
    });
    return [...groups];
}

/** Photo, or the person's initials when there is none. */
function teamPhoto(person, cls = "team-photo") {
    return hasValue(person.image)
        ? `<img class="${cls}" src="${resolveAsset(person.image)}" alt="${person.name}" loading="lazy">`
        : `<div class="${cls} team-photo-placeholder" aria-hidden="true"><span>${nameInitials(person.name)}</span></div>`;
}

function teamLink(person) {
    return hasValue(person.link)
        ? `<a class="team-link" href="${person.link}" target="_blank" rel="noopener">Ver perfil</a>` : "";
}

function teamRole(person) {
    return hasValue(person.role) ? `<p class="team-role">${person.role}</p>` : "";
}

function teamText(person) {
    return hasValue(person.text) ? `<div class="team-text">${renderParagraphs(person.text)}</div>` : "";
}

function teamCard(person) {
    return `
        <article class="team-card">
            ${teamPhoto(person)}
            <h3>${person.name}</h3>
            ${teamRole(person)}${teamText(person)}${teamLink(person)}
        </article>`;
}

/** One block per group: its title + a `gridClass` container of `card(person, index)`. */
function teamGroups(items, card, gridClass = "team-grid") {
    return groupTeam(items).map(([group, people]) => `
        <div class="team-group">
            ${group ? `<h2 class="team-group-title">${group}</h2>` : ""}
            <div class="${gridClass}">${people.map(({ person, index }) => card(person, index)).join("")}</div>
        </div>`).join("");
}

const TEAM_VARIANTS = {
    tarjetas: {
        label: "Tarjetas",
        build: items => teamGroups(items, teamCard),
    },
    retratos: {
        label: "Retratos",
        build: items => teamGroups(items, person => `
            <article class="team-portrait">
                <div class="team-portrait-frame">
                    ${teamPhoto(person, "team-portrait-photo")}
                    <div class="team-portrait-caption"><h3>${person.name}</h3>${teamRole(person)}</div>
                </div>
                ${teamText(person)}${teamLink(person)}
            </article>`, "team-portraits"),
    },
    lista: {
        label: "Lista",
        build: items => teamGroups(items, person => `
            <article class="team-row">
                ${teamPhoto(person, "team-row-photo")}
                <div class="team-row-body">
                    <h3>${person.name}</h3>
                    ${teamRole(person)}${teamText(person)}${teamLink(person)}
                </div>
            </article>`, "team-list"),
    },
    compacto: {
        label: "Compacto (ficha al pulsar)",
        build: items => teamGroups(items, (person, index) => `
            <button type="button" class="team-chip" data-person="${index}">
                ${teamPhoto(person, "team-chip-photo")}
                <span class="team-chip-name">${person.name}</span>
                ${hasValue(person.role) ? `<span class="team-chip-role">${person.role}</span>` : ""}
            </button>`, "team-chips"),
        setup: (root, items) => {
            root.querySelectorAll("[data-person]").forEach(btn => {
                btn.addEventListener("click", () => {
                    const person = items[Number(btn.dataset.person)];
                    modal(person.name, `
                        <div class="team-modal">
                            ${teamPhoto(person)}
                            ${teamRole(person)}${teamText(person)}${teamLink(person)}
                        </div>`);
                });
            });
        },
    },
    pestanas: {
        label: "Pestañas por grupo",
        build: items => {
            const groups = groupTeam(items);
            return `
                <div class="team-tabs" role="tablist">${groups.map(([group], i) =>
                    `<button type="button" class="team-tab" role="tab" data-team-tab="${i}">${group || "Equipo"}</button>`).join("")}</div>
                ${groups.map(([, people], i) => `
                    <div class="team-group team-tab-panel" data-team-panel="${i}" role="tabpanel">
                        <div class="team-grid">${people.map(({ person }) => teamCard(person)).join("")}</div>
                    </div>`).join("")}`;
        },
        setup: root => {
            const select = i => {
                root.querySelectorAll("[data-team-tab]").forEach(b => {
                    const on = Number(b.dataset.teamTab) === i;
                    b.classList.toggle("is-active", on);
                    b.setAttribute("aria-selected", String(on));
                });
                root.querySelectorAll("[data-team-panel]").forEach(p => { p.hidden = Number(p.dataset.teamPanel) !== i; });
            };
            root.querySelectorAll("[data-team-tab]").forEach(b => b.addEventListener("click", () => select(Number(b.dataset.teamTab))));
            select(0);
        },
    },
};

// ============================================================
//  Cronología (#roadmap): hitos con Fecha, Título, Texto e Imagen. Diseños de la página
//  (ROADMAP_VARIANTS, config "roadmap_variant", vacío → alterna) y de la tarjeta de portada
//  (ROADMAP_SUMMARY_VARIANTS, config "roadmap_portada_variant", vacío → boton).
// ============================================================

function roadmapImage(item, cls) {
    return hasValue(item.image) ? `<img class="${cls}" src="${resolveAsset(item.image)}" alt="${item.title}" loading="lazy">` : "";
}

function roadmapText(item) {
    return hasValue(item.text) ? renderParagraphs(item.text) : "";
}

/** Prev/next arrows of a horizontal scroller; each hides at its end. */
function setupScrollArrows(track, prev, next) {
    const sync = () => {
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    };
    const step = () => track.clientWidth * 0.8;
    prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
    track.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    sync();
}

const ROADMAP_VARIANTS = {
    alterna: { label: "Línea alterna", build: renderTimeline },
    lateral: {
        label: "Línea lateral",
        build: items => `
            <ol class="rm-vertical">${items.map(item => `
                <li class="rm-v-item">
                    <span class="rm-v-date">${item.date}</span>
                    <div class="rm-v-card${hasValue(item.image) ? " has-image" : ""}">
                        ${roadmapImage(item, "rm-v-image")}
                        <div class="rm-v-body"><h3>${item.title}</h3>${roadmapText(item)}</div>
                    </div>
                </li>`).join("")}
            </ol>`,
    },
    horizontal: {
        label: "Horizontal",
        build: items => `
            <div class="rm-h">
                <button type="button" class="rm-h-arrow rm-h-prev" aria-label="Anterior">‹</button>
                <ol class="rm-h-track">${items.map(item => `
                    <li class="rm-h-item">
                        <span class="rm-h-date">${item.date}</span>
                        <span class="rm-h-dot"></span>
                        <div class="rm-h-card">${roadmapImage(item, "rm-h-image")}<h3>${item.title}</h3>${roadmapText(item)}</div>
                    </li>`).join("")}
                </ol>
                <button type="button" class="rm-h-arrow rm-h-next" aria-label="Siguiente">›</button>
            </div>`,
        setup: root => setupScrollArrows(root.querySelector(".rm-h-track"), root.querySelector(".rm-h-prev"), root.querySelector(".rm-h-next")),
    },
    pasos: {
        label: "Pasos numerados",
        build: items => `
            <ol class="rm-steps">${items.map((item, i) => `
                <li class="rm-step">
                    ${roadmapImage(item, "rm-step-image")}
                    <div class="rm-step-body">
                        <span class="rm-step-num">${String(i + 1).padStart(2, "0")}</span>
                        <span class="rm-step-date">${item.date}</span>
                        <h3>${item.title}</h3>${roadmapText(item)}
                    </div>
                </li>`).join("")}
            </ol>`,
    },
    diapositivas: {
        label: "Diapositivas",
        build: items => `
            <div class="rm-slides">
                <div class="rm-slides-nav" role="tablist">${items.map((item, i) => `
                    <button type="button" class="rm-slides-tab" role="tab" data-slide="${i}"><span class="rm-slides-dot"></span>${item.date}</button>`).join("")}
                </div>
                ${items.map((item, i) => `
                    <article class="rm-slide${hasValue(item.image) ? " has-image" : ""}" data-slide-panel="${i}" role="tabpanel">
                        ${roadmapImage(item, "rm-slide-image")}
                        <div class="rm-slide-body">
                            <span class="rm-slide-date">${item.date}</span>
                            <h3>${item.title}</h3>${roadmapText(item)}
                            <div class="rm-slide-controls">
                                <button type="button" data-slide-step="-1">‹ Anterior</button>
                                <span>${i + 1} / ${items.length}</span>
                                <button type="button" data-slide-step="1">Siguiente ›</button>
                            </div>
                        </div>
                    </article>`).join("")}
            </div>`,
        setup: (root, items) => {
            let current = 0;
            const show = i => {
                current = (i + items.length) % items.length;
                root.querySelectorAll("[data-slide]").forEach(tab => {
                    const on = Number(tab.dataset.slide) === current;
                    tab.classList.toggle("is-active", on);
                    tab.setAttribute("aria-selected", String(on));
                    if (on) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
                });
                root.querySelectorAll("[data-slide-panel]").forEach(panel => { panel.hidden = Number(panel.dataset.slidePanel) !== current; });
            };
            root.querySelectorAll("[data-slide]").forEach(tab => tab.addEventListener("click", () => show(Number(tab.dataset.slide))));
            root.querySelectorAll("[data-slide-step]").forEach(btn => btn.addEventListener("click", () => show(current + Number(btn.dataset.slideStep))));
            // First paint without scrolling the page to the nav
            root.querySelectorAll("[data-slide-panel]").forEach(panel => { panel.hidden = panel.dataset.slidePanel !== "0"; });
            root.querySelector('[data-slide="0"]')?.classList.add("is-active");
        },
    },
};

/** Title, subtitle and text of a section summary card. */
function summaryHeader(section) {
    return `
        ${hasValue(section.title) ? `<h2 class="text-shadow">${section.title}</h2>` : ""}
        ${hasValue(section.subtitle) ? `<h3>${section.subtitle}</h3>` : ""}
        ${hasValue(section.text) ? `<p>${section.text}</p>` : ""}`;
}

const ROADMAP_SUMMARY_VARIANTS = {
    boton: { label: "Texto y botón", build: (section, items, link) => summaryHeader(section) + link },
    avance: {
        label: "Avance de hitos",
        build: (section, items, link) => `
            ${summaryHeader(section)}
            <ol class="rm-preview">${items.slice(0, 4).map(item => `
                <li><span class="rm-preview-date">${item.date}</span><h4>${item.title}</h4></li>`).join("")}
            </ol>
            ${link}`,
    },
    dividido: {
        label: "Imagen y texto",
        build: (section, items, link) => {
            const images = [...new Set(items.filter(item => hasValue(item.image)).map(item => item.image))].slice(0, 3);
            return `
                <div class="rm-split${images.length ? "" : " no-image"}">
                    <div class="rm-split-text">${summaryHeader(section)}${link}</div>
                    ${images.length ? `<div class="rm-split-media">${images.map(img => `<img src="${resolveAsset(img)}" alt="" loading="lazy">`).join("")}</div>` : ""}
                </div>`;
        },
    },
};

// ============================================================
//  Secciones con página propia (fila "#<clave>" con Pagina = si): en la portada una tarjeta
//  resumen con botón; la página /sections/<clave>.html pinta su colección con `body`.
//  `demo` (solo prototipo) da contenido de ejemplo mientras el Sheet no tenga la fila.
// ============================================================

// Each entry: `body(items)` → html, or `variants` ({ key: { label, build(items), setup?(root, items) } })
// with a `fallback` layout for prod (config "<clave>_variant" picks another one). The home card can
// have its own `summaryVariants` (signature (section, items, linkHtml) → html, config
// "<clave>_portada_variant", default `summaryFallback`).
const SECTION_PAGES = {
    roadmap: {
        linkText: "Ver historia completa", variants: ROADMAP_VARIANTS, fallback: "alterna",
        summaryVariants: ROADMAP_SUMMARY_VARIANTS, summaryFallback: "boton",
    },
    team: { linkText: "Conocer al equipo", variants: TEAM_VARIANTS, fallback: "tarjetas", demo: () => window.TEAM_DEMO },
};

function getSectionPageData(key) {
    return resolveSectionData(key, SECTION_PAGES[key]?.demo?.());
}

function renderTimeline(items) {
    return `
        <div class="timeline">
            ${items.map((item, i) => `
                <div class="timeline-item ${i % 2 === 0 ? 'left' : 'right'}">
                    <div class="timeline-dot"></div>
                    <div class="timeline-date">${item.date}</div>
                    <div class="timeline-content">
                        ${item.image ? `<img src="${resolveAsset(item.image)}" alt="${item.title}" class="timeline-image">` : ""}
                        <h3>${item.title}</h3>
                        <p>${item.text}</p>
                    </div>
                </div>
            `).join('')}
        </div>`;
}

/** Initials of a name for the photo placeholder ("Ana María López" → "AL"). */
function nameInitials(name) {
    const words = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "";
    const first = words[0][0];
    const last = words.length > 1 ? words[words.length - 1][0] : "";
    return (first + last).toUpperCase();
}

/** Fills a section page's body: `cfg.body`, or the chosen layout of `cfg.variants` + its switcher. */
function renderSectionPageBody(bodyEl, slug, data, variantOverride) {
    const cfg = SECTION_PAGES[slug];
    if (!cfg.variants) {
        bodyEl.innerHTML = cfg.body(data.items);
        return;
    }
    const variantKey = variantOverride || resolveSectionVariant(slug, cfg.variants, cfg.fallback);
    bodyEl.className = `section-page-body ${slug}--${variantKey}`;
    bodyEl.innerHTML = cfg.variants[variantKey].build(data.items);
    cfg.variants[variantKey].setup?.(bodyEl, data.items);
    window.mountVariantSwitcher?.(bodyEl, {
        key: slug, variants: cfg.variants, current: variantKey,
        note: data.demo ? "contenido de ejemplo" : "",
        rerender: v => renderSectionPageBody(bodyEl, slug, data, v),
    });
}

/** Home card of a section page: header + link, or the chosen layout of `cfg.summaryVariants`. */
function renderSectionSummary(key, data, variantOverride) {
    const cfg = SECTION_PAGES[key];
    const { section, items } = data;
    const sec = document.getElementById(key) || document.createElement('section');
    sec.id = key;
    const link = `<a href="${buildDetailUrl("sections", key)}" class="section-summary-link">${cfg.linkText}</a>`;
    const switcherKey = `${key}_portada`;
    const variantKey = cfg.summaryVariants
        ? variantOverride || resolveSectionVariant(switcherKey, cfg.summaryVariants, cfg.summaryFallback) : "";
    sec.className = variantKey ? `${key}-summary--${variantKey}` : "";
    sec.innerHTML = `
        <div class="container section-summary">
            ${variantKey ? cfg.summaryVariants[variantKey].build(section, items, link) : summaryHeader(section) + link}
        </div>
    `;
    if (section.background) sec.style.backgroundColor = section.background;
    if (section.font) sec.style.color = section.font;
    if (!document.getElementById(sec.id)) document.body.append(sec);
    sec.querySelectorAll(".text-shadow").forEach(applyTextShadow);
    if (variantKey) {
        window.mountVariantSwitcher?.(sec, {
            key: switcherKey, variants: cfg.summaryVariants, current: variantKey,
            note: data.demo ? "contenido de ejemplo" : "",
            rerender: v => renderSectionSummary(key, data, v),
        });
    }
}

function renderSections() {
    
    renderMenu();
    
    const heroData = database.sections.find(s => s.id === "#hero");
    if (heroData) renderHero(heroData);

    renderTopics();

    const where = database.sections.find(s => s.id === "#where");
    if (where) renderWhere(where);

    const aboutData = database.sections.find(s => s.id === "#about");
    if (aboutData) renderAbout(aboutData);

    const servicesData = database.sections.find(s => s.id === "#services");
    if (servicesData) renderServices(servicesData);

    const portfolio = database.sections.find(s => s.id === "#portfolio");
    if (portfolio && database.predators) renderPredators(portfolio);

    const projects = database.sections.find(s => s.id === "#projects");
    if (projects) renderProjects(projects);

    const idi = database.sections.find(s => s.id === "#i+d+i");
    if (idi) renderIdi(idi);

    for (const [key, cfg] of Object.entries(SECTION_PAGES)) {
        const data = getSectionPageData(key);
        if (data && data.section.page) renderSectionSummary(key, data);
    }

    const contactData = database.sections.find(s => s.id === "#contact");
    if (contactData) renderContact(contactData);

    const footer = database.sections.find(s => s.id === "#footer");
    if (footer && database.footer) renderFooter(footer);

    document.querySelectorAll(".text-shadow").forEach(item => {
        applyTextShadow(item);
    });

    renderModal();
}

function isEnabled(dateStr, filterFutureDates = false){
    if (!dateStr || dateStr == "") return false;
    var enabled = true;
    if(filterFutureDates == true){
        const activationDate = new Date(dateStr.split('/').reverse().join('-'));
        enabled = activationDate <= new Date();
    }
    return enabled;
};

function debug(data){
    console.log("database:", data);
    document.body.innerHTML = `
        <pre id="debug"></pre>
    `;
    document.getElementById("debug").textContent = JSON.stringify(data, null, 2);
}

function cleanAppData() {
  const original = window.appData;
  if (!original) return null;
  const result = {};
  for (const key in original) {
    if (Object.prototype.hasOwnProperty.call(original, key)) {
      const value = original[key];
      if (Array.isArray(value)) {
        result[key] = value
          .filter(item => {
            return !item.hasOwnProperty('enabled') || isEnabled(item.enabled, true);
          })
          .map(item => ({ ...item }));
      } else {
        result[key] = value;
      }
    }
  }

  return result;
}

function waitForAppDataAndDOM({ timeout = 10000, interval = 20 } = {}) {
    return new Promise((resolve, reject) => {
        const start = Date.now();
        function check() {
            if (document.body && window.appData !== undefined && window.appData !== null) {
                return resolve(window.appData);
            }

            if (Date.now() - start > timeout) {
                return reject(new Error("Timeout esperando DOM o database"));
            }

            setTimeout(check, interval);
        }
        check();
    });
}

// ============================================================
//  Entorno y enlaces
// ============================================================

/**
 * Devuelve "?gid=..." si estamos en entorno prototipo, "" en producción.
 * Úsalo para construir enlaces que deben mantener el entorno.
 */
function getGidSuffix() {
    const params = new URLSearchParams(window.location.search);
    const gid = params.get("gid");
    return gid ? `?gid=${encodeURIComponent(gid)}` : "";
}

/**
 * Devuelve la ruta base relativa hasta la raíz del sitio.
 * - En el index (/, /index.html)  -> "./"
 * - En una página secundaria (/predators/foo.html) -> "../"
 * Esto permite que los mismos assets/scripts se referencien bien
 * desde cualquier profundidad.
 */
function getBasePath() {
    const depth = window.location.pathname
        .split("/")
        .filter(Boolean)
        .filter(p => !p.endsWith(".html")).length;
    return depth === 0 ? "./" : "../".repeat(depth);
}

/**
 * Construye un enlace a una página de detalle, propagando el ?gid=...
 * si procede. Ejemplo: buildDetailUrl("predators", "anthocoris-nemoralis")
 *   -> "./predators/anthocoris-nemoralis.html?gid=XXXX"
 */
function buildDetailUrl(collection, slug) {
    return `${getBasePath()}${collection}/${slug}.html${getGidSuffix()}`;
}

/**
 * Resuelve la ruta de un asset (imagen, fondo...) proveniente de los datos.
 *  - URL absoluta (http://, https://, //...)  -> tal cual
 *  - Absoluta al dominio (/foo.png)            -> tal cual
 *  - Data URI (data:...)                       -> tal cual
 *  - Relativa (assets/..., ./assets/...)       -> prefijada con getBasePath()
 * Así funciona igual desde la home y desde /collection/slug.html.
 */
function resolveAsset(path) {
    if (!path) return "";
    const p = String(path).trim();
    if (
        /^(https?:)?\/\//i.test(p) ||   // http://, https://, //
        p.startsWith("/") ||             // /ruta-absoluta
        p.startsWith("data:")            // data URI
    ) {
        return p;
    }
    // relativa: quita "./" inicial si existe y antepone la base
    return `${getBasePath()}${p.replace(/^\.\//, "")}`;
}

// ============================================================
//  Detección de página actual
// ============================================================

/**
 * Analiza la URL y devuelve:
 *  - { type: "index" }                         si es la home
 *  - { type: "detail", collection, slug }      si es una página de detalle
 */
function detectPage() {
    const path = window.location.pathname;
    // Buscamos patrón /<collection>/<slug>.html
    const match = path.match(/\/([^/]+)\/([^/]+)\.html?$/i);
    if (match) {
        const collection = match[1].toLowerCase();
        const slug = match[2].toLowerCase();
        // Sólo consideramos detalle las colecciones conocidas
        const known = ["predators", "services", "projects", "idi", "sections"];
        if (known.includes(collection)) {
            return { type: "detail", collection, slug };
        }
    }
    return { type: "index" };
}

// ============================================================
//  Render de páginas de detalle
// ============================================================

function slugify(text) {
    return (text || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");
}

function findDetailItem(collection, slug) {
    const items = database[collection];
    if (!Array.isArray(items)) return null;
    return items.find(item => {
        // Fuente de verdad: item.id (calculado al parsear los datos).
        // Fallback al slug del name/title para compatibilidad con
        // database.js antiguos que todavía no tengan el campo id.
        if (item.id) return item.id === slug;
        const key = item.name || item.title || "";
        return slugify(key) === slug;
    }) || null;
}

function renderDetailPage(collection, slug) {
    if (!document.querySelector('link[data-detail-css]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = `${getBasePath()}item.css`;
        link.setAttribute("data-detail-css", "");
        document.head.appendChild(link);
    }
    renderMenu();
    const item = findDetailItem(collection, slug);
    const main = document.createElement("section");
    main.id = "detail";
    main.role = "main";
    main.classList.add("detail-page");
    if (!item) {
        main.innerHTML = `
            <div class="container">
                <h2>Contenido no encontrado</h2>
                <p>No se ha encontrado información para <code>${collection}/${slug}</code>.</p>
                <p><a href="${getBasePath()}${getGidSuffix()}" class="nolink">🠈 Volver al inicio</a></p>
            </div>
        `;
        document.body.appendChild(main);
        return;
    }
    const title = item.name || item.title || "";
    const subtitle = item.state || item.subtitle || "";
    const content = item.content || "";
    const image = resolveAsset(item.image);
    document.title = `${title} · Insectaria`;
    main.innerHTML = `
        <div class="container">
            <a href="${getBasePath()}${getGidSuffix()}" class="nolink back-link">🠈 Volver</a>
            ${image ? `<div class="detail-image"><img src="${image}" alt="${title}"></div>` : ""}
            <h1 class="text-shadow"><i>${title}</i></h1>
            ${subtitle ? `<h2>${subtitle}</h2>` : ""}
            <div class="detail-content">${renderParagraphs(content)}</div>
        </div>
    `;
    document.body.appendChild(main);
    const footerData = database.sections?.find(s => s.id === "#footer");
    if (footerData && database.footer) renderFooter(footerData);
    renderModal();
    document.querySelectorAll(".text-shadow").forEach(item => {
        applyTextShadow(item);
    });
}

function renderSectionDetailPage(slug) {
    renderMenu();
    const cfg = SECTION_PAGES[slug];
    const data = cfg ? getSectionPageData(slug) : null;
    const main = document.createElement("section");
    main.id = "section-detail";
    main.role = "main";
    if (!data) {
        main.innerHTML = `
            <div class="container">
                <h2>Contenido no encontrado</h2>
                <p>No se ha encontrado la sección <code>${slug}</code>.</p>
                <p><a href="${getBasePath()}${getGidSuffix()}" class="nolink">🠈 Volver al inicio</a></p>
            </div>
        `;
        document.body.appendChild(main);
        return;
    }
    const { section, items } = data;
    document.title = hasValue(section.title) ? `${section.title} · Insectaria` : "Insectaria";
    main.classList.add(`section-page-${slug}`);
    main.style.background = section.background || "";
    main.style.color = section.font || "";
    main.classList.add("detail-page");
    main.innerHTML = `
        <div class="container">
            <a href="${getBasePath()}${getGidSuffix()}" class="back-link">🠈 Volver</a>
            ${hasValue(section.title) ? `<h1 class="text-shadow">${section.title}</h1>` : ""}
            ${hasValue(section.subtitle) ? `<h2>${section.subtitle}</h2>` : ""}
            ${hasValue(section.text) ? `<p>${section.text}</p>` : ""}
            <div class="section-page-body"></div>
        </div>
    `;
    document.body.appendChild(main);
    renderSectionPageBody(main.querySelector(".section-page-body"), slug, data);
    const footerData = database.sections?.find(s => s.id === "#footer");
    if (footerData && database.footer) renderFooter(footerData);
    renderModal();
    document.querySelectorAll(".text-shadow").forEach(item => {
        applyTextShadow(item);
    });
}

// ============================================================
//  Carga principal
// ============================================================

async function load() {
    try{
        // 404 redirect recovery (GitHub Pages SPA support)
        let pendingDetail = null;
        const savedUrl = sessionStorage.getItem("insectaria_404");
        if (savedUrl) {
            sessionStorage.removeItem("insectaria_404");
            try {
                const url = new URL(savedUrl);
                const match = url.pathname.match(/\/([^/]+)\/([^/]+)\.html?$/i);
                if (match) {
                    const collection = match[1].toLowerCase();
                    const slug = match[2].toLowerCase();
                    const known = ["predators", "services", "projects", "idi", "sections"];
                    const hasGid = url.search && url.search.includes("gid=");
                    if (known.includes(collection) && hasGid) {
                        pendingDetail = { collection, slug, href: url.pathname + url.search };
                    }
                }
            } catch (_) {}
        }

        const rawQuery = pendingDetail
            ? pendingDetail.href.includes("?")
                ? pendingDetail.href.slice(pendingDetail.href.indexOf("?"))
                : ""
            : window.location.search;
        const gid = new URLSearchParams(rawQuery).get("gid");
        const script = document.createElement("script");
        if (gid) {
            window.APP_GID = gid;
            script.src = `${getBasePath()}prototype.js`;
        } else {
            script.src = `${getBasePath()}database.js`;
             /*
            document.addEventListener('contextmenu', function(e) {
                e.preventDefault();
            });
            document.addEventListener('selectstart', function(e) {
                e.preventDefault();
            });
            document.addEventListener('dragstart', function(e) {
                e.preventDefault();
            });
            */
        }
        document.head.appendChild(script);
        await waitForAppDataAndDOM();
        window.database = cleanAppData();
        //debug(window.database);

        if (pendingDetail) {
            window.history.replaceState(
                { type: "detail", collection: pendingDetail.collection, slug: pendingDetail.slug },
                "",
                pendingDetail.href
            );
            if (pendingDetail.collection === "sections") {
                renderSectionDetailPage(pendingDetail.slug);
            } else {
                renderDetailPage(pendingDetail.collection, pendingDetail.slug);
            }
            return;
        }

        const page = detectPage();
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
    }catch(err){
        console.error(err);
        document.body.innerHTML = `<div style="text-align:center;"><h2>Error al cargar datos, vuelve más tarde.</h2><h3>info@insectaria.com</h3></div>`;
    }
}

load();