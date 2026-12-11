/* =========================================================
   LOS TANQUES — Panel administrador
   ---------------------------------------------------------
   Un solo archivo para las dos páginas:
     - admin/index.html → ingresar, recuperar contraseña
     - admin/panel.html → productos, categorías y ajustes
   Usa SOLO la anon key (config.js). La seguridad real la
   ponen las políticas RLS de Supabase (sql/setup.sql).
   ========================================================= */

(function () {
  "use strict";

  const BUCKET = "productos";
  const pagina = document.body.dataset.pagina;

  /* ---------------------------------------------------------
     UTILIDADES
     --------------------------------------------------------- */
  const $ = (sel) => document.querySelector(sel);

  /** Escapa texto antes de pintarlo en el HTML (evita XSS). */
  function escapar(texto) {
    return String(texto == null ? "" : texto)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /** 25000 → "$25.000" */
  function formatoPrecio(valor) {
    const n = Math.round(Number(valor) || 0);
    return "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  /** "25.000" o "$ 25000" → 25000 (null si está vacío) */
  function leerPrecio(texto) {
    const limpio = String(texto || "").replace(/\D/g, "");
    return limpio === "" ? null : Number(limpio);
  }

  function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  /** Solo deja pasar URLs http(s). */
  function urlSegura(url) {
    if (!url || !String(url).trim()) return "";
    try {
      const u = new URL(url, location.href);
      // blob: = vista previa local de una foto recién elegida
      return (u.protocol === "https:" || u.protocol === "http:" || u.protocol === "blob:") ? u.href : "";
    } catch (e) { return ""; }
  }

  /** Aviso breve arriba. tipo: "exito" | "error" | "" */
  let temporizadorAviso = null;
  function aviso(texto, tipo) {
    const t = $("#toast");
    t.textContent = texto;
    t.className = "toast visible" + (tipo ? " toast--" + tipo : "");
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { t.className = "toast"; }, tipo === "error" ? 4500 : 2600);
  }

  /** Capa de "Guardando…" para que no se toque nada mientras tanto. */
  function cargando(activo, texto) {
    const c = $("#cargando");
    if (!c) return;
    c.hidden = !activo;
    if (texto) $("#cargandoTexto").textContent = texto;
  }

  /** Traduce los errores más comunes a mensajes claros. */
  function mensajeError(err) {
    const m = String((err && (err.message || err.error_description)) || err || "");
    if (err && err.code === "23503") return "No se puede borrar porque todavía tiene productos. Muévelos o bórralos primero.";
    if (/invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos.";
    if (/email not confirmed/i.test(m)) return "El correo aún no está confirmado.";
    if (/jwt|expired|not authenticated/i.test(m)) return "Tu sesión expiró. Vuelve a ingresar.";
    if (/failed to fetch|network|load failed/i.test(m)) return "Sin conexión a internet. Revisa tu red e inténtalo de nuevo.";
    if (/rate limit|too many/i.test(m)) return "Demasiados intentos. Espera un momento y vuelve a intentar.";
    if (/payload too large|exceeded the maximum/i.test(m)) return "La imagen es muy pesada.";
    if (/row-level security|permission denied/i.test(m) || (err && err.code === "42501"))
      return "Esta cuenta no tiene permiso para hacer cambios. Ingresa con la cuenta del administrador.";
    if (err && err.code === "23514") return "Algún dato es muy largo o no es válido. Revisa el formulario.";
    if (/password should be/i.test(m)) return "La contraseña debe tener al menos 8 caracteres.";
    if (/new password should be different/i.test(m)) return "La contraseña nueva debe ser distinta a la anterior.";
    return "Ocurrió un error: " + m;
  }

  /** Ventana de confirmación propia. Devuelve una promesa con true/false. */
  function confirmar(titulo, texto, textoSi) {
    return new Promise((resolver) => {
      const v = $("#ventanaConfirmar");
      $("#confirmarTitulo").textContent = titulo;
      $("#confirmarTexto").textContent = texto || "";
      $("#confirmarSi").textContent = textoSi || "Sí, borrar";
      v.hidden = false;
      $("#confirmarSi").focus();

      function cerrar(valor) {
        v.hidden = true;
        v.removeEventListener("click", alClic);
        document.removeEventListener("keydown", alTecla);
        resolver(valor);
      }
      function alClic(e) {
        if (e.target.closest("#confirmarSi")) cerrar(true);
        else if (e.target.closest("[data-no]")) cerrar(false);
      }
      function alTecla(e) { if (e.key === "Escape") cerrar(false); }
      v.addEventListener("click", alClic);
      document.addEventListener("keydown", alTecla);
    });
  }

  // Mostrar / ocultar contraseña
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ver]");
    if (!b) return;
    const input = document.getElementById(b.dataset.ver);
    input.type = input.type === "password" ? "text" : "password";
  });

  /* ---------------------------------------------------------
     CONEXIÓN CON SUPABASE
     --------------------------------------------------------- */
  const configurado = typeof SUPABASE_URL === "string" && SUPABASE_URL.trim() !== "" &&
                      typeof SUPABASE_ANON_KEY === "string" && SUPABASE_ANON_KEY.trim() !== "";

  if (!configurado || !window.supabase) {
    document.body.classList.remove("verificando");
    document.body.innerHTML =
      '<main class="login" style="margin:3rem auto;padding:1rem"><div class="tarjeta login__caja">' +
      "<h1>Falta configurar</h1>" +
      '<p class="ayuda">' + (configurado
        ? "No se pudo cargar Supabase. Revisa tu conexión a internet y recarga la página."
        : "Abre <b>js/config.js</b> y pega la <b>Project URL</b> y la <b>anon key</b> de tu proyecto de Supabase (ver README.md).") +
      "</p></div></main>";
    return;
  }

  // Se revisa ANTES de crear el cliente, porque el cliente limpia la URL
  const vieneDeRecuperacion = /type=recovery/.test(location.hash + location.search);
  // Enlace vencido o ya usado: Supabase devuelve error_code en la URL
  const errorEnlace = /error_code=|error=access_denied/.test(location.hash + location.search);

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  if (pagina === "login") iniciarLogin();
  else if (pagina === "panel") iniciarPanel();

  /* =========================================================
     PÁGINA DE INGRESO
     ========================================================= */
  function iniciarLogin() {
    const formularios = ["#formLogin", "#formRecuperar", "#formNuevaClave"];
    function mostrar(id) {
      formularios.forEach((f) => { $(f).hidden = f !== id; });
      const primero = $(id).querySelector("input");
      if (primero) primero.focus();
    }

    let modoRecuperacion = vieneDeRecuperacion && !errorEnlace;
    if (modoRecuperacion) mostrar("#formNuevaClave");
    if (errorEnlace) {
      history.replaceState(null, "", location.pathname);
      mostrar("#formRecuperar");
      aviso("El enlace venció o ya se usó. Pide uno nuevo aquí.", "error");
    }

    sb.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") {
        modoRecuperacion = true;
        mostrar("#formNuevaClave");
      }
    });

    // Si ya hay sesión (y no viene a cambiar la contraseña), directo al panel
    sb.auth.getSession().then(({ data }) => {
      if (data.session && !modoRecuperacion) location.replace("panel.html");
    });

    $("#irRecuperar").addEventListener("click", () => {
      $("#correoRecuperar").value = $("#correo").value;
      mostrar("#formRecuperar");
    });
    $("#volverLogin").addEventListener("click", () => mostrar("#formLogin"));

    // Ingresar
    $("#formLogin").addEventListener("submit", async (e) => {
      e.preventDefault();
      const correo = $("#correo").value.trim();
      const clave = $("#clave").value;
      if (!correo || !clave) return aviso("Escribe tu correo y tu contraseña.", "error");

      const btn = $("#btnEntrar");
      btn.disabled = true; btn.textContent = "Entrando…";
      const { error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
      btn.disabled = false; btn.textContent = "Entrar";

      if (error) return aviso(mensajeError(error), "error");
      location.replace("panel.html");
    });

    // Enviar correo de recuperación
    $("#formRecuperar").addEventListener("submit", async (e) => {
      e.preventDefault();
      const correo = $("#correoRecuperar").value.trim();
      if (!correo) return aviso("Escribe tu correo.", "error");

      const btn = $("#btnRecuperar");
      btn.disabled = true; btn.textContent = "Enviando…";
      const { error } = await sb.auth.resetPasswordForEmail(correo, {
        // Siempre vuelve a /admin/index.html (aunque se haya entrado por /admin/).
        // Esta URL debe estar en Supabase → Authentication → URL Configuration.
        redirectTo: new URL("index.html", location.href).href
      });
      btn.disabled = false; btn.textContent = "Enviar enlace";

      // Por seguridad no se dice si el correo existe o no
      if (error && !/rate|limit|seconds/i.test(error.message || "")) return aviso(mensajeError(error), "error");
      if (error) return aviso("Ya se envió un enlace hace poco. Espera unos minutos y vuelve a intentar.", "error");
      aviso("Si el correo es del administrador, te llegará un enlace. Revisa también spam.", "exito");
      mostrar("#formLogin");
    });

    // Guardar contraseña nueva
    $("#formNuevaClave").addEventListener("submit", async (e) => {
      e.preventDefault();
      const c1 = $("#nuevaClave").value;
      const c2 = $("#nuevaClave2").value;
      if (c1.length < 8) return aviso("La contraseña debe tener al menos 8 caracteres.", "error");
      if (c1 !== c2) return aviso("Las contraseñas no coinciden.", "error");

      // El enlace del correo crea una sesión temporal; sin ella no se puede cambiar
      const { data: ses } = await sb.auth.getSession();
      if (!ses.session) {
        mostrar("#formRecuperar");
        return aviso("El enlace venció o ya se usó. Pide uno nuevo.", "error");
      }

      const btn = $("#btnGuardarClave");
      btn.disabled = true; btn.textContent = "Guardando…";
      const { error } = await sb.auth.updateUser({ password: c1 });
      btn.disabled = false; btn.textContent = "Guardar contraseña";

      if (error) return aviso(mensajeError(error), "error");
      // Cierra la sesión en todos los OTROS dispositivos (la de este se mantiene).
      // Nota: un dispositivo ya abierto puede seguir hasta 1 hora como máximo,
      // que es lo que dura el permiso de acceso que ya tenía.
      await sb.auth.signOut({ scope: "others" });
      aviso("Contraseña actualizada ✔", "exito");
      setTimeout(() => location.replace("panel.html"), 900);
    });
  }

  /* =========================================================
     PANEL ADMINISTRADOR
     ========================================================= */
  async function iniciarPanel() {
    // 1. Proteger la página: sin sesión → al login
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      location.replace("index.html");
      return;
    }
    // Confirma con Supabase que la sesión sigue viva (si se cambió la
    // contraseña en otro dispositivo, esta sesión ya fue cerrada).
    const { error: errUsuario } = await sb.auth.getUser();
    if (errUsuario && !/failed to fetch|network|load failed/i.test(errUsuario.message || "")) {
      await sb.auth.signOut({ scope: "local" });
      location.replace("index.html");
      return;
    }
    document.body.classList.remove("verificando");

    sb.auth.onAuthStateChange((evento, sesion) => {
      if (evento === "SIGNED_OUT" || !sesion) location.replace("index.html");
    });

    $("#btnSalir").addEventListener("click", async () => {
      await sb.auth.signOut();
      location.replace("index.html");
    });

    // 2. Estado del panel
    let categorias = [];
    let productos = [];
    let ajustes = {};

    /* ---------- Pestañas ---------- */
    document.querySelectorAll(".pestana").forEach((p) => {
      p.addEventListener("click", () => {
        document.querySelectorAll(".pestana").forEach((x) => {
          x.classList.toggle("activa", x === p);
          x.setAttribute("aria-selected", x === p ? "true" : "false");
        });
        document.querySelectorAll(".vista").forEach((v) => { v.hidden = v.id !== "vista-" + p.dataset.vista; });
        window.scrollTo({ top: 0 });
      });
    });

    /* ---------- Cargar todo ---------- */
    async function cargarTodo() {
      $("#listaProductos").innerHTML = '<div class="esqueleto"></div><div class="esqueleto"></div><div class="esqueleto"></div>';
      const [c, p, a] = await Promise.all([
        sb.from("categorias").select("*").order("orden").order("nombre"),
        sb.from("productos").select("*").order("orden").order("nombre"),
        sb.from("ajustes").select("*").eq("id", 1).maybeSingle()
      ]);
      const error = c.error || p.error || a.error;
      if (error) {
        $("#listaProductos").innerHTML = '<div class="vacio">No se pudieron cargar los datos.<br>' + escapar(mensajeError(error)) + "</div>";
        return;
      }
      categorias = c.data || [];
      productos = p.data || [];
      ajustes = a.data || {};
      pintarFiltroCategorias();
      pintarProductos();
      pintarCategorias();
      llenarAjustes();
    }

    function nombreCategoria(id) {
      const c = categorias.find((x) => x.id === id);
      return c ? c.nombre : "Sin categoría";
    }

    /* =======================================================
       PRODUCTOS
       ======================================================= */
    function pintarFiltroCategorias() {
      const opciones = categorias.map((c) => '<option value="' + c.id + '">' + escapar(c.nombre) + "</option>").join("");
      const filtro = $("#filtroCategoria");
      const actual = filtro.value;
      filtro.innerHTML = '<option value="">Todas las categorías</option>' + opciones;
      filtro.value = actual;
      $("#prCategoria").innerHTML = opciones;
    }

    function pintarProductos() {
      const q = normalizar($("#buscarProducto").value.trim());
      const cat = $("#filtroCategoria").value;
      const lista = $("#listaProductos");

      if (!categorias.length) {
        lista.innerHTML = '<div class="vacio">Primero crea una categoría en la pestaña <b>Categorías</b>.</div>';
        $("#resumenProductos").textContent = "";
        return;
      }

      const filtrados = productos.filter((p) =>
        (!cat || String(p.categoria_id) === cat) &&
        (!q || normalizar(p.nombre + " " + p.descripcion).includes(q))
      );

      $("#resumenProductos").textContent = filtrados.length + " de " + productos.length + " productos";

      if (!filtrados.length) {
        lista.innerHTML = '<div class="vacio">' + (productos.length ? "No hay productos con ese filtro." : "Aún no hay productos. Toca <b>+ Nuevo producto</b>.") + "</div>";
        return;
      }

      // Agrupados por categoría, en el orden de las categorías
      let html = "";
      categorias.forEach((c) => {
        const delGrupo = filtrados.filter((p) => p.categoria_id === c.id);
        if (!delGrupo.length) return;
        html += '<h3 class="grupo-titulo">' + escapar(c.nombre) + (c.activo ? "" : " (oculta)") + "</h3>";
        html += delGrupo.map(tarjetaProducto).join("");
      });
      lista.innerHTML = html;
    }

    function tarjetaProducto(p) {
      const img = urlSegura(p.imagen_url);
      const etiquetas =
        (p.destacado ? '<span class="etiqueta etiqueta--destacado">★ Destacado</span>' : "") +
        (!p.disponible ? '<span class="etiqueta etiqueta--agotado">Agotado</span>' : "") +
        (!p.activo ? '<span class="etiqueta etiqueta--oculto">Oculto</span>' : "");
      return (
        '<article class="item-producto' + (p.activo ? "" : " oculto") + '" data-id="' + p.id + '">' +
          '<div class="item-producto__foto">' + (img ? '<img src="' + escapar(img) + '" alt="" loading="lazy">' : "🍔") + "</div>" +
          "<div>" +
            '<p class="item-producto__nombre">' + escapar(p.nombre) + "</p>" +
            '<p class="item-producto__precio">' + formatoPrecio(p.precio) +
              (p.precio_doble ? " <small>· doble " + formatoPrecio(p.precio_doble) + "</small>" : "") + "</p>" +
            (etiquetas ? '<div class="etiquetas">' + etiquetas + "</div>" : "") +
          "</div>" +
          '<div class="item-producto__acciones">' +
            '<label class="rapido" title="Disponible / Agotado"><input type="checkbox" data-rapido="disponible"' + (p.disponible ? " checked" : "") + '><span class="interruptor__control"></span>Disponible</label>' +
            '<button type="button" class="btn btn--suave" data-accion="editar">✏️ Editar</button>' +
            '<button type="button" class="btn btn--peligro-suave" data-accion="borrar">🗑 Borrar</button>' +
          "</div>" +
        "</article>"
      );
    }

    $("#buscarProducto").addEventListener("input", pintarProductos);
    $("#filtroCategoria").addEventListener("change", pintarProductos);

    // Acciones de cada producto
    $("#listaProductos").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-accion]");
      if (!btn) return;
      const id = Number(btn.closest("[data-id]").dataset.id);
      const p = productos.find((x) => x.id === id);
      if (!p) return;
      if (btn.dataset.accion === "editar") abrirProducto(p);
      if (btn.dataset.accion === "borrar") borrarProducto(p);
    });

    // Interruptor rápido de "Disponible"
    $("#listaProductos").addEventListener("change", async (e) => {
      const chk = e.target.closest("[data-rapido]");
      if (!chk) return;
      const id = Number(chk.closest("[data-id]").dataset.id);
      const campo = chk.dataset.rapido;
      const valor = chk.checked;
      chk.disabled = true;
      const { error } = await sb.from("productos").update({ [campo]: valor }).eq("id", id);
      chk.disabled = false;
      if (error) {
        chk.checked = !valor;
        return aviso(mensajeError(error), "error");
      }
      const p = productos.find((x) => x.id === id);
      if (p) p[campo] = valor;
      pintarProductos();
      aviso(valor ? "Marcado como disponible ✔" : "Marcado como agotado", "exito");
    });

    async function borrarProducto(p) {
      const ok = await confirmar("¿Borrar “" + p.nombre + "”?", "Se borrará del menú y también su foto. Esta acción no se puede deshacer.");
      if (!ok) return;
      cargando(true, "Borrando…");
      const { error } = await sb.from("productos").delete().eq("id", p.id);
      if (!error) await borrarImagen(p.imagen_url);
      cargando(false);
      if (error) return aviso(mensajeError(error), "error");
      productos = productos.filter((x) => x.id !== p.id);
      pintarProductos();
      aviso("Producto borrado ✔", "exito");
    }

    /* ---------- Formulario de producto ---------- */
    let productoEditando = null;   // null = nuevo
    let fotoNueva = null;          // Blob comprimido listo para subir
    let quitarFoto = false;

    const ventanaProducto = $("#ventanaProducto");

    $("#btnNuevoProducto").addEventListener("click", () => {
      if (!categorias.length) return aviso("Primero crea una categoría.", "error");
      abrirProducto(null);
    });

    function abrirProducto(p) {
      productoEditando = p;
      fotoNueva = null;
      quitarFoto = false;
      $("#formProducto").reset();
      $("#formProducto").querySelectorAll(".invalido").forEach((x) => x.classList.remove("invalido"));
      $("#tituloProducto").textContent = p ? "Editar producto" : "Nuevo producto";

      const catFiltro = $("#filtroCategoria").value;
      $("#prNombre").value = p ? p.nombre : "";
      $("#prCategoria").value = p ? p.categoria_id : (catFiltro || (categorias[0] && categorias[0].id));
      $("#prDescripcion").value = p ? (p.descripcion || "") : "";
      $("#prPrecio").value = p ? p.precio : "";
      $("#prOrden").value = p ? p.orden : siguienteOrden(Number($("#prCategoria").value));
      $("#prTieneDoble").checked = !!(p && p.precio_doble);
      $("#prPrecioDoble").value = p && p.precio_doble ? p.precio_doble : "";
      $("#campoPrecioDoble").hidden = !$("#prTieneDoble").checked;
      $("#prDisponible").checked = p ? p.disponible : true;
      $("#prDestacado").checked = p ? p.destacado : false;
      $("#prActivo").checked = p ? p.activo : true;
      mostrarVistaFoto(p ? p.imagen_url : "");
      $("#prFotoInfo").textContent = "Se comprime sola antes de subirla.";

      ventanaProducto.hidden = false;
      document.body.classList.add("sin-scroll");
      setTimeout(() => $("#prNombre").focus(), 50);
    }

    function cerrarProducto() {
      ventanaProducto.hidden = true;
      document.body.classList.remove("sin-scroll");
      fotoNueva = null;
    }

    ventanaProducto.addEventListener("click", (e) => { if (e.target.closest("[data-cerrar]")) cerrarProducto(); });

    function siguienteOrden(categoriaId) {
      const ordenes = productos.filter((x) => x.categoria_id === categoriaId).map((x) => x.orden || 0);
      return ordenes.length ? Math.max.apply(null, ordenes) + 1 : 1;
    }

    $("#prCategoria").addEventListener("change", () => {
      if (!productoEditando) $("#prOrden").value = siguienteOrden(Number($("#prCategoria").value));
    });

    $("#prTieneDoble").addEventListener("change", () => {
      $("#campoPrecioDoble").hidden = !$("#prTieneDoble").checked;
    });

    function mostrarVistaFoto(url) {
      const vista = $("#prFotoVista");
      const segura = urlSegura(url);
      vista.innerHTML = segura ? '<img src="' + escapar(segura) + '" alt="Vista previa">' : "<span>Sin foto</span>";
      $("#prQuitarFoto").hidden = !segura;
    }

    $("#prFoto").addEventListener("change", async (e) => {
      const archivo = e.target.files[0];
      e.target.value = "";
      if (!archivo) return;
      try {
        $("#prFotoInfo").textContent = "Comprimiendo…";
        fotoNueva = await comprimirImagen(archivo, 1200, 200);
        quitarFoto = false;
        mostrarVistaFoto(URL.createObjectURL(fotoNueva));
        $("#prFotoInfo").textContent = "Lista: " + Math.round(fotoNueva.size / 1024) + " KB (se sube al guardar)";
      } catch (err) {
        fotoNueva = null;
        $("#prFotoInfo").textContent = "No se pudo leer la imagen.";
        aviso("No se pudo usar esa imagen. Prueba con una foto JPG o PNG.", "error");
      }
    });

    $("#prQuitarFoto").addEventListener("click", () => {
      fotoNueva = null;
      quitarFoto = true;
      mostrarVistaFoto("");
      $("#prFotoInfo").textContent = "La foto se quitará al guardar.";
    });

    $("#formProducto").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = $("#formProducto");
      f.querySelectorAll(".invalido").forEach((x) => x.classList.remove("invalido"));

      const nombre = $("#prNombre").value.trim();
      const precio = leerPrecio($("#prPrecio").value);
      const tieneDoble = $("#prTieneDoble").checked;
      const precioDoble = tieneDoble ? leerPrecio($("#prPrecioDoble").value) : null;

      if (!nombre) return marcar("#prNombre", "Escribe el nombre del producto.");
      if (precio === null) return marcar("#prPrecio", "Escribe el precio (solo números).");
      if (tieneDoble && precioDoble === null) return marcar("#prPrecioDoble", "Escribe el precio de la versión doble.");

      const datos = {
        nombre,
        categoria_id: Number($("#prCategoria").value),
        descripcion: $("#prDescripcion").value.trim(),
        precio,
        precio_doble: precioDoble,
        orden: parseInt($("#prOrden").value, 10) || 0,
        disponible: $("#prDisponible").checked,
        destacado: $("#prDestacado").checked,
        activo: $("#prActivo").checked
      };

      const urlAnterior = productoEditando ? productoEditando.imagen_url : null;
      let urlSubida = null;

      cargando(true, "Guardando…");
      try {
        // 1. Subir la foto nueva (si hay)
        if (fotoNueva) {
          cargando(true, "Subiendo foto…");
          urlSubida = await subirImagen(fotoNueva, "productos");
          datos.imagen_url = urlSubida;
        } else if (quitarFoto) {
          datos.imagen_url = null;
        }

        // 2. Guardar en la base de datos
        cargando(true, "Guardando…");
        const consulta = productoEditando
          ? sb.from("productos").update(datos).eq("id", productoEditando.id).select().single()
          : sb.from("productos").insert(datos).select().single();
        const { data: guardado, error } = await consulta;

        if (error) {
          if (urlSubida) await borrarImagen(urlSubida); // no dejar fotos huérfanas
          throw error;
        }

        // 3. Si se cambió o quitó la foto, borrar la vieja de Storage
        if ((urlSubida || quitarFoto) && urlAnterior) await borrarImagen(urlAnterior);

        if (productoEditando) productos = productos.map((x) => (x.id === guardado.id ? guardado : x));
        else productos.push(guardado);
        productos.sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre));

        cargando(false);
        cerrarProducto();
        pintarProductos();
        aviso(productoEditando ? "Cambios guardados ✔" : "Producto creado ✔", "exito");
      } catch (err) {
        cargando(false);
        aviso(mensajeError(err), "error");
      }
    });

    function marcar(selector, mensaje) {
      const el = $(selector);
      el.classList.add("invalido");
      el.focus();
      aviso(mensaje, "error");
    }

    /* =======================================================
       CATEGORÍAS
       ======================================================= */
    function pintarCategorias() {
      const lista = $("#listaCategorias");
      if (!categorias.length) {
        lista.innerHTML = '<div class="vacio">Aún no hay categorías. Toca <b>+ Nueva categoría</b>.</div>';
        return;
      }
      lista.innerHTML = categorias.map((c, i) => {
        const cuantos = productos.filter((p) => p.categoria_id === c.id).length;
        return (
          '<article class="item-categoria' + (c.activo ? "" : " oculto") + '" data-id="' + c.id + '">' +
            '<div class="item-categoria__orden">' +
              '<button type="button" data-accion="subir" aria-label="Subir"' + (i === 0 ? " disabled" : "") + ">▲</button>" +
              '<button type="button" data-accion="bajar" aria-label="Bajar"' + (i === categorias.length - 1 ? " disabled" : "") + ">▼</button>" +
            "</div>" +
            '<div class="item-categoria__info">' +
              '<p class="item-categoria__nombre">' + escapar(c.nombre) + "</p>" +
              '<p class="ayuda">' + cuantos + (cuantos === 1 ? " producto" : " productos") + (c.activo ? "" : " · oculta del menú") + "</p>" +
            "</div>" +
            '<div class="item-categoria__acciones">' +
              '<button type="button" class="btn btn--suave" data-accion="editar">✏️ Editar</button>' +
              '<button type="button" class="btn btn--peligro-suave" data-accion="borrar" aria-label="Borrar">🗑</button>' +
            "</div>" +
          "</article>"
        );
      }).join("");
    }

    $("#listaCategorias").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-accion]");
      if (!btn) return;
      const id = Number(btn.closest("[data-id]").dataset.id);
      const c = categorias.find((x) => x.id === id);
      if (!c) return;
      const accion = btn.dataset.accion;
      if (accion === "editar") abrirCategoria(c);
      if (accion === "borrar") borrarCategoria(c);
      if (accion === "subir" || accion === "bajar") moverCategoria(c, accion === "subir" ? -1 : 1);
    });

    async function moverCategoria(c, direccion) {
      const i = categorias.indexOf(c);
      const j = i + direccion;
      if (j < 0 || j >= categorias.length) return;

      // Nuevo orden: 1, 2, 3… con las dos categorías intercambiadas
      const nueva = categorias.slice();
      nueva[i] = categorias[j];
      nueva[j] = c;
      const cambios = [];
      nueva.forEach((cat, idx) => {
        if (cat.orden !== idx + 1) cambios.push({ id: cat.id, orden: idx + 1 });
      });

      cargando(true, "Ordenando…");
      const resultados = await Promise.all(cambios.map((x) => sb.from("categorias").update({ orden: x.orden }).eq("id", x.id)));
      cargando(false);
      const error = resultados.map((r) => r.error).find(Boolean);
      if (error) return aviso(mensajeError(error), "error");

      cambios.forEach((x) => { categorias.find((cat) => cat.id === x.id).orden = x.orden; });
      categorias = nueva;
      pintarCategorias();
      pintarFiltroCategorias();
      pintarProductos();
    }

    async function borrarCategoria(c) {
      const cuantos = productos.filter((p) => p.categoria_id === c.id).length;
      if (cuantos > 0) {
        return aviso("“" + c.nombre + "” tiene " + cuantos + " productos. Muévelos a otra categoría o bórralos primero.", "error");
      }
      const ok = await confirmar("¿Borrar la categoría “" + c.nombre + "”?", "Esta acción no se puede deshacer.");
      if (!ok) return;
      cargando(true, "Borrando…");
      const { error } = await sb.from("categorias").delete().eq("id", c.id);
      cargando(false);
      if (error) return aviso(mensajeError(error), "error");
      categorias = categorias.filter((x) => x.id !== c.id);
      pintarCategorias();
      pintarFiltroCategorias();
      pintarProductos();
      aviso("Categoría borrada ✔", "exito");
    }

    /* ---------- Formulario de categoría ---------- */
    let categoriaEditando = null;
    const ventanaCategoria = $("#ventanaCategoria");

    $("#btnNuevaCategoria").addEventListener("click", () => abrirCategoria(null));

    function abrirCategoria(c) {
      categoriaEditando = c;
      $("#tituloCategoria").textContent = c ? "Editar categoría" : "Nueva categoría";
      $("#caNombre").value = c ? c.nombre : "";
      $("#caNombre").classList.remove("invalido");
      $("#caActivo").checked = c ? c.activo : true;
      ventanaCategoria.hidden = false;
      document.body.classList.add("sin-scroll");
      setTimeout(() => $("#caNombre").focus(), 50);
    }

    function cerrarCategoria() {
      ventanaCategoria.hidden = true;
      document.body.classList.remove("sin-scroll");
    }

    ventanaCategoria.addEventListener("click", (e) => { if (e.target.closest("[data-cerrar]")) cerrarCategoria(); });

    $("#formCategoria").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nombre = $("#caNombre").value.trim();
      if (!nombre) return marcar("#caNombre", "Escribe el nombre de la categoría.");

      const datos = { nombre, activo: $("#caActivo").checked };
      if (!categoriaEditando) {
        datos.orden = categorias.length ? Math.max.apply(null, categorias.map((x) => x.orden || 0)) + 1 : 1;
      }

      cargando(true, "Guardando…");
      const consulta = categoriaEditando
        ? sb.from("categorias").update(datos).eq("id", categoriaEditando.id).select().single()
        : sb.from("categorias").insert(datos).select().single();
      const { data: guardada, error } = await consulta;
      cargando(false);
      if (error) return aviso(mensajeError(error), "error");

      if (categoriaEditando) categorias = categorias.map((x) => (x.id === guardada.id ? guardada : x));
      else categorias.push(guardada);

      cerrarCategoria();
      pintarCategorias();
      pintarFiltroCategorias();
      pintarProductos();
      aviso(categoriaEditando ? "Categoría actualizada ✔" : "Categoría creada ✔", "exito");
    });

    /* =======================================================
       AJUSTES DEL RESTAURANTE
       ======================================================= */
    let logoNuevo = null;
    let quitarLogo = false;
    let fotoHistoriaNueva = null;
    let quitarFotoHistoria = false;

    const camposAjustes = {
      nombre_restaurante: "#ajNombre",
      eslogan: "#ajEslogan",
      whatsapp: "#ajWhatsapp",
      telefono: "#ajTelefono",
      direccion: "#ajDireccion",
      horario: "#ajHorario",
      instagram: "#ajInstagram",
      facebook: "#ajFacebook",
      tiktok: "#ajTiktok",
      historia: "#ajHistoria"
    };

    function llenarAjustes() {
      Object.keys(camposAjustes).forEach((k) => { $(camposAjustes[k]).value = ajustes[k] || ""; });
      logoNuevo = null;
      quitarLogo = false;
      mostrarLogo(ajustes.logo_url);
      fotoHistoriaNueva = null;
      quitarFotoHistoria = false;
      mostrarFotoHistoria(ajustes.foto_historia);
    }

    function mostrarFotoHistoria(url) {
      const segura = urlSegura(url);
      $("#ajFotoHistoriaVista").innerHTML = segura
        ? '<img src="' + escapar(segura) + '" alt="Foto de la historia">'
        : "<span>Foto del local<br><small>(la que viene con la página)</small></span>";
      $("#ajQuitarFotoHistoria").hidden = !segura;
    }

    $("#ajFotoHistoria").addEventListener("change", async (e) => {
      const archivo = e.target.files[0];
      e.target.value = "";
      if (!archivo) return;
      try {
        fotoHistoriaNueva = await comprimirImagen(archivo, 1400, 250);
        quitarFotoHistoria = false;
        mostrarFotoHistoria(URL.createObjectURL(fotoHistoriaNueva));
        aviso("Foto lista. Se sube al guardar.");
      } catch (err) {
        aviso("No se pudo usar esa imagen. Prueba con una foto JPG o PNG.", "error");
      }
    });

    $("#ajQuitarFotoHistoria").addEventListener("click", () => {
      fotoHistoriaNueva = null;
      quitarFotoHistoria = true;
      mostrarFotoHistoria("");
    });

    function mostrarLogo(url) {
      const segura = urlSegura(url);
      $("#ajLogoVista").innerHTML = segura
        ? '<img src="' + escapar(segura) + '" alt="Logo">'
        : "<span>Sin logo propio<br><small>(se usa el logo de la página)</small></span>";
      $("#ajQuitarLogo").hidden = !segura;
    }

    $("#ajLogo").addEventListener("change", async (e) => {
      const archivo = e.target.files[0];
      e.target.value = "";
      if (!archivo) return;
      try {
        logoNuevo = await comprimirImagen(archivo, 800, 150);
        quitarLogo = false;
        mostrarLogo(URL.createObjectURL(logoNuevo));
        aviso("Logo listo. Se sube al guardar.");
      } catch (err) {
        aviso("No se pudo usar esa imagen. Prueba con PNG o JPG.", "error");
      }
    });

    $("#ajQuitarLogo").addEventListener("click", () => {
      logoNuevo = null;
      quitarLogo = true;
      mostrarLogo("");
    });

    $("#formAjustes").addEventListener("submit", async (e) => {
      e.preventDefault();
      const datos = { id: 1 };
      Object.keys(camposAjustes).forEach((k) => { datos[k] = $(camposAjustes[k]).value.trim(); });
      datos.instagram = datos.instagram.replace(/^@/, "");
      datos.tiktok = datos.tiktok.replace(/^@/, "").replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, "").replace(/[/?#].*$/, "");
      datos.whatsapp = datos.whatsapp.replace(/[^\d+]/g, "");

      if (!datos.nombre_restaurante) return marcar("#ajNombre", "Escribe el nombre del restaurante.");
      if (datos.facebook && !/^https?:\/\//i.test(datos.facebook)) {
        return marcar("#ajFacebook", "El link de Facebook debe empezar por https://");
      }

      const logoAnterior = ajustes.logo_url || "";
      const fotoHistoriaAnterior = ajustes.foto_historia || "";
      let logoSubido = null;
      let fotoHistoriaSubida = null;

      cargando(true, "Guardando…");
      try {
        if (logoNuevo) {
          logoSubido = await subirImagen(logoNuevo, "logo");
          datos.logo_url = logoSubido;
        } else if (quitarLogo) {
          datos.logo_url = "";
        }

        if (fotoHistoriaNueva) {
          cargando(true, "Subiendo foto…");
          fotoHistoriaSubida = await subirImagen(fotoHistoriaNueva, "historia");
          datos.foto_historia = fotoHistoriaSubida;
        } else if (quitarFotoHistoria) {
          datos.foto_historia = "";
        }

        cargando(true, "Guardando…");
        const { data: guardado, error } = await sb.from("ajustes").upsert(datos).select().single();
        if (error) {
          // no dejar fotos huérfanas si falla el guardado
          if (logoSubido) await borrarImagen(logoSubido);
          if (fotoHistoriaSubida) await borrarImagen(fotoHistoriaSubida);
          throw error;
        }
        if ((logoSubido || quitarLogo) && logoAnterior) await borrarImagen(logoAnterior);
        if ((fotoHistoriaSubida || quitarFotoHistoria) && fotoHistoriaAnterior) await borrarImagen(fotoHistoriaAnterior);

        ajustes = guardado;
        llenarAjustes();
        cargando(false);
        aviso("Datos del restaurante guardados ✔", "exito");
      } catch (err) {
        cargando(false);
        aviso(mensajeError(err), "error");
      }
    });

    /* =======================================================
       IMÁGENES: comprimir, subir y borrar
       ======================================================= */

    /** Sube un Blob al bucket y devuelve su URL pública. */
    async function subirImagen(blob, carpeta) {
      const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
      const ruta = carpeta + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
      const { error } = await sb.storage.from(BUCKET).upload(ruta, blob, {
        contentType: blob.type,
        cacheControl: "31536000",   // las fotos nunca cambian (cada una tiene nombre único)
        upsert: false
      });
      if (error) throw error;
      return sb.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
    }

    /** Borra una imagen del bucket a partir de su URL pública (si es nuestra). */
    async function borrarImagen(url) {
      const ruta = rutaDesdeUrl(url);
      if (!ruta) return;
      const { error } = await sb.storage.from(BUCKET).remove([ruta]);
      if (error) console.warn("[Panel] No se pudo borrar la imagen vieja:", error.message);
    }

    function rutaDesdeUrl(url) {
      if (!url) return null;
      const marca = "/storage/v1/object/public/" + BUCKET + "/";
      const i = String(url).indexOf(marca);
      return i === -1 ? null : decodeURIComponent(String(url).slice(i + marca.length).split("?")[0]);
    }

    /* ---------- Arranque del panel ---------- */
    cargarTodo();
  }

  /* =========================================================
     COMPRIMIR IMAGEN EN EL NAVEGADOR
     - Reduce a máx. "ladoMax" px por el lado más largo.
     - WebP si el navegador lo soporta (si no, JPG).
     - Baja la calidad hasta quedar cerca de "objetivoKB".
     ========================================================= */
  async function comprimirImagen(archivo, ladoMax, objetivoKB) {
    if (!archivo.type.startsWith("image/")) throw new Error("No es una imagen");
    const imagen = await leerImagen(archivo);

    const soportaWebp = document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0;
    const tipo = soportaWebp ? "image/webp" : "image/jpeg";
    const objetivo = objetivoKB * 1024;

    let escala = Math.min(1, ladoMax / Math.max(imagen.width, imagen.height));
    let mejor = null;

    for (let intento = 0; intento < 3; intento++) {
      const ancho = Math.max(1, Math.round(imagen.width * escala));
      const alto = Math.max(1, Math.round(imagen.height * escala));
      const lienzo = document.createElement("canvas");
      lienzo.width = ancho;
      lienzo.height = alto;
      const ctx = lienzo.getContext("2d");
      if (tipo === "image/jpeg") { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, ancho, alto); } // JPG no tiene transparencia
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(imagen, 0, 0, ancho, alto);

      for (const calidad of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const blob = await new Promise((r) => lienzo.toBlob(r, tipo, calidad));
        if (!blob) continue;
        mejor = blob;
        if (blob.size <= objetivo) return blob;
      }
      escala *= 0.8; // si aún pesa mucho, se achica un poco más
    }
    if (!mejor) throw new Error("No se pudo comprimir");
    return mejor;
  }

  function leerImagen(archivo) {
    return new Promise((resolver, rechazar) => {
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolver(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rechazar(new Error("Imagen no válida")); };
      img.src = url;
    });
  }
})();
