document.addEventListener('DOMContentLoaded', async () => {
  const currentPath = window.location.pathname;
  
  if (currentPath.includes('login.html')) {
    setupLogin();
  } else if (currentPath.includes('register.html')) {
    setupRegister();
  } else if (currentPath.includes('dashboard.html')) {
    await checkAuth();
    setupDashboard();
  }
});
// --- LOGIN ---
  function setupLogin() {
    const form = document.getElementById('loginForm');
    const message = document.getElementById('message');
    
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      
      // Demo local (opcional, bypassa Supabase)
      if (email === 'admin@local.com' && password === 'admin') {
        localStorage.setItem('demo_user', 'admin');
        window.location.href = 'dashboard.html';
        return;
      }
      
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      
      if (error) {
        message.textContent = 'Error: ' + error.message;
        message.style.color = 'red';
      } else {
        window.location.href = 'dashboard.html';
      }
    });
    
    document.getElementById('forgotPassword').addEventListener('click', async () => {
      const email = prompt('Ingresa tu email para recuperar contraseña:');
      if (email) {
        const { error } = await sb.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + '/dashboard.html'
        });
        alert(error ? 'Error: ' + error.message : 'Revisa tu email para recuperar la contraseña');
      }
    });
  }

  // --- REGISTRO ---
  function setupRegister() {
    const form = document.getElementById('registerForm');
    const message = document.getElementById('message');
    
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = document.getElementById('fullName').value;
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      
      const { data, error } = await sb.auth.signUp({ email, password });
      
      if (error) {
        message.textContent = 'Error: ' + error.message;
        message.style.color = 'red';
      } else {
        if (data.user) {
          await sb.from('user_profiles').insert({
            id: data.user.id,
            full_name: fullName,
            role: 'user'
          });
        }
        message.textContent = 'Registro exitoso. Revisa tu email.';
        message.style.color = 'green';
        setTimeout(() => window.location.href = 'login.html', 3000);
      }
    });
  }

  // --- DASHBOARD ---
  async function checkAuth() {
    const demoUser = localStorage.getItem('demo_user');
    if (demoUser) return;
    
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      window.location.href = 'login.html';
    }
  }

  function setupDashboard() {
    loadSyncConfig();
    checkServerStatus();
    
    document.getElementById('logout').addEventListener('click', async () => {
      localStorage.removeItem('demo_user');
      await sb.auth.signOut();
      window.location.href = 'login.html';
    });
    
    document.getElementById('addWindow').addEventListener('click', addTimeWindow);
    document.getElementById('syncConfigForm').addEventListener('submit', (e) => {
      e.preventDefault();
      saveSyncConfig();
    });
    document.getElementById('manualSync').addEventListener('click', manualSync);
  }

  // --- CONFIGURACIÓN ---
  function loadSyncConfig() {
    const config = JSON.parse(localStorage.getItem('syncConfig') || '{}');
    document.getElementById('syncEnabled').checked = config.enabled !== false;
    
    const container = document.getElementById('windowsContainer');
    container.innerHTML = '';
    
    if (config.windows && config.windows.length > 0) {
      config.windows.forEach(w => addTimeWindow(w));
    } else {
      addTimeWindow();
    }
  }

  function addTimeWindow(data = {}) {
    const container = document.getElementById('windowsContainer');
    const row = document.createElement('div');
    row.className = 'window-row';
    row.innerHTML = `
      <input type="time" class="start-time" value="${data.start || '08:00'}">
      <span>a</span>
      <input type="time" class="end-time" value="${data.end || '10:00'}">
      <label>
        <input type="checkbox" class="require-wifi" ${data.requireWifi !== false ? 'checked' : ''}>
        Solo WiFi
      </label>
      <button type="button" class="remove-window">Eliminar</button>
    `;
    row.querySelector('.remove-window').addEventListener('click', () => row.remove());
    container.appendChild(row);
  }
  function saveSyncConfig() {
    const windows = Array.from(document.querySelectorAll('.window-row')).map(row => ({
      start: row.querySelector('.start-time').value,
      end: row.querySelector('.end-time').value,
      requireWifi: row.querySelector('.require-wifi').checked
    }));
    
    const config = {
      enabled: document.getElementById('syncEnabled').checked,
      windows,
      lastSyncDate: null
    };
    
    localStorage.setItem('syncConfig', JSON.stringify(config));
    alert('Configuración guardada');
  }
  // --- ESTADO DEL SERVIDOR (Vía RPC) ---
  async function checkServerStatus() {
    const { data, error } = await sb.rpc('get_server_status');
    const statusDiv = document.getElementById('serverStatus');
    
    if (error || !data || data.length === 0) {
      statusDiv.textContent = 'Servidor: No configurado';
      statusDiv.style.color = 'orange';
      return;
    }
    
    const server = data[0];
    const heartbeatAge = (new Date() - new Date(server.last_heartbeat)) / 1000 / 60;
    const isOnline = server.status_online && heartbeatAge <= 20;
    
    statusDiv.textContent = `Servidor: ${isOnline ? 'En línea' : 'Fuera de línea'}`;
    statusDiv.style.color = isOnline ? 'green' : 'red';
  }
  // --- SINCRONIZACIÓN MANUAL ---
  async function manualSync() {
    const config = JSON.parse(localStorage.getItem('syncConfig') || '{}');
    const lastSync = config.lastSyncDate ? new Date(config.lastSyncDate) : null;
    const today = new Date().toDateString();
    
    if (lastSync && lastSync.toDateString() === today) {
      alert('Ya se realizó una sincronización hoy');
      return;
    }
    
    const { data: servers } = await sb.rpc('get_server_status');
    
    if (!servers || servers.length === 0) {
      alert('No hay servidor configurado');
      return;
    }
    
    const server = servers[0];
    const heartbeatAge = (new Date() - new Date(server.last_heartbeat)) / 1000 / 60;
    
    if (!server.status_online || heartbeatAge > 20) {
      alert('Servidor fuera de línea (última conexión hace más de 20 min)');
      return;
    }
    
    alert('Sincronizando datos con: ' + server.tunnel_url);
    
    config.lastSyncDate = new Date().toISOString();
    localStorage.setItem('syncConfig', JSON.stringify(config));
    document.getElementById('pendingData').textContent = 'Datos pendientes: 0';
  }

// --- LÓGICA DE INSTALACIÓN PWA ---
let deferredPrompt;
let isInstalled = false;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  updateInstallButton();
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  isInstalled = true;
  updateInstallButton();
});

// Detectar si ya está instalada
if (window.matchMedia('(display-mode: standalone)').matches) {
  isInstalled = true;
}

function updateInstallButton() {
  const installBtn = document.getElementById('installBtn');
  if (!installBtn) return;
  
  if (isInstalled || !deferredPrompt) {
    installBtn.style.display = 'none';
  } else {
    installBtn.style.display = 'block';
  }
}

async function installApp() {
  if (!deferredPrompt) return;
  
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  
  if (outcome === 'accepted') {
    isInstalled = true;
    updateInstallButton();
  }
  
  deferredPrompt = null;
}

// Registrar Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });
      console.log('✓ Service Worker registrado:', registration.scope);
      
      // Forzar actualización
      registration.update();
    } catch (error) {
      console.error('✗ Error registrando Service Worker:', error);
    }
  });
}

// --- RUTA BASE DINÁMICA PARA GITHUB PAGES ---
// Detecta automáticamente si estás en "https://thatwriter.github.io/" o "https://thatwriter.github.io/nombre-repo/"
const basePath = (() => {
  const path = window.location.pathname;
  return path.endsWith('/') ? path : path.substring(0, path.lastIndexOf('/') + 1);
})();

// --- INYECCIÓN AUTOMÁTICA DE META TAGS PWA ---
function injectPWAMetaTags() {
  if (document.querySelector('link[rel="manifest"]')) return;
  
  const head = document.head;
  
  const metaTags = [
    { name: 'theme-color', content: '#2563eb' },
    { name: 'mobile-web-app-capable', content: 'yes' }, // Reemplaza al deprecated
    { name: 'apple-mobile-web-app-capable', content: 'yes' },
    { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
    { name: 'apple-mobile-web-app-title', content: 'CRM Local' }
  ];
  
  metaTags.forEach(meta => {
    const tag = document.createElement('meta');
    tag.name = meta.name;
    tag.content = meta.content;
    head.appendChild(tag);
  });
  
  // Usar la ruta base dinámica
  const manifestLink = document.createElement('link');
  manifestLink.rel = 'manifest';
  manifestLink.href = basePath + 'manifest.json'; 
  head.appendChild(manifestLink);
  
  const appleIcon = document.createElement('link');
  appleIcon.rel = 'apple-touch-icon';
  appleIcon.href = basePath + 'icon-192.png';
  head.appendChild(appleIcon);
}

// Llamar inmediatamente
injectPWAMetaTags();

// ... (aquí va el resto de tu código: beforeinstallprompt, etc.) ...

// Registrar Service Worker con ruta base dinámica
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(basePath + 'sw.js', { 
        scope: basePath 
      });
      console.log('✓ Service Worker registrado:', registration.scope);
    } catch (error) {
      console.error('✗ Error registrando Service Worker:', error);
    }
  });
}

// Llamar inmediatamente al cargar
injectPWAMetaTags();

// --- RENDERIZADO DEL HEADER ---
async function renderHeader() {
  const headerContainer = document.getElementById('app-header');
  if (!headerContainer) return;

  let isLoggedIn = false;
  if (localStorage.getItem('demo_user')) {
    isLoggedIn = true;
  } else {
    const { data: { session } } = await sb.auth.getSession();
    if (session) isLoggedIn = true;
  }

  const authLinks = isLoggedIn 
    ? `<a href="utilities.html" class="nav-link">Utilidades</a>
       <a href="dashboard.html" class="nav-link">Dashboard</a>
       <button id="installBtn" class="nav-btn install-btn" style="display: none;">📥 Instalar App</button>
       <button id="headerLogout" class="nav-btn">Cerrar Sesión</button>`
    : `<a href="utilities.html" class="nav-link">Utilidades</a>
       <a href="login.html" class="nav-link">Iniciar Sesión</a>
       <a href="register.html" class="nav-link">Registrarse</a>`;

  headerContainer.innerHTML = `
    <header class="main-header">
      <a href="index.html" class="logo">CRM Local</a>
      <button class="mobile-menu-btn" aria-label="Abrir menú">☰</button>
      <nav class="nav-menu">
        ${authLinks}
      </nav>
    </header>
  `;

  // Lógica del menú móvil
  const menuBtn = document.querySelector('.mobile-menu-btn');
  const navMenu = document.querySelector('.nav-menu');
  
  menuBtn.addEventListener('click', () => {
    navMenu.classList.toggle('active');
    menuBtn.textContent = navMenu.classList.contains('active') ? '✕' : '☰';
  });

  // Lógica de instalación
  const installBtn = document.getElementById('installBtn');
  if (installBtn) {
    installBtn.addEventListener('click', installApp);
    updateInstallButton();
  }

  // Lógica de cierre de sesión
  if (isLoggedIn) {
    document.getElementById('headerLogout').addEventListener('click', async () => {
      localStorage.removeItem('demo_user');
      await sb.auth.signOut();
      window.location.href = 'login.html';
    });
  }
}

// --- INICIALIZACIÓN ---
document.addEventListener('DOMContentLoaded', async () => {
  await renderHeader(); // <-- Agrega esta línea al inicio
  
  const currentPath = window.location.pathname;
  if (currentPath.includes('login.html')) {
    setupLogin();
  } else if (currentPath.includes('register.html')) {
    setupRegister();
  } else if (currentPath.includes('dashboard.html')) {
    await checkAuth();
    setupDashboard();
  }
});