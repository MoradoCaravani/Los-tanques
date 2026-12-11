/* =========================================================
   LOS TANQUES GRILL'S — Lógica del menú público
   ---------------------------------------------------------
   - Si config.js tiene las claves de Supabase, lee los datos
     de la base de datos (solo con la anon key).
   - Si están vacías, usa los DATOS DE PRUEBA de abajo
     (modo demo) para ver cómo se ve la página.
   - Carrito: se guarda en el navegador del cliente y el
     pedido se envía por WhatsApp al número de domicilios.
   ========================================================= */

(function () {
  "use strict";

  /* Si un enlace de "recuperar contraseña" de Supabase cae en la página
     principal (pasa cuando Supabase usa la Site URL), se reenvía al
     login del panel conservando los datos del enlace. */
  if (/(type=recovery|error_code=|access_token=)/.test(location.hash) || /[?&]code=/.test(location.search)) {
    location.replace("admin/index.html" + location.search + location.hash);
    return;
  }

  /* ---------------------------------------------------------
     DATOS DE PRUEBA (solo para el modo demo)
     Tomados del menú físico del local.
     --------------------------------------------------------- */
  const DEMO = {
    ajustes: {
      nombre_restaurante: "Los Tanques Grill's",
      eslogan: "Hamburguesas con carácter",
      telefono: "",
      whatsapp: "3123810565",                  // WhatsApp de domicilios
      direccion: "Cl. 32, Girardot, Cundinamarca",
      horario: "Horario por confirmar",        // ← reemplazar por el real
      instagram: "lostanques.co",
      facebook: "",                            // ← poner el link de la página de Facebook
      logo_url: "",
      historia:
        "Los Tanques nació de una idea sencilla: hacer hamburguesas de verdad, a la parrilla, con ingredientes generosos y sin complicaciones.\n\n" +
        "Lo que empezó como un antojo entre amigos hoy es un punto de encuentro del barrio: luces encendidas, banderines amarillos, buena música y el olor a parrilla que se siente desde la calle.\n\n" +
        "Cada hamburguesa se arma al momento, desde la Big Baby hasta la Big Mama, y en nuestro menú deluxe trabajamos con carne Angus y pan brioche. Ven con tu parche o pide a domicilio: aquí siempre hay una mesa para ti."
    },
    categorias: [
      { id: 1, nombre: "Menú Deluxe", orden: 1, activo: true },
      { id: 2, nombre: "Hamburguesas", orden: 2, activo: true },
      { id: 3, nombre: "Especiales", orden: 3, activo: true },
      { id: 4, nombre: "Bebidas", orden: 4, activo: true },
      { id: 5, nombre: "Adicionales", orden: 5, activo: true }
    ],
    productos: [
      // Menú Deluxe (carne Angus, pan brioche) — tienen precio sencilla y doble
      p(101, 1, "Clásica Deluxe", "Los sabores tradicionales de una buena hamburguesa: pan brioche, carne Angus, queso cheddar, tocineta y vegetales frescos.", 26000, { precio_doble: 36000, destacado: true }),
      p(102, 1, "Onion Deluxe", "Un sabor único: cebolla crujiente, salsa BBQ, tocineta ahumada, queso cheddar y nuestro aderezo de la casa, en pan brioche con carne Angus.", 26000, { precio_doble: 36000, destacado: true }),
      p(103, 1, "Sweet Deluxe", "Inspirada en los sabores dulces: mermelada de panela y miel con cebolla y tocineta, carne Angus, queso cheddar, pan brioche y un ingrediente secreto.", 26000, { precio_doble: 36000 }),
      p(104, 1, "Cheese Burger", "Para los que aman lo dulce, salado y ahumado: pan brioche, carne Angus, cebolla caramelizada, tocineta ahumada y aderezo.", 26000, { precio_doble: 36000 }),
      p(105, 1, "Spicy Honey", "Dulce y picante a la vez, con queso asado, tocineta y aderezo, en nuestro pan brioche casero.", 26000, { precio_doble: 36000, destacado: true }),

      // Hamburguesas
      p(201, 2, "Big Baby", "Pan, carne, queso y vegetales.", 12000),
      p(202, 2, "Clásica", "Pan, carne, queso, tocineta y vegetales.", 14000),
      p(203, 2, "Chicken", "Pan, pollo casero o apanado, queso, tocineta y vegetales.", 16000),
      p(204, 2, "Bacon", "Pan, carne, queso, triple tocineta y vegetales.", 18000),
      p(205, 2, "Bacon Cheese", "Pan, carne, queso, tocineta y vegetales, gratinada con chips de tocineta.", 18000),
      p(206, 2, "Horny", "Pan, carne, queso, tocineta, aros de cebolla, pepinillos y vegetales.", 18000),
      p(207, 2, "Campestre", "Pan, carne, queso, tocineta, cebolla campesina y huevo frito.", 18000),
      p(208, 2, "Shelby", "Pan, doble carne, doble queso, doble tocineta y vegetales.", 24000),
      p(209, 2, "Tanque", "La de la casa: pan, doble carne, doble queso, doble tocineta, chorizo y vegetales.", 28000, { destacado: true }),
      p(210, 2, "Big Mama", "Pan, triple carne, triple queso, triple tocineta, aderezo piña-ajo y vegetales.", 32000, { destacado: true }),

      // Especiales
      p(301, 3, "Perro Americano", "Pan, salchicha, queso y cebolla.", 12000),
      p(302, 3, "Papas Cargadas", "Papas, carne, chorizo o salchicha, plátano, queso, chips de tocineta y maíz.", 32000),
      p(303, 3, "Manny Fries", "Papas, chorizo o salchicha, piña, queso campesino y chips de tocineta.", 22000),
      p(304, 3, "Manny Snacks", "1 libra aprox. de pechuga de pollo apanado, acompañada de papa.", 28000),
      p(305, 3, "Papas Cheese Bacon", "Papa francesa, queso cheddar y chips de tocineta.", 14000),
      p(306, 3, "Papotas", "Papas, carne, chorizo, salchicha, maduro, queso campesino, queso doble crema, maíz y chips de tocineta. ¡Para compartir!", 48000, { destacado: true }),
      p(307, 3, "Alitas", "10 piezas: 5 muslos y 5 alitas, acompañadas de papa.", 26000),
      p(308, 3, "Costillas", "1 libra aprox. de costilla, acompañada de papa.", 28000),
      p(309, 3, "Mazorcada", "Carne, chorizo y maíz tierno con papitas gratinadas.", 22000),

      // Bebidas
      p(401, 4, "Agua", "", 4000),
      p(402, 4, "Gaseosa personal", "", 4000),
      p(403, 4, "Limonada", "Natural.", 6000),
      p(404, 4, "Cerezada", "Limonada de cereza.", 8000, { disponible: false }),
      p(405, 4, "Yerbabuena", "Limonada de yerbabuena.", 8000),
      p(406, 4, "Maracuyá", "Jugo de maracuyá.", 8000),
      p(407, 4, "Malteada", "Cremosa y bien fría.", 14000),

      // Adicionales
      p(501, 5, "Papa francesa", "", 6000),
      p(502, 5, "Aros de cebolla", "", 10000),
      p(503, 5, "Papa criolla", "", 6000),
      p(504, 5, "Yucas", "", 8000),
      p(505, 5, "Queso mozzarella", "", 4000),
      p(506, 5, "Queso cheddar", "", 6000),
      p(507, 5, "Chorizo", "", 6000),
      p(508, 5, "Salchicha", "", 6000),
      p(509, 5, "Tocineta", "", 4000),
      p(510, 5, "Carne res", "", 8000),
      p(511, 5, "Carne Angus", "", 12000),
      p(512, 5, "Pepinillos", "", 2000),
      p(513, 5, "Jalapeños", "", 2000)
    ]
  };

  /** Crea un producto de prueba con la misma forma que la tabla "productos". */
  function p(id, categoria_id, nombre, descripcion, precio, extra) {
    return Object.assign({
      id, categoria_id, nombre, descripcion, precio, precio_doble: null,
      imagen_url: "", disponible: true, destacado: false, orden: id
    }, extra || {});
  }

  /* ---------------------------------------------------------
     DIBUJOS NEÓN para productos sin foto (según la categoría)
     --------------------------------------------------------- */
  const ICONOS = {
    hamburguesa: '<svg viewBox="0 0 64 48"><path d="M8 24 C8 10 20 4 32 4 C44 4 56 10 56 24 Z"/><path d="M20 12h.01M30 9h.01M40 12h.01M26 16h.01M36 16h.01"/><path d="M6 30 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0"/><path d="M8 34 h48 v4 a6 6 0 0 1 -6 6 h-36 a6 6 0 0 1 -6 -6 Z"/></svg>',
    deluxe: '<svg viewBox="0 0 64 56"><path d="M22 12 l4 -8 l6 6 l6 -6 l4 8 Z"/><path d="M8 32 C8 18 20 14 32 14 C44 14 56 18 56 32 Z"/><path d="M6 38 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0 q4 -5 8 0 q4 5 8 0"/><path d="M8 42 h48 v4 a6 6 0 0 1 -6 6 h-36 a6 6 0 0 1 -6 -6 Z"/></svg>',
    papas: '<svg viewBox="0 0 64 64"><path d="M16 26 l4 32 h24 l4 -32 Z"/><path d="M22 26 v-18 M28 26 v-22 M34 26 v-19 M40 26 v-21 M46 26 v-14 M18 26 v-12"/><path d="M24 40 a8 6 0 0 0 16 0"/></svg>',
    bebida: '<svg viewBox="0 0 64 64"><path d="M18 16 h28 l-4 44 h-20 Z"/><path d="M34 16 l6 -12 h8"/><path d="M19 26 h26"/><path d="M26 36h.01M36 42h.01M30 50h.01"/></svg>',
    adicional: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24"/><path d="M32 20 v24 M20 32 h24"/></svg>'
  };

  function iconoPara(nombreCategoria) {
    const n = normalizar(nombreCategoria);
    if (n.includes("deluxe")) return ICONOS.deluxe;
    if (n.includes("bebida") || n.includes("jugo") || n.includes("malteada") || n.includes("cerveza")) return ICONOS.bebida;
    if (n.includes("adicional") || n.includes("extra")) return ICONOS.adicional;
    if (n.includes("especial") || n.includes("papa") || n.includes("entrada")) return ICONOS.papas;
    return ICONOS.hamburguesa;
  }

  /* ---------------------------------------------------------
     UTILIDADES
     --------------------------------------------------------- */

  /** Escapa texto antes de pintarlo en el HTML (evita XSS). */
  function escapar(texto) {
    return String(texto == null ? "" : texto)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /** Solo deja pasar URLs http(s). */
  function urlSegura(url) {
    if (!url || !String(url).trim()) return "";
    try {
      const u = new URL(url, location.href);
      return (u.protocol === "https:" || u.protocol === "http:") ? u.href : "";
    } catch (e) { return ""; }
  }

  /** 25000 → "$25.000" */
  function formatoPrecio(valor) {
    const n = Math.round(Number(valor) || 0);
    return "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  /** Quita tildes y pasa a minúsculas para buscar sin importar acentos. */
  function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  /** Número de WhatsApp en formato internacional (agrega 57 si es un celular colombiano de 10 dígitos). */
  function numeroWhatsapp(numero) {
    let n = String(numero || "").replace(/\D/g, "");
    if (n.length === 10 && n.charAt(0) === "3") n = "57" + n;
    return n;
  }

  /* Se usa api.whatsapp.com/send y no wa.me: wa.me hace una redirección
     que en algunos celulares daña los emojis y los muestra como "�". */
  function enlaceWhatsapp(numero, mensaje) {
    const n = numeroWhatsapp(numero);
    if (!n) return "";
    return "https://api.whatsapp.com/send?phone=" + n + (mensaje ? "&text=" + encodeURIComponent(mensaje) : "");
  }

  /** 3123810565 → "312 381 0565" */
  function numeroBonito(numero) {
    const n = String(numero || "").replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "");
    return n.length === 10 ? n.slice(0, 3) + " " + n.slice(3, 6) + " " + n.slice(6) : n;
  }

  function enlaceInstagram(usuario) {
    const u = String(usuario || "").trim().replace(/^@/, "")
      .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "");
    return u ? { url: "https://www.instagram.com/" + encodeURIComponent(u) + "/", usuario: "@" + u } : null;
  }

  const $ = (sel) => document.querySelector(sel);

  /* ---------------------------------------------------------
     ESTADO
     --------------------------------------------------------- */
  let datos = { ajustes: {}, categorias: [], productos: [] };
  let carrito = [];                 // [{ clave, id, tamano, cantidad, comentario }]
  let productoAbierto = null;       // producto mostrado en el modal
  let cantidadModal = 1;
  let observadorSecciones = null;
  let observadorRevelar = null;

  const CLAVE_CARRITO = "lostanques_carrito";
  const CLAVE_CLIENTE = "lostanques_cliente";

  /* ---------------------------------------------------------
     CARGA DE DATOS
     --------------------------------------------------------- */
  function hayConfiguracion() {
    return typeof SUPABASE_URL === "string" && SUPABASE_URL.trim() !== "" &&
           typeof SUPABASE_ANON_KEY === "string" && SUPABASE_ANON_KEY.trim() !== "";
  }

  function conTiempoLimite(promesa, ms) {
    return Promise.race([
      promesa,
      new Promise((_, rechazar) => setTimeout(() => rechazar(new Error("Tiempo de espera agotado")), ms))
    ]);
  }

  async function cargarDesdeSupabase() {
    if (!window.supabase || !window.supabase.createClient) throw new Error("No se pudo cargar Supabase");
    const cliente = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });

    const [cat, prod, aj] = await conTiempoLimite(Promise.all([
      cliente.from("categorias").select("id, nombre, orden").eq("activo", true).order("orden").order("nombre"),
      cliente.from("productos").select("id, categoria_id, nombre, descripcion, precio, precio_doble, imagen_url, disponible, destacado, orden").eq("activo", true).order("orden").order("nombre"),
      cliente.from("ajustes").select("*").limit(1).maybeSingle()
    ]), 12000);

    if (cat.error) throw cat.error;
    if (prod.error) throw prod.error;
    return {
      categorias: cat.data || [],
      productos: prod.data || [],
      ajustes: (aj && !aj.error && aj.data) ? aj.data : {}
    };
  }

  async function cargar() {
    mostrarEstado("cargando");
    try {
      if (hayConfiguracion()) {
        datos = await cargarDesdeSupabase();
      } else {
        console.info("[Menú] Modo demo: config.js no tiene claves de Supabase.");
        datos = JSON.parse(JSON.stringify(DEMO));
        await new Promise((r) => setTimeout(r, 250));
      }
      // Solo productos de categorías activas
      const idsActivas = new Set(datos.categorias.map((c) => c.id));
      datos.productos = datos.productos.filter((x) => idsActivas.has(x.categoria_id));

      pintarAjustes(datos.ajustes);
      pintarDestacados();
      pintarMenu();
      leerCarrito();
      mostrarEstado(null);
    } catch (err) {
      console.error("[Menú] Error al cargar:", err);
      mostrarEstado("error");
    }
  }

  function mostrarEstado(cual) {
    $("#cargando").hidden = cual !== "cargando";
    $("#error").hidden = cual !== "error";
    $("#listaMenu").hidden = cual === "cargando" || cual === "error";
    $("#barra").hidden = cual === "error";
  }

  /* ---------------------------------------------------------
     AJUSTES: nombre, eslogan, historia, contacto y redes
     --------------------------------------------------------- */
  function pintarAjustes(a) {
    a = a || {};
    const nombre = a.nombre_restaurante || "Los Tanques";

    $("#topbarNombre").textContent = nombre.replace(/\s*grill'?s?$/i, "");
    $("#pieNombre").textContent = nombre;
    $("#anio").textContent = new Date().getFullYear();
    document.title = nombre + " | Menú y domicilios";

    $("#eslogan").textContent = a.eslogan || "";
    $("#eslogan").hidden = !a.eslogan;

    // Logo subido desde el panel (si no hay, se usa el de la carpeta img/)
    const logo = urlSegura(a.logo_url);
    if (logo) {
      document.querySelectorAll(".topbar__logo, .hero__logo img, .pie__logo").forEach((img) => {
        const pic = img.closest("picture");
        if (pic) pic.querySelectorAll("source").forEach((s) => s.remove());
        img.src = logo;
      });
    }

    // Foto de la historia subida desde el panel (si no hay, queda la foto del local)
    const fotoHistoria = urlSegura(a.foto_historia);
    if (fotoHistoria) {
      const img = document.querySelector(".historia__foto img");
      const pic = img.closest("picture");
      if (pic) pic.querySelectorAll("source").forEach((s) => s.remove());
      img.src = fotoHistoria;
      img.alt = "Foto de " + nombre;
    }

    // Historia: cada párrafo separado por una línea en blanco
    const parrafos = String(a.historia || "").split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
    const cont = $("#textoHistoria");
    cont.innerHTML = "";
    parrafos.forEach((t) => {
      const el = document.createElement("p");
      el.textContent = t;
      cont.appendChild(el);
    });
    $("#historia").hidden = parrafos.length === 0;

    // WhatsApp de domicilios
    const wa = enlaceWhatsapp(a.whatsapp, "¡Hola " + nombre + "! Quiero hacer un pedido 🍔");
    [$("#heroWhatsapp"), $("#whatsappFlotante"), $("#redWhatsapp")].forEach((el) => {
      el.hidden = !wa;
      if (wa) el.href = wa;
    });
    $("#redWhatsappTexto").textContent = numeroBonito(a.whatsapp);

    // Instagram
    const ig = enlaceInstagram(a.instagram);
    $("#redInstagram").hidden = !ig;
    if (ig) {
      $("#redInstagram").href = ig.url;
      $("#redInstagramTexto").textContent = ig.usuario;
    }

    // TikTok
    const tt = String(a.tiktok || "").trim().replace(/^@/, "")
      .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "").replace(/[/?#].*$/, "");
    $("#redTiktok").hidden = !tt;
    if (tt) {
      $("#redTiktok").href = "https://www.tiktok.com/@" + encodeURIComponent(tt);
      $("#redTiktokTexto").textContent = "@" + tt;
    }

    // Facebook
    const fb = urlSegura(a.facebook);
    $("#redFacebook").hidden = !fb;
    if (fb) $("#redFacebook").href = fb;

    datoInfo("#infoDireccion", a.direccion);
    datoInfo("#infoHorario", a.horario);

    // Cómo llegar: enlace a Google Maps y mapa incrustado
    const consulta = a.direccion ? nombre.replace(/\s*grill'?s?$/i, "") + ", " + a.direccion : "";
    $("#mapa").hidden = !consulta;
    if (consulta) {
      const urlMaps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(consulta);
      $("#infoDireccion").href = urlMaps;
      $("#mapaBoton").href = urlMaps;
      $("#mapaIframe").src = "https://maps.google.com/maps?q=" + encodeURIComponent(consulta) + "&z=16&output=embed";
    }
  }

  function datoInfo(selector, valor) {
    const el = $(selector);
    el.hidden = !valor;
    el.querySelector("small").textContent = valor || "";
  }

  /* ---------------------------------------------------------
     DESTACADOS (carrusel)
     --------------------------------------------------------- */
  function pintarDestacados() {
    const lista = datos.productos
      .filter((x) => x.destacado && x.disponible)
      .sort((a, b) => (a.orden - b.orden));
    $("#destacados").hidden = lista.length === 0;
    if (!lista.length) return;

    $("#pistaDestacados").innerHTML = lista.map((pr) => {
      const cat = categoriaDe(pr);
      return (
        '<article class="destacado" data-id="' + escapar(pr.id) + '">' +
          '<div class="media">' +
            '<div class="insignias"><span class="insignia insignia--destacado">★ Destacado</span></div>' +
            mediaHtml(pr, cat) +
          "</div>" +
          '<div class="destacado__cuerpo">' +
            '<h3 class="destacado__nombre">' + escapar(pr.nombre) + "</h3>" +
            (pr.descripcion ? '<p class="destacado__desc">' + escapar(pr.descripcion) + "</p>" : "") +
            '<div class="destacado__pie">' +
              '<span class="destacado__precio">' + formatoPrecio(pr.precio) + "</span>" +
              '<button type="button" class="btn-mas" style="position:static" data-agregar="' + escapar(pr.id) + '" aria-label="Agregar ' + escapar(pr.nombre) + ' al pedido">+</button>' +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    activarImagenes($("#pistaDestacados"));
  }

  document.querySelectorAll(".carrusel__flecha").forEach((b) => {
    b.addEventListener("click", () => {
      const pista = $("#pistaDestacados");
      pista.scrollBy({ left: Number(b.dataset.dir) * pista.clientWidth * 0.8, behavior: "smooth" });
    });
  });

  /* ---------------------------------------------------------
     MENÚ POR CATEGORÍAS
     --------------------------------------------------------- */
  function categoriaDe(pr) {
    return datos.categorias.find((c) => c.id === pr.categoria_id) || { nombre: "" };
  }

  function mediaHtml(pr, cat) {
    const img = urlSegura(pr.imagen_url);
    return img
      ? '<img src="' + escapar(img) + '" alt="' + escapar(pr.nombre) + '" loading="lazy" decoding="async" width="400" height="300">'
      : '<div class="sin-foto" aria-hidden="true">' + iconoPara(cat.nombre) + "</div>";
  }

  function pintarMenu() {
    const contenedor = $("#listaMenu");
    const chips = $("#chips");
    const cats = [...datos.categorias].sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre));

    let htmlMenu = "";
    let htmlChips = "";

    cats.forEach((cat) => {
      const productos = datos.productos
        .filter((pr) => pr.categoria_id === cat.id)
        .sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre));
      if (!productos.length) return;

      const idSeccion = "cat-" + cat.id;
      htmlChips += '<button type="button" class="chip" role="tab" data-destino="' + idSeccion + '">' + escapar(cat.nombre) + "</button>";
      htmlMenu +=
        '<section class="seccion" id="' + idSeccion + '">' +
          '<h3 class="seccion__titulo">' + escapar(cat.nombre) + "</h3>" +
          '<div class="grid">' + productos.map((pr) => tarjeta(pr, cat)).join("") + "</div>" +
        "</section>";
    });

    if (!htmlMenu) {
      contenedor.innerHTML = '<div class="estado"><p class="estado__emoji">🍔</p><h3>Menú en preparación</h3><p>Pronto verás aquí nuestros platos.</p></div>';
      chips.innerHTML = "";
      return;
    }

    contenedor.innerHTML = htmlMenu;
    chips.innerHTML = htmlChips;

    activarImagenes(contenedor);
    activarScrollSpy();
    activarRevelar();
  }

  function tarjeta(pr, cat) {
    const agotado = !pr.disponible;
    const textoBusqueda = normalizar(pr.nombre + " " + (pr.descripcion || "") + " " + cat.nombre);
    const tieneDoble = Number(pr.precio_doble) > 0;

    return (
      '<article class="tarjeta revelar' + (agotado ? " tarjeta--agotado" : "") + '" data-id="' + escapar(pr.id) + '" data-buscar="' + escapar(textoBusqueda) + '">' +
        '<button type="button" class="tarjeta__abrir" aria-label="Ver ' + escapar(pr.nombre) + '">' +
          '<div class="media">' + insignias(pr, true) + mediaHtml(pr, cat) + "</div>" +
          '<div class="tarjeta__cuerpo">' +
            '<h4 class="tarjeta__nombre">' + escapar(pr.nombre) + "</h4>" +
            (pr.descripcion ? '<p class="tarjeta__desc">' + escapar(pr.descripcion) + "</p>" : "") +
            '<p class="tarjeta__precio">' + (tieneDoble ? "<small>Desde</small>" : "") + formatoPrecio(pr.precio) + "</p>" +
          "</div>" +
        "</button>" +
        '<button type="button" class="btn-mas" data-agregar="' + escapar(pr.id) + '"' + (agotado ? " disabled" : "") +
          ' aria-label="Agregar ' + escapar(pr.nombre) + ' al pedido">+</button>' +
      "</article>"
    );
  }

  function insignias(pr, envolver) {
    let html = "";
    if (pr.destacado) html += '<span class="insignia insignia--destacado">★ Destacado</span>';
    if (!pr.disponible) html += '<span class="insignia insignia--agotado">Agotado</span>';
    if (!html) return "";
    return envolver ? '<div class="insignias">' + html + "</div>" : html;
  }

  /** Fundido al cargar la foto y reemplazo por dibujo si falla. */
  function activarImagenes(raiz) {
    raiz.querySelectorAll(".media img").forEach((img) => {
      if (img.complete && img.naturalWidth) img.classList.add("cargada");
      img.addEventListener("load", () => img.classList.add("cargada"));
      img.addEventListener("error", () => {
        const id = img.closest("[data-id]").dataset.id;
        const pr = datos.productos.find((x) => String(x.id) === id);
        const div = document.createElement("div");
        div.className = "sin-foto";
        div.innerHTML = iconoPara(pr ? categoriaDe(pr).nombre : "");
        img.replaceWith(div);
      });
    });
  }

  /* ---------------------------------------------------------
     ANIMACIONES AL HACER SCROLL
     --------------------------------------------------------- */
  function activarRevelar() {
    const elementos = document.querySelectorAll(".revelar:not(.visible)");
    if (!("IntersectionObserver" in window)) {
      elementos.forEach((el) => el.classList.add("visible"));
      return;
    }
    if (!observadorRevelar) {
      observadorRevelar = new IntersectionObserver((entradas) => {
        entradas.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            observadorRevelar.unobserve(e.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px" });
    }
    elementos.forEach((el, i) => {
      el.style.transitionDelay = (i % 4) * 60 + "ms";
      observadorRevelar.observe(el);
    });
  }

  function activarScrollSpy() {
    if (observadorSecciones) observadorSecciones.disconnect();
    if (!("IntersectionObserver" in window)) return;
    observadorSecciones = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => { if (e.isIntersecting) marcarChip(e.target.id); });
    }, { rootMargin: "-200px 0px -55% 0px" });
    document.querySelectorAll(".seccion").forEach((s) => observadorSecciones.observe(s));
  }

  function marcarChip(idSeccion) {
    document.querySelectorAll(".chip").forEach((c) => {
      const activo = c.dataset.destino === idSeccion;
      c.classList.toggle("activo", activo);
      c.setAttribute("aria-selected", activo ? "true" : "false");
      if (activo) {
        const fila = c.parentElement;
        fila.scrollTo({ left: c.offsetLeft - fila.clientWidth / 2 + c.clientWidth / 2, behavior: "smooth" });
      }
    });
  }

  $("#chips").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    if ($("#buscar").value) limpiarBusqueda();
    const destino = document.getElementById(chip.dataset.destino);
    if (destino) {
      marcarChip(chip.dataset.destino);
      destino.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  // Barra superior: se vuelve sólida al bajar
  const topbar = $("#topbar");
  function revisarTopbar() { topbar.classList.toggle("solida", window.scrollY > 40); }
  window.addEventListener("scroll", revisarTopbar, { passive: true });
  revisarTopbar();

  /* ---------------------------------------------------------
     BUSCADOR
     --------------------------------------------------------- */
  function filtrar(texto) {
    const q = normalizar(texto.trim());
    let visibles = 0;
    document.querySelectorAll(".seccion").forEach((sec) => {
      let enSeccion = 0;
      sec.querySelectorAll(".tarjeta").forEach((t) => {
        const ok = !q || t.dataset.buscar.includes(q);
        t.hidden = !ok;
        if (ok) { enSeccion++; t.classList.add("visible"); }
      });
      sec.hidden = enSeccion === 0;
      visibles += enSeccion;
    });
    $("#sinResultados").hidden = visibles > 0;
    $("#limpiarBusqueda").hidden = !q;
  }

  function limpiarBusqueda() {
    $("#buscar").value = "";
    filtrar("");
  }

  let temporizador = null;
  $("#buscar").addEventListener("input", (e) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => filtrar(e.target.value), 120);
  });
  $("#buscar").addEventListener("focus", () => {
    // Lleva el buscador arriba para que se vean los resultados
    const barra = $("#barra");
    if (barra.getBoundingClientRect().top > 200) $("#menu").scrollIntoView({ behavior: "smooth" });
  });
  $("#limpiarBusqueda").addEventListener("click", () => { limpiarBusqueda(); $("#buscar").focus(); });

  /* ---------------------------------------------------------
     CLICS EN TARJETAS: abrir detalle o agregar rápido
     --------------------------------------------------------- */
  document.addEventListener("click", (e) => {
    const btnAgregar = e.target.closest("[data-agregar]");
    if (btnAgregar) {
      const pr = buscarProducto(btnAgregar.dataset.agregar);
      if (!pr || !pr.disponible) return;
      // Si tiene tamaño sencilla/doble, hay que elegir: se abre el detalle
      if (Number(pr.precio_doble) > 0) abrirModal(pr);
      else agregarAlCarrito(pr, "sencilla", 1, "");
      return;
    }
    const abrir = e.target.closest(".tarjeta__abrir, .destacado");
    if (abrir) {
      const pr = buscarProducto(abrir.closest("[data-id]").dataset.id);
      if (pr) abrirModal(pr);
    }
  });

  function buscarProducto(id) {
    return datos.productos.find((x) => String(x.id) === String(id));
  }

  /* ---------------------------------------------------------
     MODAL DE PRODUCTO
     --------------------------------------------------------- */
  const modal = $("#modal");

  function abrirModal(pr) {
    productoAbierto = pr;
    cantidadModal = 1;
    const cat = categoriaDe(pr);
    const img = urlSegura(pr.imagen_url);
    const tieneDoble = Number(pr.precio_doble) > 0;

    $("#modalImagen").innerHTML = img
      ? '<img src="' + escapar(img) + '" alt="' + escapar(pr.nombre) + '">'
      : '<div class="sin-foto" aria-hidden="true">' + iconoPara(cat.nombre) + "</div>";
    $("#modalInsignias").innerHTML = insignias(pr, false);
    $("#modalNombre").textContent = pr.nombre;
    $("#modalPrecio").textContent = tieneDoble ? "" : formatoPrecio(pr.precio);
    $("#modalPrecio").hidden = tieneDoble;
    $("#modalDescripcion").textContent = pr.descripcion || "";

    $("#modalOpciones").hidden = !tieneDoble;
    if (tieneDoble) {
      $("#precioSencilla").textContent = formatoPrecio(pr.precio);
      $("#precioDoble").textContent = formatoPrecio(pr.precio_doble);
      modal.querySelector('input[name="tamano"][value="sencilla"]').checked = true;
    }

    $("#modalComentario").value = "";
    $("#modalPedido").hidden = !pr.disponible;
    $("#modalAgotado").hidden = !!pr.disponible;
    actualizarTotalModal();

    abrirCapa(modal);
  }

  function tamanoElegido() {
    const r = modal.querySelector('input[name="tamano"]:checked');
    return (r && !$("#modalOpciones").hidden) ? r.value : "sencilla";
  }

  function precioSegunTamano(pr, tamano) {
    return (tamano === "doble" && Number(pr.precio_doble) > 0) ? Number(pr.precio_doble) : Number(pr.precio);
  }

  function actualizarTotalModal() {
    if (!productoAbierto) return;
    $("#cantidad").textContent = cantidadModal;
    $("#modalTotal").textContent = formatoPrecio(precioSegunTamano(productoAbierto, tamanoElegido()) * cantidadModal);
  }

  $("#menos").addEventListener("click", () => { cantidadModal = Math.max(1, cantidadModal - 1); actualizarTotalModal(); });
  $("#mas").addEventListener("click", () => { cantidadModal = Math.min(30, cantidadModal + 1); actualizarTotalModal(); });
  modal.addEventListener("change", (e) => { if (e.target.name === "tamano") actualizarTotalModal(); });

  $("#agregarCarrito").addEventListener("click", () => {
    if (!productoAbierto) return;
    agregarAlCarrito(productoAbierto, tamanoElegido(), cantidadModal, $("#modalComentario").value);
    cerrarCapa(modal);
  });

  modal.addEventListener("click", (e) => { if (e.target.closest("[data-cerrar]")) cerrarCapa(modal); });

  /* ---------------------------------------------------------
     CAPAS (modal y carrito): abrir, cerrar y botón "atrás"
     --------------------------------------------------------- */
  let capaAbierta = null;

  function abrirCapa(capa) {
    if (capaAbierta && capaAbierta !== capa) capaAbierta.hidden = true;
    capa.hidden = false;
    capaAbierta = capa;
    document.body.classList.add("sin-scroll");
    const foco = capa.querySelector(".modal__cerrar, .carrito__cerrar");
    if (foco) foco.focus({ preventScroll: true });
    // Permite cerrar con el botón "atrás" del celular
    if (!history.state || !history.state.capa) history.pushState({ capa: true }, "");
  }

  function cerrarCapa(capa, desdeHistorial) {
    if (!capa || capa.hidden) return;
    capa.hidden = true;
    if (capaAbierta === capa) capaAbierta = null;
    document.body.classList.remove("sin-scroll");
    if (!desdeHistorial && history.state && history.state.capa) history.back();
  }

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && capaAbierta) cerrarCapa(capaAbierta); });
  window.addEventListener("popstate", () => { if (capaAbierta) cerrarCapa(capaAbierta, true); });

  /* ---------------------------------------------------------
     CARRITO
     --------------------------------------------------------- */
  function leerCarrito() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO) || "[]");
      // Solo se conservan productos que siguen existiendo y disponibles
      carrito = (Array.isArray(guardado) ? guardado : []).filter((it) => {
        const pr = buscarProducto(it.id);
        return pr && pr.disponible && it.cantidad > 0;
      }).map((it) => ({
        clave: String(it.clave), id: it.id,
        tamano: it.tamano === "doble" ? "doble" : "sencilla",
        cantidad: Math.min(30, Math.max(1, parseInt(it.cantidad, 10) || 1)),
        comentario: String(it.comentario || "").slice(0, 200)
      }));
    } catch (e) { carrito = []; }

    try {
      const cli = JSON.parse(localStorage.getItem(CLAVE_CLIENTE) || "{}");
      $("#cliNombre").value = cli.nombre || "";
      $("#cliDireccion").value = cli.direccion || "";
      if (cli.pago) $("#cliPago").value = cli.pago;
    } catch (e) { /* sin datos guardados */ }

    pintarCarrito();
  }

  function guardarCarrito() {
    try { localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito)); } catch (e) { /* almacenamiento lleno o bloqueado */ }
  }

  function agregarAlCarrito(pr, tamano, cantidad, comentario) {
    comentario = String(comentario || "").trim().slice(0, 200);
    const clave = pr.id + "|" + tamano + "|" + normalizar(comentario);
    const existente = carrito.find((it) => it.clave === clave);
    if (existente) existente.cantidad = Math.min(30, existente.cantidad + cantidad);
    else carrito.push({ clave, id: pr.id, tamano, cantidad, comentario });

    guardarCarrito();
    pintarCarrito();
    aviso("✓ " + pr.nombre + (tamano === "doble" ? " (doble)" : "") + " agregado");
    animarContador();
  }

  function totalCarrito() {
    return carrito.reduce((suma, it) => {
      const pr = buscarProducto(it.id);
      return suma + (pr ? precioSegunTamano(pr, it.tamano) * it.cantidad : 0);
    }, 0);
  }

  function unidades() {
    return carrito.reduce((s, it) => s + it.cantidad, 0);
  }

  function pintarCarrito() {
    const n = unidades();
    const total = totalCarrito();

    $("#contadorTop").hidden = n === 0;
    $("#contadorTop").textContent = n;
    $("#barraCarrito").hidden = n === 0;
    $("#barraCant").textContent = n;
    $("#barraTotal").textContent = formatoPrecio(total);
    $("#whatsappFlotante").hidden = n > 0 || !numeroWhatsapp(datos.ajustes.whatsapp);

    $("#carritoVacio").hidden = n > 0;
    $("#formPedido").hidden = n === 0;
    $("#carritoPie").hidden = n === 0;
    $("#carritoTotal").textContent = formatoPrecio(total);

    // Se reconstruye la lista sin perder lo que el cliente está escribiendo
    const activo = document.activeElement;
    const claveActiva = activo && activo.dataset ? activo.dataset.comentario : null;

    $("#carritoLista").innerHTML = carrito.map((it) => {
      const pr = buscarProducto(it.id);
      if (!pr) return "";
      const precio = precioSegunTamano(pr, it.tamano) * it.cantidad;
      const tam = Number(pr.precio_doble) > 0 ? (it.tamano === "doble" ? "Doble" : "Sencilla") : "";
      return (
        '<li class="item" data-clave="' + escapar(it.clave) + '">' +
          '<div class="item__fila">' +
            '<p class="item__nombre">' + escapar(pr.nombre) + (tam ? "<small>" + tam + "</small>" : "") + "</p>" +
            '<span class="item__precio">' + formatoPrecio(precio) + "</span>" +
          "</div>" +
          '<textarea class="item__comentario" rows="1" maxlength="200" data-comentario="' + escapar(it.clave) + '" placeholder="Comentario (ej: sin cebolla)">' + escapar(it.comentario) + "</textarea>" +
          '<div class="item__controles">' +
            '<div class="cantidad">' +
              '<button type="button" data-accion="menos" aria-label="Quitar uno">−</button>' +
              "<output>" + it.cantidad + "</output>" +
              '<button type="button" data-accion="mas" aria-label="Agregar uno">+</button>' +
            "</div>" +
            '<button type="button" class="item__quitar" data-accion="quitar">Quitar</button>' +
          "</div>" +
        "</li>"
      );
    }).join("");

    if (claveActiva) {
      const t = $("#carritoLista").querySelector('[data-comentario="' + CSS.escape(claveActiva) + '"]');
      if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    }
  }

  function animarContador() {
    [$("#abrirCarrito"), $("#barraCarrito")].forEach((el) => {
      el.classList.remove("rebote");
      void el.offsetWidth; // reinicia la animación
      el.classList.add("rebote");
    });
  }

  // Botones dentro del carrito (+, −, quitar)
  $("#carritoLista").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-accion]");
    if (!btn) return;
    const clave = btn.closest(".item").dataset.clave;
    const it = carrito.find((x) => x.clave === clave);
    if (!it) return;

    if (btn.dataset.accion === "mas") it.cantidad = Math.min(30, it.cantidad + 1);
    if (btn.dataset.accion === "menos") it.cantidad -= 1;
    if (btn.dataset.accion === "quitar" || it.cantidad <= 0) carrito = carrito.filter((x) => x !== it);

    guardarCarrito();
    pintarCarrito();
  });

  // Comentario por producto (se guarda mientras escribe)
  $("#carritoLista").addEventListener("input", (e) => {
    const t = e.target.closest("[data-comentario]");
    if (!t) return;
    const it = carrito.find((x) => x.clave === t.dataset.comentario);
    if (it) { it.comentario = t.value.slice(0, 200); guardarCarrito(); }
  });

  $("#vaciarCarrito").addEventListener("click", () => {
    if (!confirm("¿Seguro que quieres vaciar tu pedido?")) return;
    carrito = [];
    guardarCarrito();
    pintarCarrito();
  });

  // Abrir / cerrar el panel del carrito
  const panelCarrito = $("#carrito");
  [$("#abrirCarrito"), $("#barraCarrito")].forEach((b) => b.addEventListener("click", () => abrirCapa(panelCarrito)));
  panelCarrito.addEventListener("click", (e) => {
    if (e.target.closest("[data-cerrar-carrito]")) {
      const irAlMenu = e.target.closest(".carrito__vacio");
      cerrarCapa(panelCarrito);
      if (irAlMenu) setTimeout(() => $("#menu").scrollIntoView({ behavior: "smooth" }), 50);
    }
  });

  // Domicilio / recoger: la dirección solo se pide para domicilio
  $("#formPedido").addEventListener("change", (e) => {
    if (e.target.name === "tipo") $("#campoDireccion").hidden = e.target.value !== "domicilio";
  });

  /* ---------------------------------------------------------
     ENVIAR PEDIDO POR WHATSAPP
     --------------------------------------------------------- */
  $("#enviarPedido").addEventListener("click", () => {
    if (!carrito.length) return;

    const tipo = $("#formPedido").querySelector('input[name="tipo"]:checked').value;
    const nombre = $("#cliNombre").value.trim();
    const direccion = $("#cliDireccion").value.trim();
    const pago = $("#cliPago").value;
    const nota = $("#cliNota").value.trim();

    // Validación sencilla
    [$("#cliNombre"), $("#cliDireccion")].forEach((el) => el.classList.remove("invalido"));
    if (!nombre) return marcarError($("#cliNombre"), "Escribe tu nombre para el pedido");
    if (tipo === "domicilio" && !direccion) return marcarError($("#cliDireccion"), "Escribe la dirección de entrega");

    const numero = datos.ajustes.whatsapp;
    if (!numeroWhatsapp(numero)) return aviso("No hay número de WhatsApp configurado");

    // Recordar datos del cliente para la próxima vez
    try { localStorage.setItem(CLAVE_CLIENTE, JSON.stringify({ nombre, direccion, pago })); } catch (e) { /* nada */ }

    const lineas = [];
    lineas.push("🍔 *NUEVO PEDIDO - " + (datos.ajustes.nombre_restaurante || "Los Tanques").toUpperCase() + "*");
    lineas.push("");
    carrito.forEach((it) => {
      const pr = buscarProducto(it.id);
      if (!pr) return;
      const tam = Number(pr.precio_doble) > 0 ? (it.tamano === "doble" ? " (Doble)" : " (Sencilla)") : "";
      lineas.push("▪️ " + it.cantidad + "x " + pr.nombre + tam + " — " + formatoPrecio(precioSegunTamano(pr, it.tamano) * it.cantidad));
      if (it.comentario.trim()) lineas.push("     ↳ _" + it.comentario.trim() + "_");
    });
    lineas.push("");
    lineas.push("💰 *Total productos: " + formatoPrecio(totalCarrito()) + "*");
    if (tipo === "domicilio") lineas.push("(+ valor del domicilio por confirmar)");
    lineas.push("");
    lineas.push("👤 *Nombre:* " + nombre);
    lineas.push(tipo === "domicilio" ? "🛵 *Tipo:* Domicilio" : "🏃 *Tipo:* Recoger en el local");
    if (tipo === "domicilio") lineas.push("📍 *Dirección:* " + direccion);
    lineas.push("💳 *Pago:* " + pago);
    if (nota) lineas.push("📝 *Nota:* " + nota);

    const url = enlaceWhatsapp(numero, lineas.join("\n"));
    // Nota: con "noopener" window.open siempre devuelve null, por eso se corta el vínculo a mano
    const ventana = window.open(url, "_blank");
    if (ventana) ventana.opener = null;
    else location.href = url; // si el navegador bloquea la ventana nueva
    aviso("Abriendo WhatsApp… ¡solo dale enviar! 📲");
  });

  function marcarError(campo, mensaje) {
    campo.classList.add("invalido");
    campo.focus();
    campo.scrollIntoView({ behavior: "smooth", block: "center" });
    aviso(mensaje);
  }

  /* ---------------------------------------------------------
     AVISO BREVE (toast)
     --------------------------------------------------------- */
  let temporizadorAviso = null;
  function aviso(texto) {
    const t = $("#toast");
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => t.classList.remove("visible"), 2200);
  }

  /* ---------------------------------------------------------
     INICIO
     --------------------------------------------------------- */
  $("#reintentar").addEventListener("click", cargar);
  activarRevelar();
  cargar();
})();
