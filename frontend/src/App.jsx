import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const hoy = () => new Date().toISOString().slice(0, 10);

function Campo({ label, children }) {
  return <label className="campo"><span>{label}</span>{children}</label>;
}

function Mensaje({ tipo = 'info', texto }) {
  if (!texto) return null;
  return <div className={`mensaje ${tipo}`} role="status">{texto}</div>;
}

function nombreLugar(lugares, lugarId, lugarObj) {
  if (lugarObj?.nombre) return lugarObj.nombre;
  const l = lugares.find((x) => String(x.id) === String(lugarId));
  return l?.nombre || `Lugar #${lugarId}`;
}

export function App() {
  const [vista, setVista] = useState('login');
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const [login, setLogin] = useState({ email: '', password: '' });
  const [registro, setRegistro] = useState({ nombre: '', email: '', password: '' });

  const [medicos, setMedicos] = useState([]);
  const [medicoId, setMedicoId] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [lugarId, setLugarId] = useState('');
  const [lugaresDisponibles, setLugaresDisponibles] = useState([]);
  const [disponibilidad, setDisponibilidad] = useState(null);

  const [turnos, setTurnos] = useState([]);
  const [paginacion, setPaginacion] = useState(null);

  const [usuarios, setUsuarios] = useState([]);
  const [filtroRol, setFiltroRol] = useState('');
  const [editUsuario, setEditUsuario] = useState(null);
  const [formUsuario, setFormUsuario] = useState({ nombre: '', email: '', password: '', activo: true, especialidad: '', matricula: '' });

  const [lugaresMedico, setLugaresMedico] = useState([]);
  const [bloques, setBloques] = useState([]);
  const [formLugar, setFormLugar] = useState({ nombre: '', direccion: '' });
  const [editLugar, setEditLugar] = useState(null);
  const [formBloque, setFormBloque] = useState({ lugarId: '', diaSemana: '1', horaInicio: '09:00', horaFin: '12:00', duracionMinutos: '30' });
  const [editBloque, setEditBloque] = useState(null);

  const esPaciente = usuario?.rol === 'paciente';
  const esMedico = usuario?.rol === 'medico';
  const esAdmin = usuario?.rol === 'admin';

  const limpiarMensajes = () => { setError(''); setOk(''); };
  const conCarga = async (fn) => { limpiarMensajes(); setCargando(true); try { await fn(); } catch (e) { setError(e.message); } finally { setCargando(false); } };

  async function cargarMedicos() {
    const res = await api.medicos({ limit: 100 });
    const items = res.data?.items || [];
    setMedicos(items);
    if (!medicoId && items[0]) setMedicoId(String(items[0].id));
    return items;
  }

  async function cargarTurnos() {
    const res = await api.misTurnos({ page: 1, limit: 50 });
    setTurnos(res.data?.items || []);
    setPaginacion(res.data?.pagination || null);
  }

  async function cargarUsuarios(rol = filtroRol) {
    const params = { limit: 100 };
    if (rol) params.rol = rol;
    const res = await api.usuarios(params);
    setUsuarios(res.data?.items || []);
  }

  async function cargarLugaresMedico() {
    const res = await api.lugares({ limit: 100 });
    const items = res.data?.items || [];
    setLugaresMedico(items);
    if (!formBloque.lugarId && items[0]) setFormBloque((f) => ({ ...f, lugarId: String(items[0].id) }));
  }

  async function cargarBloques() {
    const res = await api.bloques({ limit: 100 });
    setBloques(res.data?.items || []);
  }

  async function cargarLugaresDelMedico(id) {
    if (!id) { setLugaresDisponibles([]); setLugarId(''); return; }
    try {
      const res = await api.disponibilidad(id, {});
      const lugares = res.data?.lugares || [];
      setLugaresDisponibles(lugares);
      setLugarId((actual) => (actual && lugares.some((l) => String(l.id) === String(actual)) ? actual : ''));
    } catch { setLugaresDisponibles([]); }
  }

  useEffect(() => {
    if (!usuario) return;
    (async () => {
      try {
        await cargarMedicos();
        await cargarTurnos();
        if (usuario.rol === 'admin') await cargarUsuarios('');
        if (usuario.rol === 'medico') { await cargarLugaresMedico(); await cargarBloques(); }
      } catch (e) { setError(e.message); }
    })();
  }, [usuario]);

  useEffect(() => { if (usuario && medicoId) cargarLugaresDelMedico(medicoId); }, [usuario, medicoId]);

  async function onLogin(e) {
    e.preventDefault();
    await conCarga(async () => {
      const res = await api.login(login);
      setUsuario(res.data);
      setOk(res.message || `Sesión iniciada como ${res.data?.rol || 'usuario'}.`);
    });
  }

  async function onRegistro(e) {
    e.preventDefault();
    await conCarga(async () => {
      const res = await api.register(registro);
      setOk(res?.message || 'Paciente registrado correctamente. Ya podés iniciar sesión.');
      setVista('login');
      setLogin({ email: registro.email, password: registro.password });
    });
  }

  async function onLogout() {
    setError('');
    try {
      const res = await api.logout();
      setUsuario(null); setMedicos([]); setDisponibilidad(null); setTurnos([]); setUsuarios([]);
      setLugaresMedico([]); setBloques([]); setVista('login');
      setOk(res?.message || 'Sesión cerrada.');
    } catch (e) { setOk(''); setError(e.message); }
  }

  async function consultarDisponibilidad() {
    await conCarga(async () => {
      const params = {};
      if (fecha) params.fecha = fecha;
      if (lugarId) params.lugarId = lugarId;
      const res = await api.disponibilidad(medicoId, params);
      setDisponibilidad(res.data);
      setLugaresDisponibles(res.data?.lugares || []);
    });
  }

  async function reservar(slot, bloque) {
    await conCarga(async () => {
      const res = await api.crearTurno({
        medicoId: Number(medicoId),
        bloqueId: bloque.id,
        lugarId: bloque.lugarId,
        fecha: disponibilidad?.fecha || fecha,
        horaInicio: slot.horaInicio,
      });
      setOk(res?.message || 'Turno reservado.');
      await consultarDisponibilidad();
      await cargarTurnos();
    });
  }

  async function cancelar(id) {
    await conCarga(async () => {
      const res = await api.cancelarTurno(id);
      setOk(res?.message || 'Turno cancelado.');
      await cargarTurnos();
      if (disponibilidad) await consultarDisponibilidad();
    });
  }

  async function guardarUsuario(e) {
    e.preventDefault();
    if (!editUsuario) return;
    await conCarga(async () => {
      const body = { nombre: formUsuario.nombre, email: formUsuario.email, activo: Boolean(formUsuario.activo) };
      if (formUsuario.password) body.password = formUsuario.password;
      const res = await api.editarUsuario(editUsuario.id, body);
      if (editUsuario.rol === 'medico' && editUsuario.medicoId) {
        const medBody = {};
        if (formUsuario.especialidad) medBody.especialidad = formUsuario.especialidad;
        if (formUsuario.matricula) medBody.matricula = formUsuario.matricula;
        if (Object.keys(medBody).length) await api.editarMedico(editUsuario.medicoId, medBody);
      }
      setOk(res?.message || 'Usuario actualizado.');
      setEditUsuario(null);
      await cargarUsuarios();
      await cargarMedicos();
    });
  }

  async function borrarUsuario(u) {
    if (!confirm(`¿Desactivar usuario ${u.nombre}?`)) return;
    await conCarga(async () => {
      const res = await api.eliminarUsuario(u.id);
      setOk(res?.message || 'Usuario desactivado.');
      await cargarUsuarios();
      await cargarMedicos();
    });
  }

  async function guardarLugar(e) {
    e.preventDefault();
    await conCarga(async () => {
      const res = editLugar
        ? await api.editarLugar(editLugar.id, formLugar)
        : await api.crearLugar(formLugar);
      setOk(res?.message || (editLugar ? 'Lugar actualizado.' : 'Lugar creado.'));
      setEditLugar(null); setFormLugar({ nombre: '', direccion: '' });
      await cargarLugaresMedico();
    });
  }

  async function borrarLugar(l) {
    if (!confirm(`¿Desactivar lugar ${l.nombre}?`)) return;
    await conCarga(async () => {
      const res = await api.eliminarLugar(l.id);
      setOk(res?.message || 'Lugar desactivado.');
      await cargarLugaresMedico(); await cargarBloques();
    });
  }

  async function guardarBloque(e) {
    e.preventDefault();
    await conCarga(async () => {
      const body = {
        lugarId: Number(formBloque.lugarId),
        diaSemana: Number(formBloque.diaSemana),
        horaInicio: formBloque.horaInicio,
        horaFin: formBloque.horaFin,
        duracionMinutos: Number(formBloque.duracionMinutos),
      };
      const res = editBloque ? await api.editarBloque(editBloque.id, body) : await api.crearBloque(body);
      setOk(res?.message || (editBloque ? 'Bloque actualizado.' : 'Bloque creado.'));
      setEditBloque(null);
      setFormBloque((f) => ({ ...f, diaSemana: '1', horaInicio: '09:00', horaFin: '12:00', duracionMinutos: '30' }));
      await cargarBloques();
    });
  }

  async function borrarBloque(b) {
    if (!confirm(`¿Desactivar bloque #${b.id}?`)) return;
    await conCarga(async () => {
      const res = await api.eliminarBloque(b.id);
      setOk(res?.message || 'Bloque desactivado.');
      await cargarBloques();
    });
  }

  const slots = useMemo(() => {
    if (!disponibilidad?.bloques) return [];
    return disponibilidad.bloques.flatMap((b) => (b.slots || []).map((s) => ({ ...s, bloque: b })));
  }, [disponibilidad]);

  const turnosVisibles = useMemo(() => {
    if (!esPaciente) return turnos;
    return turnos.filter((t) => t.estado === 'reservado');
  }, [turnos, esPaciente]);

  if (!usuario) {
    return (
      <div className="contenedor">
        <header className="hero"><h1>Turnero Médico</h1></header>
        <div className="panel auth">
          <div className="tabs">
            <button className={vista === 'login' ? 'activo' : ''} onClick={() => setVista('login')}>Iniciar sesión</button>
            <button className={vista === 'registro' ? 'activo' : ''} onClick={() => setVista('registro')}>Registro paciente</button>
          </div>
          <Mensaje tipo="error" texto={error} /><Mensaje tipo="ok" texto={ok} />
          {vista === 'login' ? (
            <form onSubmit={onLogin} className="form">
              <Campo label="Email"><input type="email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} required /></Campo>
              <Campo label="Contraseña"><input type="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} required /></Campo>
              <button disabled={cargando} type="submit">{cargando ? 'Ingresando...' : 'Ingresar'}</button>
            </form>
          ) : (
            <form onSubmit={onRegistro} className="form">
              <Campo label="Nombre"><input value={registro.nombre} onChange={(e) => setRegistro({ ...registro, nombre: e.target.value })} required /></Campo>
              <Campo label="Email"><input type="email" value={registro.email} onChange={(e) => setRegistro({ ...registro, email: e.target.value })} required /></Campo>
              <Campo label="Contraseña"><input type="password" value={registro.password} onChange={(e) => setRegistro({ ...registro, password: e.target.value })} required /></Campo>
              <button disabled={cargando} type="submit">{cargando ? 'Registrando...' : 'Registrarme'}</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="contenedor">
      <header className="barra">
        <div><h1>Turnero Médico</h1><p>{usuario.nombre} — <strong>{usuario.rol}</strong></p></div>
        <button className="secundario" onClick={onLogout}>Cerrar sesión</button>
      </header>
      <Mensaje tipo="error" texto={error} /><Mensaje tipo="ok" texto={ok} />

      <div className="grid">
        <section className="panel">
          <h2>Disponibilidad</h2>
          <div className="form inline">
            <Campo label="Médico">
              <select value={medicoId} onChange={(e) => { setMedicoId(e.target.value); setDisponibilidad(null); }}>
                <option value="">Seleccionar</option>
                {medicos.map((m) => <option key={m.id} value={m.id}>{m.usuario?.nombre || `Médico ${m.id}`} — {m.especialidad}</option>)}
              </select>
            </Campo>
            <Campo label="Lugar">
              <select value={lugarId} onChange={(e) => setLugarId(e.target.value)} disabled={!medicoId}>
                <option value="">Todos los lugares</option>
                {lugaresDisponibles.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </select>
            </Campo>
            <Campo label="Fecha"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
            <button onClick={consultarDisponibilidad} disabled={cargando || !medicoId || !fecha}>Consultar</button>
          </div>

          {disponibilidad && (
            <div className="resultado">
              <p><strong>Lugares:</strong> {disponibilidad.lugares?.map((l) => `${l.nombre} (${l.direccion})`).join(' | ') || 'Sin lugares'}</p>
              <div className="slots">
                {slots.length === 0 && <p className="muted">No hay slots para la fecha seleccionada.</p>}
                {slots.map((s) => (
                  <div key={`${s.bloque.id}-${s.horaInicio}`} className={`slot ${s.disponible ? 'disponible' : 'ocupado'}`}>
                    <div>
                      <strong>{s.horaInicio} - {s.horaFin}</strong>
                      <div className="muted">Lugar: {nombreLugar(disponibilidad.lugares || [], s.bloque.lugarId)}</div>
                    </div>
                    {esPaciente && s.disponible
                      ? <button onClick={() => reservar(s, s.bloque)} disabled={cargando}>Reservar</button>
                      : <span className="badge">{s.disponible ? 'disponible' : 'no disponible'}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="panel">
          <h2>{esPaciente ? 'Mis turnos reservados' : 'Turnos'}</h2>
          <button className="secundario" onClick={() => conCarga(cargarTurnos)} disabled={cargando}>Actualizar</button>
          {paginacion && <p className="muted">Total: {paginacion.total}</p>}
          <div className="lista">
            {turnosVisibles.length === 0 && <p className="muted">No hay turnos para mostrar.</p>}
            {turnosVisibles.map((t) => (
              <article key={t.id} className="turno">
                <div>
                  <strong>#{t.id} — {t.fecha} {t.horaInicio}-{t.horaFin}</strong>
                  <div className="muted">Estado: {t.estado} · Médico: {t.medico?.usuario?.nombre || t.medicoId}</div>
                  <div className="muted">Paciente: {t.paciente?.nombre || t.pacienteId}</div>
                  <div className="muted">Lugar: {t.lugar?.nombre || nombreLugar(lugaresDisponibles, t.lugarId, t.lugar)}</div>
                </div>
                {t.estado === 'reservado' && <button className="peligro" onClick={() => cancelar(t.id)} disabled={cargando}>Cancelar</button>}
              </article>
            ))}
          </div>
        </section>
      </div>

      {esAdmin && (
        <section className="panel" style={{ marginTop: 20 }}>
          <h2>Administración de usuarios</h2>
          <div className="form inline">
            <Campo label="Filtrar rol">
              <select value={filtroRol} onChange={async (e) => { const r = e.target.value; setFiltroRol(r); await conCarga(() => cargarUsuarios(r)); }}>
                <option value="">Todos</option>
                <option value="paciente">Pacientes</option>
                <option value="medico">Médicos</option>
                <option value="admin">Admins</option>
              </select>
            </Campo>
            <button className="secundario" onClick={() => conCarga(() => cargarUsuarios(filtroRol))} disabled={cargando}>Actualizar</button>
          </div>
          <div className="lista">
            {usuarios.map((u) => (
              <article key={u.id} className="turno">
                <div>
                  <strong>#{u.id} {u.nombre}</strong>
                  <div className="muted">{u.email} · rol: {u.rol} · activo: {String(u.activo)}{u.medicoId ? ` · medicoId: ${u.medicoId}` : ''}</div>
                </div>
                <div className="acciones">
                  <button className="secundario" onClick={() => {
                    const med = medicos.find((m) => String(m.usuarioId) === String(u.id) || String(m.id) === String(u.medicoId));
                    setEditUsuario(u);
                    setFormUsuario({ nombre: u.nombre, email: u.email, password: '', activo: u.activo, especialidad: med?.especialidad || '', matricula: med?.matricula || '' });
                  }}>Editar</button>
                  <button className="peligro" onClick={() => borrarUsuario(u)} disabled={cargando || !u.activo}>Desactivar</button>
                </div>
              </article>
            ))}
          </div>
          {editUsuario && (
            <form onSubmit={guardarUsuario} className="form" style={{ marginTop: 16 }}>
              <h3>Editar usuario #{editUsuario.id} ({editUsuario.rol})</h3>
              <Campo label="Nombre"><input value={formUsuario.nombre} onChange={(e) => setFormUsuario({ ...formUsuario, nombre: e.target.value })} required /></Campo>
              <Campo label="Email"><input type="email" value={formUsuario.email} onChange={(e) => setFormUsuario({ ...formUsuario, email: e.target.value })} required /></Campo>
              <Campo label="Nueva contraseña (opcional)"><input type="password" value={formUsuario.password} onChange={(e) => setFormUsuario({ ...formUsuario, password: e.target.value })} /></Campo>
              <Campo label="Activo">
                <select value={String(formUsuario.activo)} onChange={(e) => setFormUsuario({ ...formUsuario, activo: e.target.value === 'true' })}>
                  <option value="true">true</option><option value="false">false</option>
                </select>
              </Campo>
              {editUsuario.rol === 'medico' && <>
                <Campo label="Especialidad"><input value={formUsuario.especialidad} onChange={(e) => setFormUsuario({ ...formUsuario, especialidad: e.target.value })} /></Campo>
                <Campo label="Matrícula"><input value={formUsuario.matricula} onChange={(e) => setFormUsuario({ ...formUsuario, matricula: e.target.value })} /></Campo>
              </>}
              <div className="acciones"><button type="submit" disabled={cargando}>Guardar</button><button type="button" className="secundario" onClick={() => setEditUsuario(null)}>Cancelar</button></div>
            </form>
          )}
        </section>
      )}

      {esMedico && (
        <div className="grid" style={{ marginTop: 20 }}>
          <section className="panel">
            <h2>Lugares de atención</h2>
            <form onSubmit={guardarLugar} className="form">
              <Campo label="Nombre"><input value={formLugar.nombre} onChange={(e) => setFormLugar({ ...formLugar, nombre: e.target.value })} required /></Campo>
              <Campo label="Dirección"><input value={formLugar.direccion} onChange={(e) => setFormLugar({ ...formLugar, direccion: e.target.value })} required /></Campo>
              <div className="acciones">
                <button type="submit" disabled={cargando}>{editLugar ? 'Guardar lugar' : 'Crear lugar'}</button>
                {editLugar && <button type="button" className="secundario" onClick={() => { setEditLugar(null); setFormLugar({ nombre: '', direccion: '' }); }}>Cancelar</button>}
              </div>
            </form>
            <div className="lista">
              {lugaresMedico.map((l) => (
                <article key={l.id} className="turno">
                  <div><strong>{l.nombre}</strong><div className="muted">{l.direccion} · activo: {String(l.activo)}</div></div>
                  <div className="acciones">
                    <button className="secundario" onClick={() => { setEditLugar(l); setFormLugar({ nombre: l.nombre, direccion: l.direccion }); }}>Editar</button>
                    <button className="peligro" onClick={() => borrarLugar(l)} disabled={cargando}>Desactivar</button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="panel">
            <h2>Bloques horarios</h2>
            <form onSubmit={guardarBloque} className="form">
              <Campo label="Lugar">
                <select value={formBloque.lugarId} onChange={(e) => setFormBloque({ ...formBloque, lugarId: e.target.value })} required>
                  <option value="">Seleccionar lugar</option>
                  {lugaresMedico.filter((l) => l.activo).map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                </select>
              </Campo>
              <Campo label="Día semana (0=Dom..6=Sáb)">
                <input type="number" min="0" max="6" value={formBloque.diaSemana} onChange={(e) => setFormBloque({ ...formBloque, diaSemana: e.target.value })} required />
              </Campo>
              <Campo label="Hora inicio"><input type="time" value={formBloque.horaInicio} onChange={(e) => setFormBloque({ ...formBloque, horaInicio: e.target.value })} required /></Campo>
              <Campo label="Hora fin"><input type="time" value={formBloque.horaFin} onChange={(e) => setFormBloque({ ...formBloque, horaFin: e.target.value })} required /></Campo>
              <Campo label="Duración (min)"><input type="number" min="5" step="5" value={formBloque.duracionMinutos} onChange={(e) => setFormBloque({ ...formBloque, duracionMinutos: e.target.value })} required /></Campo>
              <div className="acciones">
                <button type="submit" disabled={cargando}>{editBloque ? 'Guardar bloque' : 'Crear bloque'}</button>
                {editBloque && <button type="button" className="secundario" onClick={() => setEditBloque(null)}>Cancelar</button>}
              </div>
            </form>
            <div className="lista">
              {bloques.map((b) => (
                <article key={b.id} className="turno">
                  <div>
                    <strong>Bloque #{b.id}</strong>
                    <div className="muted">Día {b.diaSemana} · {b.horaInicio}-{b.horaFin} · {b.duracionMinutos} min</div>
                    <div className="muted">Lugar: {nombreLugar(lugaresMedico, b.lugarId)} · activo: {String(b.activo)}</div>
                  </div>
                  <div className="acciones">
                    <button className="secundario" onClick={() => { setEditBloque(b); setFormBloque({ lugarId: String(b.lugarId), diaSemana: String(b.diaSemana), horaInicio: b.horaInicio, horaFin: b.horaFin, duracionMinutos: String(b.duracionMinutos) }); }}>Editar</button>
                    <button className="peligro" onClick={() => borrarBloque(b)} disabled={cargando}>Desactivar</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
