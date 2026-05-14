const express = require('express');
const cors = require('cors');
const sql = require('mssql');
const jwt = require('jsonwebtoken');
const http = require('http');
const WebSocket = require('ws');
require('dotenv').config();

const app = express();{}
const port = process.env.PORT || 5001;

app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:5173', 'http://10.48.126.49:5173'],
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// CONEXIÓN A SQL SERVER LOCAL
// ============================================
const sql = require('mssql/msnodesqlv8');
const dbConfig = {
    connectionString: 'Server=localhost\\SQLEXPRESS;Database=Production_Testing;Trusted_Connection=true;TrustServerCertificate=true;Encrypt=false;',
    options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true }
};

let pool = null;
const connectDB = async () => {
    try {
        if (pool && pool.connected) return pool;
        pool = await sql.connect(dbConfig.connectionString);
        console.log('✅ SQL Server conectado');
        return pool;
    } catch (error) { console.error('❌ Error:', error.message); throw error; }
};

// WebSocket en puerto 5002
const wsServer = http.createServer();
const wss = new WebSocket.Server({ server: wsServer });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log('🔌 Cliente WebSocket conectado');
  ws.send(JSON.stringify({ type: 'CONNECTED', timestamp: new Date() }));
});

function broadcast(event, data) {
  const msg = JSON.stringify({ type: event, data, timestamp: new Date() });
  clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(msg); });
  console.log(`📡 Broadcast ${event}:`, data);
}

wsServer.listen(5002, () => console.log('🔌 WebSocket escuchando en puerto 5002'));

// ============================================
// FUNCIONES UNIFICADAS
// ============================================
async function loginEmpleado(codigo, tipo, area) {
    const result = await pool.request()
        .input('codigo', sql.VarChar, codigo.toUpperCase())
        .input('tipo', sql.VarChar, tipo)
        .input('area', sql.VarChar, area)
        .query(`SELECT id, codigo_original AS codigo, nombre, email, tipo, area, avatar, color, turno, especialidad, experiencia 
                FROM empleados WHERE codigo_original = @codigo AND tipo = @tipo AND area = @area AND activo = 1`);
    return result.recordset[0] || null;
}

async function getEmpleados(area, tipo) {
    let query = `SELECT id, codigo_original AS codigo, nombre, email, avatar, color, especialidad, experiencia, turno, created_at 
                 FROM empleados WHERE area = @area AND activo = 1`;
    if (tipo) query += ` AND tipo = @tipo`;
    query += ` ORDER BY nombre`;
    const result = await pool.request().input('area', sql.VarChar, area).input('tipo', sql.VarChar, tipo).query(query);
    return result.recordset;
}

async function getMaquinas(tipo) {
    const result = await pool.request().input('tipo', sql.VarChar, tipo)
        .query(`SELECT id, codigo, nombre, tipo, estado, eficiencia, velocidad, temperatura, tinta, 
                       operador_id, supervisor_id, lote_actual_id, color_hex AS color, activo
                FROM maquinas_unificadas WHERE tipo = @tipo AND activo = 1 ORDER BY id`);
    return result.recordset;
}

// ============================================
// REGISTRAR MOVIMIENTO MEJORADO (CON TIPO Y MOTIVO)
// ============================================
async function registrarMovimiento(loteId, loteCodigo, areaOrigen, areaDestino, operador, esReingreso = false, tipoMovimiento = 'normal', motivo = null, observaciones = null) {
    console.log('📝 registrarMovimiento:', { loteId, loteCodigo, areaOrigen, areaDestino, operador, tipoMovimiento, motivo });
    try {
        if (!areaDestino) areaDestino = 'Sistema';
        
        let reingreso = esReingreso;
        let numeroReingreso = 0;
        
        if (!reingreso && areaDestino) {
            const h = await pool.request()
                .input('loteId', sql.Int, loteId)
                .input('area', sql.VarChar, areaDestino)
                .query(`SELECT COUNT(*) AS v FROM movimientos_unificados WHERE lote_id = @loteId AND area_destino = @area`);
            if (h.recordset[0].v > 0) {
                reingreso = true;
                const reingresosCount = await pool.request()
                    .input('loteId', sql.Int, loteId)
                    .input('area', sql.VarChar, areaDestino)
                    .query(`SELECT COUNT(*) AS count FROM movimientos_unificados WHERE lote_id = @loteId AND area_destino = @area AND es_reingreso = 1`);
                numeroReingreso = reingresosCount.recordset[0].count + 1;
            }
        }
        
        let tiempo = null;
        if (areaOrigen) {
            const u = await pool.request()
                .input('loteId', sql.Int, loteId)
                .query(`SELECT TOP 1 fecha_hora FROM movimientos_unificados WHERE lote_id = @loteId ORDER BY fecha_hora DESC`);
            if (u.recordset.length > 0) {
                tiempo = Math.floor((new Date() - new Date(u.recordset[0].fecha_hora)) / 60000);
            }
        }
        
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('areaOrigen', sql.VarChar, areaOrigen || null)
            .input('areaDestino', sql.VarChar, areaDestino)
            .input('tipoMovimiento', sql.VarChar, tipoMovimiento)
            .input('esReingreso', sql.Bit, reingreso ? 1 : 0)
            .input('numeroReingreso', sql.Int, numeroReingreso)
            .input('operador', sql.VarChar, operador || 'Sistema')
            .input('tiempo', sql.Int, tiempo)
            .input('motivo', sql.VarChar, motivo || null)
            .input('obs', sql.Text, observaciones || '')
            .query(`INSERT INTO movimientos_unificados 
                    (lote_id, lote_codigo, area_origen, area_destino, tipo, es_reingreso, numero_reingreso, operador, tiempo_en_area, motivo, observaciones, fecha_hora)
                    VALUES 
                    (@loteId, @loteCodigo, @areaOrigen, @areaDestino, @tipoMovimiento, @esReingreso, @numeroReingreso, @operador, @tiempo, @motivo, @obs, GETDATE())`);
        
        broadcast('MOVIMIENTO_LOTE', { 
            loteId, 
            loteCodigo, 
            desde: areaOrigen, 
            hacia: areaDestino, 
            operador,
            tipoMovimiento,
            esReingreso: reingreso,
            numeroReingreso,
            motivo
        });
        
        return { success: true };
    } catch (error) { 
        console.error('Error movimiento:', error); 
        return { success: false }; 
    }
}

// ============================================
// AUTH
// ============================================
app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email y contraseña requeridos' });
    await connectDB();
    const r = await pool.request().input('email', sql.VarChar, email).input('pass', sql.VarChar, password)
        .query(`SELECT id, email, nombre, rol, avatar FROM usuarios WHERE email = @email AND password = @pass AND activo = 1`);
    if (r.recordset.length === 0) return res.status(401).json({ success: false, message: 'Credenciales inválidas' });
    const u = r.recordset[0];
    const token = jwt.sign({ id: u.id, email: u.email, rol: u.rol, nombre: u.nombre }, process.env.JWT_SECRET || 'tegra_secret_key_2026', { expiresIn: '8h' });
    res.json({ success: true, token, user: { id: u.id, email: u.email, nombre: u.nombre, rol: u.rol, avatar: u.avatar || u.nombre?.charAt(0) } });
});

app.post('/api/auth/login-by-code', async (req, res) => {
    const { codigo } = req.body;
    if (!codigo) return res.status(400).json({ success: false, message: 'Código requerido' });
    await connectDB();
    const r = await pool.request().input('codigo', sql.VarChar, codigo.toUpperCase())
        .query(`SELECT id, codigo_original AS codigo, nombre, email, tipo, area, avatar, color, turno, especialidad, experiencia 
                FROM empleados WHERE codigo_original = @codigo AND activo = 1`);
    if (r.recordset.length === 0) return res.status(401).json({ success: false, message: 'Código inválido' });
    const e = r.recordset[0];
    await pool.request().input('id', sql.Int, e.id).query(`UPDATE empleados SET ultimo_acceso = GETDATE() WHERE id = @id`);
    const token = jwt.sign({ id: e.id, codigo: e.codigo, nombre: e.nombre, tipo: e.tipo, area: e.area }, process.env.JWT_SECRET || 'tegra_secret_key_2026', { expiresIn: '8h' });
    res.json({ success: true, token, usuario: { id: e.id, codigo: e.codigo, nombre: e.nombre, email: e.email, tipo: e.tipo, area: e.area, avatar: e.avatar || e.nombre?.charAt(0).toUpperCase(), color: e.color || '#3b82f6', turno: e.turno, especialidad: e.especialidad, experiencia: e.experiencia } });
});

app.post('/api/auth/admin/login', async (req, res) => {
    const { password } = req.body;
    const adminPass = process.env.ADMIN_PASSWORD || 'TEGRA2026';
    if (password === adminPass) {
        const token = Buffer.from(JSON.stringify({ rol: 'admin', exp: Date.now() + 12*60*60*1000 })).toString('base64');
        return res.json({ success: true, token });
    }
    res.status(401).json({ success: false, message: 'Contraseña incorrecta' });
});

// ============================================
// LOGIN POR ÁREA
// ============================================
app.post('/api/diseno/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'disenador', 'diseno');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    const token = jwt.sign({ id: e.id, codigo: e.codigo, nombre: e.nombre, tipo: e.tipo, area: e.area }, process.env.JWT_SECRET || 'tegra_secret_key_2026', { expiresIn: '8h' });
    res.json({ success: true, token, disenador: e });
});
app.post('/api/sublimado/supervisor/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'supervisor', 'sublimado');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, supervisor: e });
});
app.post('/api/sublimado/operador/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'operador', 'sublimado');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, operador: e });
});
app.post('/api/plotter/supervisor/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'supervisor', 'plotter');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, supervisor: e });
});
app.post('/api/plotter/operador/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'operador', 'plotter');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, operador: e });
});
app.post('/api/rh/operadores/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'operador', 'rh');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, operador: e });
});
app.post('/api/calidad/inspector/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'inspector', 'calidad');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, inspector: e });
});

// ============================================
// ADMIN PANEL
// ============================================
const AREAS_VALIDAS = ['sublimado', 'plotter', 'rh', 'diseno', 'calidad'];
const TIPOS_VALIDOS = { operadores: 'operador', supervisores: 'supervisor' };

const verificarAdmin = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No autorizado' });
    try {
        const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
        if (decoded.rol !== 'admin') return res.status(403).json({ error: 'Acceso denegado' });
        next();
    } catch (e) { res.status(401).json({ error: 'Token inválido' }); }
};

app.get('/api/admin/:area/:tipo', verificarAdmin, async (req, res) => {
    const { area, tipo } = req.params;
    if (!AREAS_VALIDAS.includes(area)) return res.status(400).json({ error: 'Área inválida' });
    const tipoDB = TIPOS_VALIDOS[tipo];
    if (!tipoDB) return res.status(400).json({ error: 'Tipo inválido' });
    await connectDB();
    res.json(await getEmpleados(area, tipoDB));
});

app.post('/api/admin/:area/:tipo', verificarAdmin, async (req, res) => {
    const { area, tipo } = req.params;
    const { codigo, nombre, email, turno, especialidad, experiencia } = req.body;
    if (!AREAS_VALIDAS.includes(area)) return res.status(400).json({ error: 'Área inválida' });
    const tipoDB = TIPOS_VALIDOS[tipo];
    if (!tipoDB) return res.status(400).json({ error: 'Tipo inválido' });
    if (!codigo || !nombre) return res.status(400).json({ error: 'Código y nombre requeridos' });
    await connectDB();
    const exists = await pool.request().input('codigo', sql.VarChar, codigo.toUpperCase()).query(`SELECT id FROM empleados WHERE codigo_original = @codigo`);
    if (exists.recordset.length > 0) return res.status(400).json({ error: 'El código ya existe' });
    const avatar = nombre.substring(0, 2).toUpperCase();
    let color = '#3b82f6';
    if (area === 'sublimado') color = '#10b981';
    else if (area === 'plotter') color = '#10b981';
    else if (area === 'rh') color = '#ef4444';
    else if (area === 'diseno') color = '#8b5cf6';
    else if (area === 'calidad') color = '#22c55e';
    const result = await pool.request()
        .input('codigo', sql.VarChar, codigo.toUpperCase()).input('nombre', sql.VarChar, nombre)
        .input('email', sql.VarChar, email || null).input('tipo', sql.VarChar, tipoDB)
        .input('area', sql.VarChar, area).input('avatar', sql.VarChar, avatar)
        .input('color', sql.VarChar, color).input('turno', sql.VarChar, turno || 'Matutino')
        .input('especialidad', sql.VarChar, especialidad || null).input('experiencia', sql.Int, experiencia || 0)
        .query(`INSERT INTO empleados (codigo_original, nombre, email, tipo, area, avatar, color, turno, especialidad, experiencia, created_at)
                OUTPUT INSERTED.id, INSERTED.codigo_original AS codigo, INSERTED.nombre, INSERTED.email, INSERTED.avatar, INSERTED.color, INSERTED.turno
                VALUES (@codigo, @nombre, @email, @tipo, @area, @avatar, @color, @turno, @especialidad, @experiencia, GETDATE())`);
    res.json({ success: true, operador: result.recordset[0] });
});

app.delete('/api/admin/:area/:tipo/:id', verificarAdmin, async (req, res) => {
    const { area, tipo, id } = req.params;
    await connectDB();
    await pool.request().input('id', sql.Int, id).query(`DELETE FROM empleados WHERE id = @id`);
    res.json({ success: true, message: 'Eliminado' });
});

app.get('/api/admin/personal/resumen', verificarAdmin, async (req, res) => {
    await connectDB();
    const resumen = {};
    for (const area of AREAS_VALIDAS) {
        resumen[area] = { operadores: await getEmpleados(area, 'operador'), supervisores: await getEmpleados(area, 'supervisor') };
    }
    res.json({ success: true, resumen });
});

// ============================================
// DISEÑO
// ============================================
app.get('/api/diseno/lotes-publicos', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`
        SELECT id, codigo, ISNULL(producto,'Pendiente') AS producto, ISNULL(cliente,'Pendiente') AS cliente, 
               ISNULL(cantidad,100) AS cantidad, ISNULL(prioridad,'media') AS prioridad, 
               fecha_inicio AS fechaInicio, turno, ISNULL(progreso,0) AS progreso, estado 
        FROM lotes 
        WHERE area_actual = 'Diseño' 
          AND (disenador_asignado IS NULL OR disenador_asignado = 0) 
          AND (tipo_asignacion IS NULL OR tipo_asignacion != 'privada')
          AND estado IN ('pendiente', 'en_proceso')
        ORDER BY CASE prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END, fecha_inicio ASC
    `);
    console.log('📋 Lotes públicos encontrados:', r.recordset.length);
    res.json(r.recordset);
});

app.get('/api/diseno/buzon-privado/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`
        SELECT id, codigo, ISNULL(producto,'Pendiente') AS producto, ISNULL(cliente,'Pendiente') AS cliente, 
               ISNULL(cantidad,100) AS cantidad, ISNULL(prioridad,'media') AS prioridad, 
               fecha_inicio AS fechaInicio, fecha_asignacion AS fechaAsignacion, turno, 
               ISNULL(progreso,0) AS progreso, estado, disenador_nombre AS disenadorNombre, 
               tipo_asignacion AS tipoAsignacion, notas 
        FROM lotes 
        WHERE area_actual = 'Diseño' AND disenador_asignado = @id AND tipo_asignacion = 'privada' AND estado != 'completado' 
        ORDER BY fecha_asignacion DESC
    `);
    res.json(r.recordset);
});

app.get('/api/diseno/mis-lotes/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`
        SELECT id, codigo, producto, cliente, cantidad, prioridad, fecha_asignacion AS fechaAsignacion, 
               DATEDIFF(MINUTE, fecha_asignacion, GETDATE()) AS tiempoActual 
        FROM lotes WHERE disenador_asignado = @id AND estado = 'en_proceso' AND area_actual = 'Diseño'
    `);
    res.json(r.recordset);
});

app.get('/api/diseno/estadisticas/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`
        SELECT COUNT(CASE WHEN estado='en_proceso' THEN 1 END) AS enProceso, 
               COUNT(CASE WHEN estado='completado' THEN 1 END) AS completados, 
               AVG(CASE WHEN tiempo_real IS NOT NULL THEN CAST(tiempo_real AS FLOAT) END) AS tiempoPromedio 
        FROM lotes WHERE disenador_asignado = @id
    `);
    res.json({ enProceso: r.recordset[0]?.enProceso || 0, completados: r.recordset[0]?.completados || 0, tiempoPromedio: Math.round(r.recordset[0]?.tiempoPromedio || 0) });
});

app.get('/api/diseno/historial/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`
        SELECT id, codigo, producto, cliente, cantidad, fecha_fin AS fechaFin, tiempo_real AS tiempoReal 
        FROM lotes WHERE disenador_asignado = @id AND estado = 'completado' ORDER BY fecha_fin DESC
    `);
    res.json(r.recordset);
});

app.put('/api/diseno/tomar-lote/:id', async (req, res) => {
    const { disenadorId, tipoAsignacion } = req.body;
    await connectDB();
    const lote = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT codigo FROM lotes WHERE id = @id`);
    const emp = await pool.request().input('id', sql.Int, disenadorId).query(`SELECT nombre FROM empleados WHERE id = @id`);
    const nombre = emp.recordset[0]?.nombre || 'Desconocido';
    const r = await pool.request().input('id', sql.Int, req.params.id).input('did', sql.Int, disenadorId).input('nombre', sql.VarChar, nombre).input('tipo', sql.VarChar, tipoAsignacion).query(`
        UPDATE lotes SET disenador_asignado = @did, disenador_nombre = @nombre, tipo_asignacion = @tipo, 
                        fecha_asignacion = GETDATE(), estado = 'en_proceso' 
        WHERE id = @id; SELECT * FROM lotes WHERE id = @id
    `);
    await registrarMovimiento(parseInt(req.params.id), lote.recordset[0].codigo, null, 'Diseño', nombre, false, 'asignacion');
    broadcast('LOTE_TOMADO', { lote: r.recordset[0], disenador: nombre });
    res.json(r.recordset[0]);
});

app.put('/api/diseno/finalizar-lote/:id', async (req, res) => {
    const { tiempoReal } = req.body;
    await connectDB();
    const lote = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT codigo, disenador_nombre FROM lotes WHERE id = @id`);
    const r = await pool.request().input('id', sql.Int, req.params.id).input('t', sql.Int, tiempoReal).query(`
        UPDATE lotes SET tiempo_real = @t, fecha_fin = GETDATE(), area_actual = 'Calidad', estado = 'pendiente' 
        WHERE id = @id; SELECT * FROM lotes WHERE id = @id
    `);
    await registrarMovimiento(parseInt(req.params.id), lote.recordset[0].codigo, 'Diseño', 'Calidad', lote.recordset[0].disenador_nombre, false, 'finalizacion');
    broadcast('LOTE_FINALIZADO', { lote: r.recordset[0] });
    broadcast('NUEVO_LOTE_CALIDAD', { lote: r.recordset[0] });
    res.json(r.recordset[0]);
});

app.get('/api/diseno/lotes-pendientes', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM lotes WHERE area_actual = 'Diseño' AND estado = 'pendiente'`);
    res.json(r.recordset);
});

app.get('/api/diseno/disenadores', async (req, res) => {
    await connectDB();
    res.json(await getEmpleados('diseno', 'disenador'));
});

app.post('/api/diseno/asignar-privado', async (req, res) => {
    const { loteId, disenadorId, disenadorNombre, tipoAsignacion, notas } = req.body;
    await connectDB();
    const r = await pool.request().input('id', sql.Int, loteId).input('did', sql.Int, disenadorId).input('nombre', sql.VarChar, disenadorNombre).input('tipo', sql.VarChar, tipoAsignacion || 'privada').input('notas', sql.Text, notas || '').query(`
        UPDATE lotes SET disenador_asignado = @did, disenador_nombre = @nombre, tipo_asignacion = @tipo, 
                        fecha_asignacion = GETDATE(), notas = CONCAT(ISNULL(notas,''), CHAR(10), @notas) 
        WHERE id = @id; SELECT * FROM lotes WHERE id = @id
    `);
    await registrarMovimiento(loteId, r.recordset[0].codigo, null, 'Diseño', disenadorNombre, false, 'asignacion_privada');
    broadcast('LOTE_ASIGNADO_PRIVADO', { lote: r.recordset[0], disenador: disenadorNombre });
    res.json({ success: true, lote: r.recordset[0] });
});

// ============================================
// SUBLIMADO
// ============================================
app.get('/api/sublimado/maquinas', async (req, res) => { await connectDB(); res.json(await getMaquinas('Sublimado')); });
app.get('/api/sublimado/lotes', async (req, res) => {
    await connectDB();
    const pendientes = await pool.request().query(`SELECT l.*, 'pendiente' AS status FROM lotes l WHERE l.area_actual = 'Sublimado' AND l.estado IN ('pendiente','en_proceso') AND l.id NOT IN (SELECT lote_id FROM produccion_unificada WHERE estado = 'en_proceso')`);
    const enProd = await pool.request().query(`SELECT p.*, 'produccion' AS status FROM produccion_unificada p WHERE p.estado = 'en_proceso'`);
    res.json({ success: true, pendientes: pendientes.recordset, enProduccion: enProd.recordset });
});
app.get('/api/sublimado/lotes-pendientes', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT l.* FROM lotes l WHERE l.area_actual = 'Sublimado' AND l.estado = 'pendiente'`);
    res.json(r.recordset);
});
app.get('/api/sublimado/operadores', async (req, res) => { await connectDB(); res.json(await getEmpleados('sublimado', 'operador')); });
app.get('/api/sublimado/supervisores', async (req, res) => { await connectDB(); res.json(await getEmpleados('sublimado', 'supervisor')); });
app.get('/api/sublimado/estadisticas', async (req, res) => {
    await connectDB();
    const activas = await pool.request().query(`SELECT COUNT(*) AS v FROM maquinas_unificadas WHERE tipo='Sublimado' AND estado='ocupada'`);
    const disponibles = await pool.request().query(`SELECT COUNT(*) AS v FROM maquinas_unificadas WHERE tipo='Sublimado' AND estado='disponible'`);
    const enProceso = await pool.request().query(`SELECT COUNT(*) AS v FROM produccion_unificada WHERE estado='en_proceso'`);
    res.json({ maquinasActivas: activas.recordset[0].v, maquinasDisponibles: disponibles.recordset[0].v, lotesEnProceso: enProceso.recordset[0].v });
});
app.get('/api/sublimado/produccion-activa', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM produccion_unificada WHERE estado = 'en_proceso'`);
    res.json(r.recordset);
});
app.get('/api/sublimado/produccion-maquina/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT * FROM produccion_unificada WHERE maquina_id = @id ORDER BY fecha_inicio DESC`);
    res.json(r.recordset);
});
app.post('/api/sublimado/asignar-lote', async (req, res) => {
    const { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId, supervisorNombre, operadorId } = req.body;
    await connectDB();
    const loteInfo = await pool.request().input('id', sql.Int, loteId).query(`SELECT cantidad, area_actual FROM lotes WHERE id = @id`);
    await pool.request().input('mid', sql.Int, maquinaId).input('sid', sql.Int, supervisorId).input('oid', sql.Int, operadorId || null).query(`UPDATE maquinas_unificadas SET estado = 'ocupada', supervisor_id = @sid, operador_id = @oid WHERE id = @mid`);
    await pool.request().input('lid', sql.Int, loteId).query(`UPDATE lotes SET estado = 'en_proceso', area_actual = 'Sublimado' WHERE id = @lid`);
    await pool.request().input('lid', sql.Int, loteId).input('lc', sql.VarChar, loteCodigo).input('mid', sql.Int, maquinaId).input('mn', sql.VarChar, maquinaNombre).input('sid', sql.Int, supervisorId).input('sn', sql.VarChar, supervisorNombre).input('oid', sql.Int, operadorId || null).input('ct', sql.Int, loteInfo.recordset[0]?.cantidad || 0).query(`INSERT INTO produccion_unificada (lote_id, lote_codigo, maquina_id, maquina_nombre, supervisor_id, supervisor_nombre, operador_id, cantidad_total, fecha_inicio, estado) VALUES (@lid, @lc, @mid, @mn, @sid, @sn, @oid, @ct, GETDATE(), 'en_proceso')`);
    await registrarMovimiento(loteId, loteCodigo, loteInfo.recordset[0]?.area_actual, 'Sublimado', supervisorNombre, false, 'asignacion_produccion');
    broadcast('LOTE_ASIGNADO_SUBLIMADO', { lote: loteCodigo, maquina: maquinaNombre });
    res.json({ success: true });
});
app.put('/api/sublimado/finalizar-produccion/:id', async (req, res) => { await finalizarProduccion(req, res, 'Sublimado'); });
app.post('/api/sublimado/corregir-estados', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`UPDATE lotes SET estado = 'pendiente' WHERE area_actual = 'Sublimado' AND estado = 'en_proceso'; SELECT @@ROWCOUNT AS actualizados`);
    res.json({ success: true, actualizados: r.recordset[0]?.actualizados || 0 });
});

// ============================================
// PLOTTER
// ============================================
app.get('/api/plotter/maquinas', async (req, res) => { await connectDB(); res.json(await getMaquinas('Plotter')); });
app.get('/api/plotter/lotes', async (req, res) => {
    await connectDB();
    const pendientes = await pool.request().query(`SELECT l.*, 'pendiente' AS status FROM lotes l WHERE l.area_actual = 'Plotter' AND l.estado IN ('pendiente','en_proceso') AND l.id NOT IN (SELECT lote_id FROM produccion_unificada WHERE estado = 'en_proceso')`);
    const enProd = await pool.request().query(`SELECT p.*, 'produccion' AS status FROM produccion_unificada p WHERE p.estado = 'en_proceso'`);
    res.json({ success: true, pendientes: pendientes.recordset, enProduccion: enProd.recordset });
});
app.get('/api/plotter/lotes-pendientes', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT l.* FROM lotes l WHERE l.area_actual = 'Plotter' AND l.estado = 'pendiente'`);
    res.json(r.recordset);
});
app.get('/api/plotter/operadores', async (req, res) => { await connectDB(); res.json(await getEmpleados('plotter', 'operador')); });
app.get('/api/plotter/supervisores', async (req, res) => { await connectDB(); res.json(await getEmpleados('plotter', 'supervisor')); });
app.get('/api/plotter/estadisticas', async (req, res) => {
    await connectDB();
    const activas = await pool.request().query(`SELECT COUNT(*) AS v FROM maquinas_unificadas WHERE tipo='Plotter' AND estado='ocupada'`);
    const disponibles = await pool.request().query(`SELECT COUNT(*) AS v FROM maquinas_unificadas WHERE tipo='Plotter' AND estado='disponible'`);
    const enProceso = await pool.request().query(`SELECT COUNT(*) AS v FROM produccion_unificada WHERE estado='en_proceso'`);
    res.json({ maquinasActivas: activas.recordset[0].v, maquinasDisponibles: disponibles.recordset[0].v, lotesEnProceso: enProceso.recordset[0].v });
});
app.get('/api/plotter/produccion-activa', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM produccion_unificada WHERE estado = 'en_proceso'`);
    res.json(r.recordset);
});
app.get('/api/plotter/produccion-maquina/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT * FROM produccion_unificada WHERE maquina_id = @id ORDER BY fecha_inicio DESC`);
    res.json(r.recordset);
});
app.post('/api/plotter/asignar-lote', async (req, res) => {
    const { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId, supervisorNombre, operadorId } = req.body;
    await connectDB();
    const loteInfo = await pool.request().input('id', sql.Int, loteId).query(`SELECT cantidad, area_actual FROM lotes WHERE id = @id`);
    await pool.request().input('mid', sql.Int, maquinaId).input('sid', sql.Int, supervisorId).input('oid', sql.Int, operadorId || null).query(`UPDATE maquinas_unificadas SET estado = 'ocupada', supervisor_id = @sid, operador_id = @oid WHERE id = @mid`);
    await pool.request().input('lid', sql.Int, loteId).query(`UPDATE lotes SET estado = 'en_proceso', area_actual = 'Plotter' WHERE id = @lid`);
    await pool.request().input('lid', sql.Int, loteId).input('lc', sql.VarChar, loteCodigo).input('mid', sql.Int, maquinaId).input('mn', sql.VarChar, maquinaNombre).input('sid', sql.Int, supervisorId).input('sn', sql.VarChar, supervisorNombre).input('oid', sql.Int, operadorId || null).input('ct', sql.Int, loteInfo.recordset[0]?.cantidad || 0).query(`INSERT INTO produccion_unificada (lote_id, lote_codigo, maquina_id, maquina_nombre, supervisor_id, supervisor_nombre, operador_id, cantidad_total, fecha_inicio, estado) VALUES (@lid, @lc, @mid, @mn, @sid, @sn, @oid, @ct, GETDATE(), 'en_proceso')`);
    await registrarMovimiento(loteId, loteCodigo, loteInfo.recordset[0]?.area_actual, 'Plotter', supervisorNombre, false, 'asignacion_produccion');
    broadcast('LOTE_ASIGNADO_PLOTTER', { lote: loteCodigo, maquina: maquinaNombre });
    res.json({ success: true });
});
app.put('/api/plotter/finalizar-produccion/:id', async (req, res) => { await finalizarProduccion(req, res, 'Plotter'); });
app.put('/api/plotter/actualizar-tinta/:id', async (req, res) => {
    await connectDB();
    await pool.request().input('id', sql.Int, req.params.id).input('tinta', sql.Int, req.body.tinta).query(`UPDATE maquinas_unificadas SET tinta = @tinta WHERE id = @id`);
    res.json({ success: true });
});
app.post('/api/plotter/corregir-estados', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`UPDATE lotes SET estado = 'pendiente' WHERE area_actual = 'Plotter' AND estado = 'en_proceso'; SELECT @@ROWCOUNT AS actualizados`);
    res.json({ success: true, actualizados: r.recordset[0]?.actualizados || 0 });
});

// ============================================
// PRODUCCIÓN - FINALIZAR
// ============================================
async function finalizarProduccion(req, res, tipo) {
    const { id } = req.params;
    const { cantidadFinal, eficiencia, areaDestino } = req.body;
    await connectDB();
    const prod = await pool.request().input('id', sql.Int, id).query(`SELECT lote_id, lote_codigo, maquina_id, maquina_nombre, fecha_inicio FROM produccion_unificada WHERE id = @id`);
    if (prod.recordset.length === 0) return res.status(404).json({ error: 'No encontrado' });
    const p = prod.recordset[0];
    const tiempo = Math.floor((new Date() - new Date(p.fecha_inicio)) / 60000);
    await pool.request().input('id', sql.Int, id).input('cf', sql.Int, cantidadFinal || p.cantidad_total).input('ef', sql.Decimal(5,2), eficiencia || 100).input('t', sql.Int, tiempo).input('dest', sql.VarChar, areaDestino || 'Calidad').query(`UPDATE produccion_unificada SET fecha_fin = GETDATE(), cantidad_procesada = @cf, eficiencia = @ef, tiempo_total = @t, estado = 'completado', destino = @dest WHERE id = @id`);
    await pool.request().input('mid', sql.Int, p.maquina_id).query(`UPDATE maquinas_unificadas SET estado = 'disponible', lote_actual_id = NULL, supervisor_id = NULL, operador_id = NULL WHERE id = @mid`);
    await pool.request().input('lid', sql.Int, p.lote_id).input('dest', sql.VarChar, areaDestino || 'Calidad').query(`UPDATE lotes SET estado = 'pendiente', area_actual = @dest, progreso = 100 WHERE id = @lid`);
    await registrarMovimiento(p.lote_id, p.lote_codigo, tipo, areaDestino || 'Calidad', 'Sistema', false, 'finalizacion_produccion');
    broadcast('PRODUCCION_FINALIZADA', { lote: p.lote_codigo, tipo, destino: areaDestino });
    broadcast('NUEVO_LOTE_CALIDAD', { lote: p.lote_codigo });
    res.json({ success: true });
}

// ============================================
// RH MEJORADO - CON REPOSICIONES Y REINGRESOS
// ============================================
app.get('/api/rh/lotes-pendientes', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM lotes WHERE area_actual = 'RH' AND rh_status = 'en_espera' AND estado != 'completado'`);
    res.json(r.recordset);
});

app.get('/api/rh/historial', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM movimientos_unificados WHERE area_origen = 'RH' OR area_destino = 'RH' ORDER BY fecha_hora DESC`);
    res.json(r.recordset);
});

app.get('/api/rh/estadisticas', async (req, res) => {
    await connectDB();
    const enEspera = await pool.request().query(`SELECT COUNT(*) AS v FROM lotes WHERE area_actual = 'RH' AND rh_status = 'en_espera'`);
    res.json({ enEspera: enEspera.recordset[0].v });
});

app.post('/api/rh/ingresar-lote', async (req, res) => {
    const { loteId, loteCodigo, operadorNombre, motivo, observaciones, tipoIngreso } = req.body;
    await connectDB();
    await pool.request().input('id', sql.Int, loteId).input('op', sql.VarChar, operadorNombre || 'Sistema').query(`UPDATE lotes SET rh_status = 'en_espera', area_actual = 'RH', fecha_ingreso_rh = GETDATE() WHERE id = @id`);
    const tipoMovimiento = tipoIngreso === 'reposicion' ? 'reposicion' : 'ingreso_normal';
    await registrarMovimiento(loteId, loteCodigo, null, 'RH', operadorNombre, false, tipoMovimiento, motivo, observaciones);
    broadcast('LOTE_INGRESADO_RH', { lote: loteCodigo, tipo: tipoMovimiento });
    res.json({ success: true });
});

app.post('/api/rh/mover-lote', async (req, res) => {
    const { loteId, areaDestino, operadorNombre, motivo, tipoMovimiento, observaciones } = req.body;
    
    if (!loteId || !areaDestino) {
        return res.status(400).json({ error: 'Faltan datos requeridos' });
    }
    
    await connectDB();
    
    try {
        const lote = await pool.request()
            .input('id', sql.Int, loteId)
            .query(`SELECT codigo, fecha_ingreso_rh, area_actual FROM lotes WHERE id = @id`);
        
        if (lote.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const loteData = lote.recordset[0];
        let tiempo = 0;
        if (loteData.fecha_ingreso_rh) {
            tiempo = Math.floor((new Date() - new Date(loteData.fecha_ingreso_rh)) / 60000);
        }
        
        const historial = await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('area', sql.VarChar, areaDestino)
            .query(`SELECT COUNT(*) AS visitas FROM movimientos_unificados WHERE lote_id = @loteId AND area_destino = @area`);
        
        const esReingreso = historial.recordset[0].visitas > 0;
        
        let tipoMov = tipoMovimiento || 'normal';
        let motivoFinal = motivo || '';
        
        if (tipoMov === 'reposicion') {
            motivoFinal = motivoFinal || 'Reposición de material - Nuevo ingreso a producción';
        } else if (esReingreso && tipoMov !== 'reposicion') {
            tipoMov = 'reingreso';
            motivoFinal = motivoFinal || `Reingreso al área ${areaDestino} (ya había pasado anteriormente)`;
        } else {
            motivoFinal = motivoFinal || `Movimiento enviado a ${areaDestino}`;
        }
        
        await pool.request()
            .input('id', sql.Int, loteId)
            .input('dest', sql.VarChar, areaDestino)
            .input('t', sql.Int, tiempo)
            .input('rhStatus', sql.VarChar, 'completado')
            .query(`UPDATE lotes 
                    SET rh_status = @rhStatus, 
                        area_actual = @dest, 
                        fecha_salida_rh = GETDATE(), 
                        tiempo_en_rh = @t 
                    WHERE id = @id`);
        
        await registrarMovimiento(
            loteId, 
            loteData.codigo, 
            'RH', 
            areaDestino, 
            operadorNombre,
            esReingreso,
            tipoMov,
            motivoFinal,
            observaciones
        );
        
        broadcast('MOVIMIENTO_LOTE', { 
            loteId, 
            loteCodigo: loteData.codigo, 
            desde: 'RH', 
            hacia: areaDestino, 
            operador: operadorNombre,
            tipoMovimiento: tipoMov,
            esReingreso,
            motivo: motivoFinal
        });
        
        res.json({ 
            success: true, 
            tiempoEspera: tiempo,
            tipoMovimiento: tipoMov,
            esReingreso,
            mensaje: tipoMov === 'reposicion' 
                ? `✅ Lote enviado a ${areaDestino} como REPOSICIÓN` 
                : esReingreso 
                    ? `🔄 Lote enviado a ${areaDestino} como REINGRESO (ya había estado allí)`
                    : `📦 Lote enviado a ${areaDestino}`
        });
        
    } catch (error) {
        console.error('Error en mover-lote RH:', error);
        res.status(500).json({ error: 'Error al mover el lote' });
    }
});

app.get('/api/reporte-rh', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM movimientos_unificados WHERE area_origen = 'RH' OR area_destino = 'RH' ORDER BY fecha_hora DESC`);
    res.json(r.recordset);
});

// ============================================
// CALIDAD
// ============================================
app.get('/api/calidad/lotes-pendientes', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM lotes WHERE area_actual = 'Calidad' AND estado = 'pendiente'`);
    res.json(r.recordset);
});
app.get('/api/calidad/inspectores', async (req, res) => { await connectDB(); res.json(await getEmpleados('calidad', 'inspector')); });
app.get('/api/calidad/supervisores', async (req, res) => { await connectDB(); res.json(await getEmpleados('calidad', 'supervisor')); });

// ============================================
// LOTES
// ============================================
app.get('/api/lotes', async (req, res) => {
    await connectDB();
    const r = await pool.request().query(`SELECT * FROM lotes ORDER BY fecha_inicio DESC`);
    res.json(r.recordset);
});
app.get('/api/lotes/:id', async (req, res) => {
    await connectDB();
    const r = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT * FROM lotes WHERE id = @id`);
    if (r.recordset.length === 0) return res.status(404).json({ error: 'No encontrado' });
    res.json(r.recordset[0]);
});

app.post('/api/lotes', async (req, res) => {
    const { codigo, producto, cliente, cantidad, prioridad, areaActual, operadorNombre } = req.body;
    await connectDB();
    const exists = await pool.request().input('c', sql.VarChar, codigo.toUpperCase()).query(`SELECT id FROM lotes WHERE codigo = @c`);
    if (exists.recordset.length > 0) return res.json({ mensaje: 'Lote ya existe' });
    const r = await pool.request()
        .input('c', sql.VarChar, codigo).input('p', sql.VarChar, producto || 'Pendiente')
        .input('cl', sql.VarChar, cliente || 'Pendiente').input('cant', sql.Int, cantidad || 100)
        .input('pri', sql.VarChar, prioridad || 'media').input('area', sql.VarChar, areaActual || 'RH')
        .query(`INSERT INTO lotes (codigo, producto, cliente, cantidad, prioridad, area_actual, estado, fecha_inicio, rh_status, fecha_ingreso_rh) 
                OUTPUT INSERTED.id VALUES (@c, @p, @cl, @cant, @pri, @area, 'pendiente', GETDATE(), 'en_espera', GETDATE())`);
    await registrarMovimiento(r.recordset[0].id, codigo, null, areaActual || 'RH', operadorNombre, false, 'creacion');
    broadcast('NUEVO_LOTE', { lote: codigo, id: r.recordset[0].id });
    res.json({ success: true, id: r.recordset[0].id });
});

app.put('/api/lotes/:id/mover', async (req, res) => {
    const { areaDestino, areaNombre, operador, inspector, resultado, puntaje, nivelCalidad, defectos, tipoMovimiento, motivo } = req.body;
    const destino = areaDestino || areaNombre;
    
    if (!destino) return res.status(400).json({ error: 'Se requiere área destino' });
    
    await connectDB();
    const antes = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT codigo, area_actual, progreso FROM lotes WHERE id = @id`);
    if (antes.recordset.length === 0) return res.status(404).json({ error: 'No encontrado' });
    
    const a = antes.recordset[0];
    
    const historial = await pool.request()
        .input('loteId', sql.Int, req.params.id)
        .input('area', sql.VarChar, destino)
        .query(`SELECT COUNT(*) AS visitas FROM movimientos_unificados WHERE lote_id = @loteId AND area_destino = @area`);
    
    const esReingreso = historial.recordset[0].visitas > 0;
    const tipoMov = tipoMovimiento || (resultado === 'rechazado' ? 'devolucion' : (esReingreso ? 'reingreso' : 'normal'));
    
    let estado = destino === 'Almacén' ? 'completado' : 'en_proceso';
    let progreso = destino === 'Almacén' ? 100 : Math.min(100, (a.progreso || 0) + 10);
    let updates = `area_actual = @dest, estado = @est, progreso = @prog, ultimaArea = @ant`;
    
    if (inspector) updates += `, inspector_nombre = @insp, resultado_inspeccion = @res, puntaje_calidad = @pun, nivel_calidad = @niv, defectos = @def`;
    
    const r = await pool.request()
        .input('id', sql.Int, req.params.id)
        .input('dest', sql.VarChar, destino)
        .input('est', sql.VarChar, estado)
        .input('prog', sql.Int, progreso)
        .input('ant', sql.VarChar, a.area_actual)
        .input('insp', sql.VarChar, inspector || null)
        .input('res', sql.VarChar, resultado || null)
        .input('pun', sql.Int, puntaje || null)
        .input('niv', sql.VarChar, nivelCalidad || null)
        .input('def', sql.Text, defectos || null)
        .query(`UPDATE lotes SET ${updates} WHERE id = @id; SELECT * FROM lotes WHERE id = @id`);
    
    const motivoFinal = motivo || (tipoMov === 'reposicion' ? 'Reposición de material' : (resultado === 'rechazado' ? 'Lote rechazado en calidad' : null));
    
    await registrarMovimiento(
        parseInt(req.params.id), 
        a.codigo, 
        a.area_actual, 
        destino, 
        operador || inspector || 'Sistema',
        esReingreso,
        tipoMov,
        motivoFinal,
        defectos
    );
    
    broadcast('MOVIMIENTO_LOTE', { 
        loteId: parseInt(req.params.id), 
        loteCodigo: a.codigo, 
        desde: a.area_actual, 
        hacia: destino, 
        operador: operador || inspector,
        tipoMovimiento: tipoMov,
        esReingreso
    });
    broadcast('LOTE_ACTUALIZADO', { lote: r.recordset[0] });
    
    res.json(r.recordset[0]);
});

app.delete('/api/lotes/:id', async (req, res) => {
    await connectDB();
    const lote = await pool.request().input('id', sql.Int, req.params.id).query(`SELECT codigo FROM lotes WHERE id = @id`);
    await pool.request().input('id', sql.Int, req.params.id).query(`DELETE FROM movimientos_unificados WHERE lote_id = @id`);
    await pool.request().input('id', sql.Int, req.params.id).query(`DELETE FROM lotes WHERE id = @id`);
    broadcast('LOTE_ELIMINADO', { lote: lote.recordset[0]?.codigo });
    res.json({ success: true });
});

// ============================================
// MOVIMIENTOS Y TRAZABILIDAD
// ============================================
app.get('/api/lotes/:id/movimientos', async (req, res) => {
    try {
        const { id } = req.params;
        await connectDB();
        const movimientos = await pool.request().input('loteId', sql.Int, id).query(`
            SELECT id, lote_id AS loteId, lote_codigo AS loteCodigo, area_origen AS areaOrigen, 
                   area_destino AS areaDestino, tipo, es_reingreso AS esReingreso, 
                   operador, fecha_hora AS fechaHora, FORMAT(fecha_hora, 'dd/MM/yyyy HH:mm:ss') AS fechaFormateada, 
                   tiempo_en_area AS tiempoEnArea, observaciones, motivo
            FROM movimientos_unificados WHERE lote_id = @loteId ORDER BY fecha_hora ASC
        `);
        const total = movimientos.recordset.length;
        const reingresos = movimientos.recordset.filter(m => m.esReingreso === 1).length;
        const reposiciones = movimientos.recordset.filter(m => m.tipo === 'reposicion').length;
        const tiempoTotal = movimientos.recordset.reduce((acc, m) => acc + (m.tiempoEnArea || 0), 0);
        res.json({ 
            success: true, 
            movimientos: movimientos.recordset, 
            estadisticas: { 
                totalMovimientos: total, 
                totalReingresos: reingresos,
                totalReposiciones: reposiciones,
                tiempoTotal, 
                tiempoPromedio: total > 0 ? Math.round(tiempoTotal / total) : 0, 
                areasVisitadas: [...new Set(movimientos.recordset.map(m => m.areaDestino))].length 
            } 
        });
    } catch (error) { 
        res.json({ success: false, movimientos: [], estadisticas: { totalMovimientos: 0, totalReingresos: 0, totalReposiciones: 0, tiempoTotal: 0, tiempoPromedio: 0, areasVisitadas: 0 } }); 
    }
});

// ============================================
// GENERAL
// ============================================
app.get('/api/areas', async (req, res) => { 
    await connectDB(); 
    const r = await pool.request().query(`SELECT id, nombre, codigo, color, orden FROM areas WHERE activo = 1 ORDER BY orden`); 
    res.json(r.recordset); 
});
app.get('/api/estadisticas', async (req, res) => { 
    await connectDB(); 
    const t = await pool.request().query(`SELECT COUNT(*) AS v FROM lotes`); 
    const a = await pool.request().query(`SELECT COUNT(*) AS v FROM lotes WHERE estado != 'completado'`); 
    res.json({ totalLotes: t.recordset[0].v, lotesActivos: a.recordset[0].v }); 
});
app.get('/api/maquinas/lotes-pendientes', async (req, res) => { 
    await connectDB(); 
    const r = await pool.request().query(`SELECT * FROM lotes WHERE area_actual IN ('Sublimado','Plotter') AND estado = 'pendiente'`); 
    res.json(r.recordset); 
});
app.get('/api/atrasos', async (req, res) => { 
    await connectDB(); 
    const r = await pool.request().query(`SELECT *, DATEDIFF(HOUR, fecha_inicio, GETDATE()) AS horas FROM lotes WHERE estado != 'completado' AND DATEDIFF(HOUR, fecha_inicio, GETDATE()) > 36`); 
    res.json(r.recordset); 
});
app.get('/api/ordenes', async (req, res) => { 
    await connectDB(); 
    const r = await pool.request().query(`SELECT * FROM ordenes_produccion`); 
    res.json(r.recordset); 
});
app.get('/api/config/empresa', async (req, res) => { 
    await connectDB(); 
    const r = await pool.request().query(`SELECT * FROM config_empresa WHERE id = 1`); 
    res.json(r.recordset[0] || {}); 
});
app.put('/api/config/empresa', async (req, res) => { 
    await connectDB(); 
    const { nombre, direccion, telefono, email, sitioWeb, rtn } = req.body; 
    await pool.request().input('n', sql.VarChar, nombre).input('d', sql.VarChar, direccion).input('t', sql.VarChar, telefono).input('e', sql.VarChar, email).input('w', sql.VarChar, sitioWeb).input('r', sql.VarChar, rtn).query(`UPDATE config_empresa SET nombre=@n, direccion=@d, telefono=@t, email=@e, sitioWeb=@w, rtn=@r, updated_at=GETDATE() WHERE id=1`); 
    res.json({ success: true }); 
});
app.get('/api/usuarios', async (req, res) => { 
    await connectDB(); 
    const r = await pool.request().query(`SELECT id, email, nombre, rol FROM usuarios WHERE activo = 1`); 
    res.json(r.recordset); 
});

// ============================================
// HISTORIAL POR ÁREA
// ============================================
app.get('/api/areas/:nombre/historial', async (req, res) => {
    try {
        const { nombre } = req.params;
        await connectDB();
        
        const entradas = await pool.request().input('area', sql.VarChar, nombre).query(`
            SELECT lote_codigo, area_origen, area_destino, operador, fecha_hora, tipo, observaciones, motivo 
            FROM movimientos_unificados WHERE area_destino = @area ORDER BY fecha_hora DESC
        `);
        
        const salidas = await pool.request().input('area', sql.VarChar, nombre).query(`
            SELECT lote_codigo, area_origen, area_destino, operador, fecha_hora, tipo, observaciones, motivo 
            FROM movimientos_unificados WHERE area_origen = @area ORDER BY fecha_hora DESC
        `);
        
        const actuales = await pool.request().input('area', sql.VarChar, nombre).query(`
            SELECT id, codigo, producto, cliente, cantidad, estado, prioridad, fecha_inicio 
            FROM lotes WHERE area_actual = @area AND estado != 'completado' ORDER BY fecha_inicio DESC
        `);
        
        res.json({
            success: true,
            area: nombre,
            entradas: entradas.recordset,
            salidas: salidas.recordset,
            lotesActuales: actuales.recordset,
            totalEntradas: entradas.recordset.length,
            totalSalidas: salidas.recordset.length,
            totalActuales: actuales.recordset.length
        });
    } catch (error) {
        res.json({ success: false, error: error.message });
    }
});

// ============================================
// MICELANIOS (MISCELÁNEOS)
// ============================================
app.post('/api/micelanios/supervisor/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'supervisor', 'micelanios');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, supervisor: e });
});

app.post('/api/micelanios/operador/login', async (req, res) => {
    const e = await loginEmpleado(req.body.codigo, 'operador', 'micelanios');
    if (!e) return res.status(401).json({ success: false, message: 'Código inválido' });
    res.json({ success: true, operador: e });
});

app.get('/api/micelanios/lotes', async (req, res) => {
    await connectDB();
    try {
        const pendientes = await pool.request().query(`
            SELECT l.*, 'pendiente' AS status 
            FROM lotes l 
            WHERE l.area_actual = 'Micelanios' 
            AND l.estado IN ('pendiente','en_proceso') 
            AND l.id NOT IN (SELECT lote_id FROM produccion_unificada WHERE estado = 'en_proceso')
        `);
        
        const enProd = await pool.request().query(`
            SELECT p.*, 'produccion' AS status 
            FROM produccion_unificada p 
            WHERE p.estado = 'en_proceso'
        `);
        
        res.json({ 
            success: true, 
            pendientes: pendientes.recordset, 
            enProduccion: enProd.recordset 
        });
    } catch (error) {
        console.error('Error lotes micelanios:', error);
        res.json({ success: true, pendientes: [], enProduccion: [] });
    }
});

app.get('/api/micelanios/lotes-pendientes', async (req, res) => {
    await connectDB();
    try {
        const r = await pool.request().query(`
            SELECT l.* FROM lotes l 
            WHERE l.area_actual = 'Micelanios' AND l.estado = 'pendiente'
        `);
        res.json(r.recordset);
    } catch (error) {
        res.json([]);
    }
});

app.get('/api/micelanios/produccion-activa', async (req, res) => {
    await connectDB();
    try {
        const r = await pool.request().query(`
            SELECT * FROM produccion_unificada WHERE estado = 'en_proceso'
        `);
        res.json(r.recordset);
    } catch (error) {
        res.json([]);
    }
});

app.get('/api/micelanios/operadores', async (req, res) => { 
    await connectDB(); 
    res.json(await getEmpleados('micelanios', 'operador')); 
});

app.get('/api/micelanios/supervisores', async (req, res) => { 
    await connectDB(); 
    res.json(await getEmpleados('micelanios', 'supervisor')); 
});

app.get('/api/micelanios/estadisticas', async (req, res) => {
    await connectDB();
    try {
        const activas = await pool.request().query(`
            SELECT COUNT(*) AS v FROM maquinas_unificadas 
            WHERE tipo='Micelanios' AND estado='ocupada'
        `);
        const disponibles = await pool.request().query(`
            SELECT COUNT(*) AS v FROM maquinas_unificadas 
            WHERE tipo='Micelanios' AND estado='disponible'
        `);
        const enProceso = await pool.request().query(`
            SELECT COUNT(*) AS v FROM produccion_unificada WHERE estado='en_proceso'
        `);
        res.json({ 
            maquinasActivas: activas.recordset[0].v, 
            maquinasDisponibles: disponibles.recordset[0].v, 
            lotesEnProceso: enProceso.recordset[0].v 
        });
    } catch (error) {
        res.json({ maquinasActivas: 0, maquinasDisponibles: 0, lotesEnProceso: 0 });
    }
});

app.post('/api/micelanios/lotes', async (req, res) => {
    const { codigo, producto, cliente, cantidad, prioridad, areaActual, operadorNombre } = req.body;
    await connectDB();
    try {
        const exists = await pool.request()
            .input('c', sql.VarChar, codigo.toUpperCase())
            .query(`SELECT id FROM lotes WHERE codigo = @c`);
        
        if (exists.recordset.length > 0) {
            return res.json({ mensaje: 'Lote ya existe', success: false });
        }
        
        const r = await pool.request()
            .input('c', sql.VarChar, codigo.toUpperCase())
            .input('p', sql.VarChar, producto || 'Pendiente')
            .input('cl', sql.VarChar, cliente || 'Pendiente')
            .input('cant', sql.Int, cantidad || 100)
            .input('pri', sql.VarChar, prioridad || 'media')
            .input('area', sql.VarChar, areaActual || 'Micelanios')
            .query(`INSERT INTO lotes (codigo, producto, cliente, cantidad, prioridad, area_actual, estado, fecha_inicio) 
                    OUTPUT INSERTED.id 
                    VALUES (@c, @p, @cl, @cant, @pri, @area, 'pendiente', GETDATE())`);
        
        await registrarMovimiento(
            r.recordset[0].id, 
            codigo, 
            null, 
            areaActual || 'Micelanios', 
            operadorNombre || 'Sistema',
            false, 
            'creacion'
        );
        
        broadcast('NUEVO_LOTE', { lote: codigo, id: r.recordset[0].id, area: 'Micelanios' });
        broadcast('NUEVO_LOTE_MICELANIOS', { lote: codigo, id: r.recordset[0].id });
        
        res.json({ success: true, id: r.recordset[0].id });
    } catch (error) {
        console.error('Error creando lote:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/micelanios/asignar-lote', async (req, res) => {
    const { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId, supervisorNombre, operadorId } = req.body;
    await connectDB();
    try {
        const loteInfo = await pool.request()
            .input('id', sql.Int, loteId)
            .query(`SELECT cantidad, area_actual FROM lotes WHERE id = @id`);
        
        await pool.request()
            .input('mid', sql.Int, maquinaId)
            .input('sid', sql.Int, supervisorId)
            .input('oid', sql.Int, operadorId || null)
            .query(`UPDATE maquinas_unificadas SET estado = 'ocupada', supervisor_id = @sid, operador_id = @oid WHERE id = @mid`);
        
        await pool.request()
            .input('lid', sql.Int, loteId)
            .query(`UPDATE lotes SET estado = 'en_proceso', area_actual = 'Micelanios' WHERE id = @lid`);
        
        await pool.request()
            .input('lid', sql.Int, loteId)
            .input('lc', sql.VarChar, loteCodigo)
            .input('mid', sql.Int, maquinaId)
            .input('mn', sql.VarChar, maquinaNombre)
            .input('sid', sql.Int, supervisorId)
            .input('sn', sql.VarChar, supervisorNombre)
            .input('oid', sql.Int, operadorId || null)
            .input('ct', sql.Int, loteInfo.recordset[0]?.cantidad || 0)
            .query(`INSERT INTO produccion_unificada (lote_id, lote_codigo, maquina_id, maquina_nombre, supervisor_id, supervisor_nombre, operador_id, cantidad_total, fecha_inicio, estado) 
                    VALUES (@lid, @lc, @mid, @mn, @sid, @sn, @oid, @ct, GETDATE(), 'en_proceso')`);
        
        await registrarMovimiento(
            loteId, 
            loteCodigo, 
            loteInfo.recordset[0]?.area_actual, 
            'Micelanios', 
            supervisorNombre, 
            false, 
            'asignacion_produccion'
        );
        
        broadcast('LOTE_ASIGNADO_MICELANIOS', { lote: loteCodigo, maquina: maquinaNombre });
        res.json({ success: true });
    } catch (error) {
        console.error('Error asignando lote:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.put('/api/micelanios/finalizar-produccion/:id', async (req, res) => {
    await finalizarProduccion(req, res, 'Micelanios');
});

app.get('/api/micelanios/produccion-maquina/:id', async (req, res) => {
    await connectDB();
    try {
        const r = await pool.request()
            .input('id', sql.Int, req.params.id)
            .query(`SELECT * FROM produccion_unificada WHERE maquina_id = @id ORDER BY fecha_inicio DESC`);
        res.json(r.recordset);
    } catch (error) {
        res.json([]);
    }
});
// ============================================
// REPORTES MÍNIMOS (para evitar errores 404)
// ============================================

app.get('/api/reportes/metricas-tiempo-real', async (req, res) => {
    await connectDB();
    try {
        const metricas = {
            lotesEnProduccion: 0,
            eficienciaGlobal: 0,
            tiempoPromedio: 0
        };
        res.json({ success: true, metricas });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/reportes/graficos/produccion', async (req, res) => {
    await connectDB();
    try {
        const data = {
            labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'],
            values: [0, 0, 0, 0, 0, 0]
        };
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/reportes/json', async (req, res) => {
    await connectDB();
    try {
        const reportes = [];
        res.json({ success: true, reportes });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// ============================================
// INICIO DEL SERVIDOR
// ============================================
app.listen(port, () => {
    console.log(`\n🚀 Servidor completo en http://localhost:${port}`);
    console.log('📋 TODOS los endpoints cargados');
    console.log('🔌 WebSocket en ws://localhost:5002');
    console.log('✅ RH mejorado: Soporte para REPOSICIONES y REINGRESOS');
});

connectDB().catch(console.error);