const BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    const detalle = data?.error?.details;
    const detalleTexto = Array.isArray(detalle) ? ` (${detalle.join('; ')})` : '';
    const message = `${data?.error?.message || data?.message || `Error HTTP ${res.status}`}${detalleTexto}`;
    const error = new Error(message);
    error.status = res.status;
    error.code = data?.error?.code;
    error.data = data;
    throw error;
  }
  return data;
}

const q = (params = {}) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') s.set(k, v); });
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  medicos: (params = {}) => request(`/api/medicos${q(params)}`),
  editarMedico: (id, body) => request(`/api/medicos/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  eliminarMedico: (id) => request(`/api/medicos/${id}`, { method: 'DELETE' }),

  usuarios: (params = {}) => request(`/api/usuarios${q(params)}`),
  editarUsuario: (id, body) => request(`/api/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  eliminarUsuario: (id) => request(`/api/usuarios/${id}`, { method: 'DELETE' }),

  lugares: (params = {}) => request(`/api/lugares${q(params)}`),
  crearLugar: (body) => request('/api/lugares', { method: 'POST', body: JSON.stringify(body) }),
  editarLugar: (id, body) => request(`/api/lugares/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  eliminarLugar: (id) => request(`/api/lugares/${id}`, { method: 'DELETE' }),

  disponibilidad: (medicoId, params = {}) => request(`/api/disponibilidad/medicos/${medicoId}${q(params)}`),
  bloques: (params = {}) => request(`/api/disponibilidad/bloques${q(params)}`),
  crearBloque: (body) => request('/api/disponibilidad/bloques', { method: 'POST', body: JSON.stringify(body) }),
  editarBloque: (id, body) => request(`/api/disponibilidad/bloques/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  eliminarBloque: (id) => request(`/api/disponibilidad/bloques/${id}`, { method: 'DELETE' }),

  misTurnos: (params = {}) => request(`/api/turnos${q(params)}`),
  crearTurno: (body) => request('/api/turnos', { method: 'POST', body: JSON.stringify(body) }),
  cancelarTurno: (id) => request(`/api/turnos/${id}/cancelar`, { method: 'PATCH' }),
};
