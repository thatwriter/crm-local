// Autenticación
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

// LOGIN
function setupLogin() {
  const form = document.getElementById('loginForm');
  const message = document.getElementById('message');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    // Demo: admin/admin
    if (email === 'admin@local.com' && password === 'admin') {
      localStorage.setItem('demo_user', 'admin');
      window.location.href = 'dashboard.html';
      return;
    }
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    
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
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/reset-password.html'
      });
      alert(error ? 'Error: ' + error.message : 'Revisa tu email para recuperar contraseña');
    }
  });
}

// REGISTRO
function setupRegister() {
  const form = document.getElementById('registerForm');
  const message = document.getElementById('message');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password
    });
    
    if (error) {
      message.textContent = 'Error: ' + error.message;
      message.style.color = 'red';
    } else {
      // Crear perfil en user_profiles
      if (data.user) {
        await supabase.from('user_profiles').insert({
          id: data.user.id,
          full_name: fullName,
          role: 'user'
        });
      }
      message.textContent = 'Registro exitoso. Revisa tu email para confirmar.';
      message.style.color = 'green';
      setTimeout(() => window.location.href = 'login.html', 3000);
    }
  });
}

// DASHBOARD
async function checkAuth() {
  const demoUser = localStorage.getItem('demo_user');
  if (demoUser) return;
  
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.href = 'login.html';
  }
}

function setupDashboard() {
  loadSyncConfig();
  checkServerStatus();
  
  document.getElementById('logout').addEventListener('click', async () => {
    localStorage.removeItem('demo_user');
    await supabase.auth.signOut();
    window.location.href = 'login.html';
  });
  
  document.getElementById('addWindow').addEventListener('click', addTimeWindow);
  
  document.getElementById('syncConfigForm').addEventListener('submit', (e) => {
    e.preventDefault();
    saveSyncConfig();
  });
  
  document.getElementById('manualSync').addEventListener('click', manualSync);
}

// CONFIGURACIÓN DE SINCRONIZACIÓN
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
    lastSyncDate: null // Para controlar una sincronización por día
  };
  
  localStorage.setItem('syncConfig', JSON.stringify(config));
  alert('Configuración guardada');
}

// ESTADO DEL SERVIDOR
async function checkServerStatus() {
  const { data, error } = await supabase.rpc('get_server_status');
  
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

// SINCRONIZACIÓN MANUAL
async function manualSync() {
  const config = JSON.parse(localStorage.getItem('syncConfig') || '{}');
  const lastSync = config.lastSyncDate ? new Date(config.lastSyncDate) : null;
  const today = new Date().toDateString();
  
  if (lastSync && lastSync.toDateString() === today) {
    alert('Ya se realizó una sincronización hoy');
    return;
  }
  
  // Verificar servidor
  const { data: servers } = await supabase
    .from('server_registry')
    .select('*')
    .limit(1);
  
  if (!servers || servers.length === 0) {
    alert('No hay servidor configurado');
    return;
  }
  
  const server = servers[0];
  const heartbeatAge = (new Date() - new Date(server.last_heartbeat)) / 1000 / 60;
  
  if (!server.status_online || heartbeatAge > 20) {
    alert('Servidor fuera de línea');
    return;
  }
  
  // Simular envío de datos
  alert('Sincronizando datos con ' + server.tunnel_url);
  
  // Actualizar última sincronización
  config.lastSyncDate = new Date().toISOString();
  localStorage.setItem('syncConfig', JSON.stringify(config));
  
  document.getElementById('pendingData').textContent = 'Datos pendientes: 0';
}