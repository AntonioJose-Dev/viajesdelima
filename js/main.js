/* ============================================================
   VIAJES DE LIMA — JavaScript principal
   Módulos:
   1. Navbar scroll (.scrolled)
   2. Hamburger menu móvil
   3. Filtro de viajes (pills + data-category)
   4. Modal de solicitud de itinerario
   5. Scroll Reveal (IntersectionObserver)
   6. Formulario principal (validación básica)
   ============================================================ */

'use strict';

/* ============================================================
   1. NAVBAR — SCROLL
   Añade la clase .scrolled cuando scrollY > 60px
   ============================================================ */
(function initNavbarScroll() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;

  const SCROLL_THRESHOLD = 60;

  function handleScroll() {
    if (window.scrollY > SCROLL_THRESHOLD) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  }

  // Estado inicial en caso de que la página cargue en mitad del scroll
  handleScroll();
  window.addEventListener('scroll', handleScroll, { passive: true });
})();


/* ============================================================
   2. HAMBURGER MENU MÓVIL
   Controla apertura / cierre del menú en dispositivos pequeños
   ============================================================ */
(function initMobileMenu() {
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobile-menu');
  if (!hamburger || !mobileMenu) return;

  function openMenu() {
    hamburger.classList.add('open');
    hamburger.setAttribute('aria-expanded', 'true');
    mobileMenu.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    hamburger.classList.remove('open');
    hamburger.setAttribute('aria-expanded', 'false');
    mobileMenu.classList.remove('open');
    document.body.style.overflow = '';
  }

  function toggleMenu() {
    if (hamburger.classList.contains('open')) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  hamburger.addEventListener('click', toggleMenu);

  // Cerrar al hacer clic en un enlace del menú
  mobileMenu.querySelectorAll('a').forEach(function(link) {
    link.addEventListener('click', closeMenu);
  });

  // Cerrar al presionar Escape
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && hamburger.classList.contains('open')) {
      closeMenu();
    }
  });
})();


/* ============================================================
   3. FILTRO DE VIAJES
   Filtra las .viaje-card usando data-category
   Animación: fade out cards que no coinciden → hide →
              fade in cards que coinciden
   ============================================================ */
(function initFiltroViajes() {
  const filtroBtns = document.querySelectorAll('.filtro-btn');
  const cards      = document.querySelectorAll('.viaje-card');
  if (!filtroBtns.length || !cards.length) return;

  let currentFilter = 'todos';
  let animationInProgress = false;

  function filterCards(category) {
    if (animationInProgress || category === currentFilter) return;
    animationInProgress = true;
    currentFilter = category;

    // Actualizar estado activo de los botones
    filtroBtns.forEach(function(btn) {
      btn.classList.toggle('active', btn.dataset.filter === category);
    });

    // Separar cards que se muestran y las que se ocultan
    const toHide = [];
    const toShow = [];

    cards.forEach(function(card) {
      const match = category === 'todos' || card.dataset.category === category;
      if (match) {
        toShow.push(card);
      } else {
        toHide.push(card);
      }
    });

    // Paso 1: animar salida de las cards que no coinciden (150ms)
    toHide.forEach(function(card) {
      card.style.transition = 'opacity 150ms ease, transform 150ms ease';
      card.style.opacity    = '0';
      card.style.transform  = 'scale(0.95)';
    });

    setTimeout(function() {
      // Paso 2: ocultar las que ya han salido
      toHide.forEach(function(card) {
        card.classList.add('hidden');
        card.style.opacity   = '';
        card.style.transform = '';
        card.style.transition = '';
      });

      // Paso 3: mostrar y animar entrada de las cards que coinciden (300ms)
      toShow.forEach(function(card) {
        card.classList.remove('hidden');
        card.style.opacity   = '0';
        card.style.transform = 'scale(0.95) translateY(10px)';
        card.style.transition = 'opacity 300ms ease, transform 300ms ease';

        // Forzar reflow para que la transición arranque
        void card.offsetWidth;

        card.style.opacity   = '1';
        card.style.transform = 'scale(1) translateY(0)';
      });

      setTimeout(function() {
        // Limpiar estilos inline una vez terminadas las transiciones
        toShow.forEach(function(card) {
          card.style.opacity   = '';
          card.style.transform = '';
          card.style.transition = '';
        });
        animationInProgress = false;
      }, 320);

    }, 160);
  }

  // Asignar listeners
  filtroBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      filterCards(btn.dataset.filter);
    });
  });

  // Estado inicial: activar "TODOS"
  const todosBtn = document.querySelector('.filtro-btn[data-filter="todos"]');
  if (todosBtn) todosBtn.classList.add('active');
})();


/* ============================================================
   4. MODAL DE SOLICITUD DE ITINERARIO
   Abre al pulsar .btn-itinerario con data-viaje="nombre"
   Cierra con el botón X, overlay o tecla Escape
   ============================================================ */
(function initModal() {
  const overlay   = document.getElementById('modal-overlay');
  const panel     = document.getElementById('modal-panel');
  const closeBtn  = document.getElementById('modal-close');
  const titleEl   = document.getElementById('modal-viaje-title');
  const modalForm = document.getElementById('modal-form');
  if (!overlay || !panel || !closeBtn || !titleEl) return;

  let lastFocused = null;

  function openModal(viajeName) {
    titleEl.textContent = 'Solicitar itinerario — ' + viajeName;
    lastFocused = document.activeElement;
    overlay.classList.add('modal-open');
    document.body.style.overflow = 'hidden';

    // Mover foco al botón de cerrar
    requestAnimationFrame(function() {
      closeBtn.focus();
    });
  }

  function closeModal() {
    overlay.classList.remove('modal-open');
    document.body.style.overflow = '';
    if (modalForm) modalForm.reset();
    if (lastFocused) lastFocused.focus();
  }

  // Botones "Solicitar itinerario" en las cards
  document.querySelectorAll('.btn-itinerario').forEach(function(btn) {
    btn.addEventListener('click', function() {
      openModal(btn.dataset.viaje);
    });
  });

  // Cerrar con el botón X
  closeBtn.addEventListener('click', closeModal);

  // Cerrar al hacer clic fuera del panel (en el overlay)
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) closeModal();
  });

  // Cerrar con Escape
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && overlay.classList.contains('modal-open')) {
      closeModal();
    }
  });

  // Envío del formulario modal (simulado)
  if (modalForm) {
    modalForm.addEventListener('submit', function(e) {
      e.preventDefault();
      const btn = modalForm.querySelector('.modal-submit');
      const originalText = btn.textContent;

      btn.textContent = '¡Solicitud enviada!';
      btn.style.backgroundColor = '#2a9d5c';
      btn.disabled = true;

      setTimeout(function() {
        closeModal();
        btn.textContent = originalText;
        btn.style.backgroundColor = '';
        btn.disabled = false;
      }, 1800);
    });
  }
})();


/* ============================================================
   5. SCROLL REVEAL — IntersectionObserver
   Observa TODOS los elementos que ya tienen .reveal en el HTML:
     .section-header (encabezados de sección)
     .viaje-card     (6 cards de viajes)
     .como-item      (3 bloques "cómo trabajamos")
     .testimonio-card (3 testimonios)
     div.reveal       (2 columnas de contacto)
   Aplica stagger solo en elementos de grid (cards/items).
   ============================================================ */
function initScrollReveal() {
  // Respetar preferencias de movimiento reducido
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.reveal').forEach(function(el) {
      el.classList.add('revealed');
    });
    return;
  }

  var observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target); // activar solo una vez
      }
    });
  }, { threshold: 0.12 });

  // Seleccionar exactamente los elementos con .reveal del HTML real
  var revealEls = document.querySelectorAll('.reveal');

  // Contadores de stagger independientes por tipo de grid
  var cardIndex = 0;

  revealEls.forEach(function(el) {
    // Stagger escalonado solo para elementos de grid (filas de 3)
    if (el.classList.contains('viaje-card') ||
        el.classList.contains('como-item') ||
        el.classList.contains('testimonio-card')) {
      el.style.transitionDelay = ((cardIndex % 3) * 80) + 'ms';
      cardIndex++;
    }
    observer.observe(el);
  });
}


/* ============================================================
   6. FORMULARIO PRINCIPAL DE CONTACTO
   Validación básica y retroalimentación visual al enviar
   ============================================================ */
(function initContactForm() {
  const form = document.getElementById('form-contacto');
  if (!form) return;

  form.addEventListener('submit', function(e) {
    e.preventDefault();

    const btn = form.querySelector('.btn-submit');
    const originalText = btn.textContent;

    btn.textContent = 'Enviando…';
    btn.disabled = true;

    // Simular envío (reemplazar con fetch/API real)
    setTimeout(function() {
      btn.textContent = '¡Mensaje enviado!';
      btn.style.backgroundColor = '#2a9d5c';

      setTimeout(function() {
        form.reset();
        btn.textContent = originalText;
        btn.style.backgroundColor = '';
        btn.disabled = false;
      }, 2500);
    }, 1200);
  });
})();


/* ============================================================
   7. PARALLAX EN EL HERO
   Target real: div.hero-bg — el div con background-image.
   (section.hero no tiene background-image; el fondo está
    en el div hijo .hero-bg.)
   Factor 0.35 → la imagen se mueve al 35% de la velocidad
   del scroll, creando profundidad perceptible.
   Desactivado en móvil (<768px) y prefers-reduced-motion.
   ============================================================ */
function initParallax() {
  // Selector correcto: el div que contiene la background-image
  var heroBg = document.querySelector('.hero-bg');
  if (!heroBg) return;

  // Media query para desactivar en móvil
  var mqDesktop = window.matchMedia('(min-width: 769px)');
  var ticking   = false;

  function applyParallax() {
    if (mqDesktop.matches) {
      heroBg.style.backgroundPositionY =
        'calc(50% + ' + (window.scrollY * 0.35) + 'px)';
    } else {
      // En móvil restaurar la posición original (el CSS ya lo hace
      // con !important, pero limpiamos el inline style también)
      heroBg.style.backgroundPositionY = '';
    }
    ticking = false;
  }

  window.addEventListener('scroll', function() {
    if (!ticking) {
      requestAnimationFrame(applyParallax);
      ticking = true;
    }
  }, { passive: true });
}




/* ============================================================
   8. HERO ENTRANCE ANIMATION
   Añade .hero--entered al .hero-content para activar
   las transiciones CSS escalonadas del eyebrow, título, etc.
   ============================================================ */
function initHeroEntrance() {
  var heroContent = document.querySelector('.hero-content');
  if (!heroContent) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    heroContent.classList.add('hero--entered');
    return;
  }

  requestAnimationFrame(function() {
    setTimeout(function() {
      heroContent.classList.add('hero--entered');
    }, 80);
  });
}


/* ============================================================
   9. STORY PANELS — SCROLL REVEAL + PARALLAX
   Observa elementos .reveal-story y añade .story--visible
   cuando entran en el viewport.
   Parallax suave en los fondos de los paneles (solo desktop).
   ============================================================ */
function initStoryPanels() {
  var storyEls = document.querySelectorAll('.reveal-story, .story-bridge__inner');
  if (!storyEls.length) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    storyEls.forEach(function(el) { el.classList.add('story--visible'); });
    return;
  }

  var revealObserver = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('story--visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.18 });

  storyEls.forEach(function(el) { revealObserver.observe(el); });

  // Parallax suave en fondos de paneles (solo desktop)
  var panelBgs = document.querySelectorAll('.story-panel__bg');
  if (!panelBgs.length) return;

  var mqDesktop = window.matchMedia('(min-width: 769px)');
  var ticking   = false;

  function applyStoryParallax() {
    if (!mqDesktop.matches) {
      panelBgs.forEach(function(bg) { bg.style.backgroundPositionY = ''; });
      ticking = false;
      return;
    }

    panelBgs.forEach(function(bg) {
      var rect = bg.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      var panelCenter = rect.top + rect.height / 2;
      var viewCenter  = window.innerHeight / 2;
      var offset      = (panelCenter - viewCenter) * 0.25;
      bg.style.backgroundPositionY = 'calc(50% + ' + offset + 'px)';
    });

    ticking = false;
  }

  window.addEventListener('scroll', function() {
    if (!ticking) {
      requestAnimationFrame(applyStoryParallax);
      ticking = true;
    }
  }, { passive: true });

  applyStoryParallax();
}


/* ============================================================
   INICIALIZACIÓN — DOMContentLoaded
   Story scrollytelling: js/story-scrollytelling.js
   ============================================================ */
document.addEventListener('DOMContentLoaded', function() {
  if (typeof window.initStoryScrollytelling === 'function') {
    window.initStoryScrollytelling();
  }
  initScrollReveal();
  initParallax();
});
