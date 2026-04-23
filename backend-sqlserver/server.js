/**
 * ============================================
 * SERVIDOR PRINCIPAL - TEGRA PRODUCTION SYSTEM
 * ============================================
 * ADMIN PASSWORD: TEGRA2026
 * Versión: 4.0.0
 * Descripción: API REST + WebSocket para gestión de producción
 * Módulos: Diseño, RH, Sublimado, Plotter, Calidad
 * 
 * ENDPOINTS PRINCIPALES:
 * - /api/lotes - Gestión de lotes
 * - /api/sublimado/* - Área de sublimado (12 máquinas)
 * - /api/plotter/* - Área de plotter
 * - /api/rh/* - Recursos Humanos
 * - /api/diseno/* - Buzón de diseño
 * - /api/reportes/* - Reportes y estadísticas
 * ============================================
 */

const express = require('express');
const cors = require('cors');
const sql = require('mssql');
const jwt = require('jsonwebtoken');
const http = require('http');
const WebSocket = require('ws');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5001;

// ============================================
// MIDDLEWARES
// ============================================
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:5173', 'http://10.48.126.49:5173', 'https://miniature-adventure-v6q4r64gqq7qfr67-5173.app.github.dev'],
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// CONEXIÓN A SQL SERVER
// ============================================
const dbConfig = {
    connectionString: 'Server=AZRSUPPLYDB01\\SUPPLYPLANING;Database=Production_Testing;User Id=usuario_prod;Password=Pass#2520!!;TrustServerCertificate=true;Encrypt=false;',
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true
    }
};

let pool = null;
let cache = new Map();

const connectDB = async () => {
    try {
        if (pool && pool.connected) return pool;

        console.log('\n📡 Conectando a SQL Server...');
        pool = await sql.connect(dbConfig.connectionString);
        console.log('✅ Conexión exitosa a SQL Server');
        
        const result = await pool.request().query('SELECT DB_NAME() as databaseName, GETDATE() as currentTime');
        console.log(`📊 Base de datos: ${result.recordset[0].databaseName}`);
        
        await verificarTablaMovimientos();
        await verificarTablasSublimado();
        await verificarTablasBuzon();
        await verificarTablasRH();
        await verificarTablasPlotter();
        
        return pool;
    } catch (error) {
        console.error('❌ Error conectando a SQL Server:', error.message);
        throw error;
    }
};

// ============================================
// CREAR TABLAS DE SUBLIMADO
// ============================================
async function verificarTablasSublimado() {
    try {
        const maquinasCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='maquinas_sublimado' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (maquinasCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla maquinas_sublimado no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE maquinas_sublimado (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    codigo VARCHAR(20) NOT NULL UNIQUE,
                    nombre VARCHAR(100) NOT NULL,
                    tipo VARCHAR(50) DEFAULT 'Sublimado',
                    estado VARCHAR(20) DEFAULT 'disponible',
                    temperatura INT DEFAULT 85,
                    eficiencia DECIMAL(5,2) DEFAULT 92,
                    velocidad INT DEFAULT 1800,
                    produccion_hoy INT DEFAULT 0,
                    produccion_semana INT DEFAULT 0,
                    produccion_mes INT DEFAULT 0,
                    ultimo_mantenimiento DATE NULL,
                    proximo_mantenimiento DATE NULL,
                    operador_asignado INT NULL,
                    supervisor_asignado VARCHAR(100) NULL,
                    lote_actual VARCHAR(50) NULL,
                    fecha_asignacion DATETIME NULL,
                    color_hex VARCHAR(7) DEFAULT '#3b82f6',
                    activo BIT DEFAULT 1,
                    created_at DATETIME DEFAULT GETDATE(),
                    updated_at DATETIME DEFAULT GETDATE()
                );
                
                INSERT INTO maquinas_sublimado (codigo, nombre, velocidad, color_hex, temperatura, eficiencia) VALUES
                ('SUB-001', 'Sublimadora 1', 1800, '#3b82f6', 85, 92),
                ('SUB-002', 'Sublimadora 2', 1850, '#10b981', 84, 91),
                ('SUB-003', 'Sublimadora 3', 1900, '#f59e0b', 86, 90),
                ('SUB-004', 'Sublimadora 4', 1750, '#ef4444', 83, 89),
                ('SUB-005', 'Sublimadora 5', 2000, '#8b5cf6', 87, 94),
                ('SUB-006', 'Sublimadora 6', 1700, '#ec4899', 82, 88),
                ('SUB-007', 'Sublimadora 7', 1950, '#06b6d4', 85, 93),
                ('SUB-008', 'Sublimadora 8', 1880, '#84cc16', 84, 91),
                ('SUB-009', 'Sublimadora 9', 1820, '#f97316', 86, 90),
                ('SUB-010', 'Sublimadora 10', 1920, '#6366f1', 85, 92),
                ('SUB-011', 'Sublimadora 11', 1780, '#14b8a6', 83, 89),
                ('SUB-012', 'Sublimadora 12', 2100, '#d946ef', 88, 95);
            `);
            console.log('✅ Tabla maquinas_sublimado creada con 12 máquinas');
        }
        
        const prodCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='produccion_sublimado' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (prodCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla produccion_sublimado no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE produccion_sublimado (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    lote_id INT NOT NULL,
                    lote_codigo VARCHAR(50) NOT NULL,
                    cliente VARCHAR(100) NULL,
                    producto VARCHAR(100) NULL,
                    maquina_id INT NOT NULL,
                    maquina_nombre VARCHAR(100) NOT NULL,
                    supervisor_id INT NULL,
                    supervisor_nombre VARCHAR(100) NULL,
                    operador_id INT NULL,
                    operador_nombre VARCHAR(100) NULL,
                    cantidad_total INT NOT NULL,
                    cantidad_procesada INT DEFAULT 0,
                    fecha_inicio DATETIME NOT NULL,
                    fecha_fin DATETIME NULL,
                    tiempo_total INT NULL,
                    eficiencia DECIMAL(5,2) NULL,
                    estado VARCHAR(20) DEFAULT 'en_proceso',
                    destino VARCHAR(50) NULL,
                    created_at DATETIME DEFAULT GETDATE()
                );
            `);
            console.log('✅ Tabla produccion_sublimado creada');
        }
        
        const operadoresCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='operadores_sublimado' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (operadoresCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla operadores_sublimado no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE operadores_sublimado (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    codigo VARCHAR(20) NOT NULL UNIQUE,
                    nombre VARCHAR(100) NOT NULL,
                    email VARCHAR(100) NULL,
                    avatar VARCHAR(10) NULL,
                    color VARCHAR(7) DEFAULT '#10b981',
                    especialidad VARCHAR(50) NULL,
                    experiencia INT DEFAULT 0,
                    turno VARCHAR(20) DEFAULT 'Matutino',
                    activo BIT DEFAULT 1,
                    created_at DATETIME DEFAULT GETDATE(),
                    ultimo_acceso DATETIME NULL
                );
                
                INSERT INTO operadores_sublimado (codigo, nombre, avatar, color, especialidad, experiencia) VALUES
                ('OP001', 'Diego Castro', 'DC', '#10b981', 'Sublimado', 5),
                ('OP002', 'Laura Torres', 'LT', '#10b981', 'Sublimado', 3),
                ('OP003', 'Javier López', 'JL', '#10b981', 'Sublimado', 4),
                ('OP004', 'Sofía Ramírez', 'SR', '#10b981', 'Sublimado', 2),
                ('OP005', 'Carlos Méndez', 'CM', '#10b981', 'Sublimado', 6),
                ('OP006', 'Ana Martínez', 'AM', '#10b981', 'Sublimado', 3);
            `);
            console.log('✅ Tabla operadores_sublimado creada');
        }
        
        const supervisoresCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='supervisores_sublimado' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (supervisoresCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla supervisores_sublimado no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE supervisores_sublimado (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    codigo VARCHAR(20) NOT NULL UNIQUE,
                    nombre VARCHAR(100) NOT NULL,
                    email VARCHAR(100) NULL,
                    avatar VARCHAR(10) NULL,
                    color VARCHAR(7) DEFAULT '#3b82f6',
                    turno VARCHAR(20) DEFAULT 'Matutino',
                    activo BIT DEFAULT 1,
                    created_at DATETIME DEFAULT GETDATE(),
                    ultimo_acceso DATETIME NULL
                );
                
                INSERT INTO supervisores_sublimado (codigo, nombre, avatar, color) VALUES
                ('SUP001', 'Carlos Rodríguez', 'CR', '#3b82f6'),
                ('SUP002', 'Ana Martínez', 'AM', '#10b981'),
                ('SUP003', 'Luis Fernández', 'LF', '#f59e0b');
            `);
            console.log('✅ Tabla supervisores_sublimado creada');
        }
        
    } catch (error) {
        console.error('Error verificando tablas sublimado:', error);
    }
}

// ============================================
// CREAR TABLA DE MOVIMIENTOS
// ============================================
async function verificarTablaMovimientos() {
    try {
        const tableCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='lotes_movimientos' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (tableCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla lotes_movimientos no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE lotes_movimientos (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    lote_id INT NOT NULL,
                    lote_codigo VARCHAR(50) NOT NULL,
                    area_origen VARCHAR(100) NULL,
                    area_destino VARCHAR(100) NOT NULL,
                    tipo_movimiento VARCHAR(50) DEFAULT 'normal',
                    es_reingreso BIT DEFAULT 0,
                    operador VARCHAR(100) NULL,
                    fecha_hora DATETIME DEFAULT GETDATE(),
                    tiempo_en_area INT NULL,
                    observaciones TEXT NULL,
                    created_at DATETIME DEFAULT GETDATE()
                );
                
                CREATE INDEX idx_lote_movimientos ON lotes_movimientos(lote_id, fecha_hora);
                CREATE INDEX idx_lote_codigo_movimientos ON lotes_movimientos(lote_codigo);
            `);
            console.log('✅ Tabla lotes_movimientos creada');
        }
    } catch (error) {
        console.error('Error verificando tabla movimientos:', error);
    }
}

// ============================================
// VERIFICAR TABLAS DEL BUZÓN DE DISEÑO
// ============================================
async function verificarTablasBuzon() {
    try {
        const disenadoresCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='disenadores' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (disenadoresCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla disenadores no existe.');
        } else {
            const count = await pool.request().query('SELECT COUNT(*) as total FROM disenadores');
            console.log(`👥 Diseñadores registrados: ${count.recordset[0].total}`);
        }
    } catch (error) {
        console.error('Error verificando tablas:', error);
    }
}

// ============================================
// VERIFICAR TABLAS DE RH
// ============================================
async function verificarTablasRH() {
    try {
        const opsCheck = await pool.request().query('SELECT COUNT(*) as total FROM rh_operadores');
        console.log(`👥 Operadores RH registrados: ${opsCheck.recordset[0].total}`);
    } catch (error) {
        console.log('⚠️ Tablas RH no encontradas');
    }
}

async function verificarTablasPlotter() {
    try {
        // Verificar tabla supervisores_plotter
        const supCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='supervisores_plotter' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (supCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla supervisores_plotter no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE supervisores_plotter (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    codigo VARCHAR(20) NOT NULL UNIQUE,
                    nombre VARCHAR(100) NOT NULL,
                    email VARCHAR(100) NULL,
                    avatar VARCHAR(10) NULL,
                    color VARCHAR(7) DEFAULT '#3b82f6',
                    turno VARCHAR(20) DEFAULT 'Matutino',
                    activo BIT DEFAULT 1,
                    created_at DATETIME DEFAULT GETDATE(),
                    ultimo_acceso DATETIME NULL
                );
                INSERT INTO supervisores_plotter (codigo, nombre, email, avatar, color, turno)
                VALUES 
                    ('PLT001', 'Carlos Rodríguez', 'carlos@tegra.com', 'CR', '#3b82f6', 'Matutino'),
                    ('PLT002', 'Ana Martínez', 'ana@tegra.com', 'AM', '#10b981', 'Vespertino'),
                    ('PLT003', 'Luis Fernández', 'luis@tegra.com', 'LF', '#f59e0b', 'Nocturno');
            `);
            console.log('✅ Tabla supervisores_plotter creada');
        }
        
        // Verificar tabla operadores_plotter
        const opCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='operadores_plotter' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (opCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla operadores_plotter no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE operadores_plotter (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    codigo VARCHAR(20) NOT NULL UNIQUE,
                    nombre VARCHAR(100) NOT NULL,
                    email VARCHAR(100) NULL,
                    avatar VARCHAR(10) NULL,
                    color VARCHAR(7) DEFAULT '#10b981',
                    especialidad VARCHAR(50) NULL,
                    experiencia INT DEFAULT 0,
                    maquina_asignada INT NULL,
                    turno VARCHAR(20) DEFAULT 'Matutino',
                    activo BIT DEFAULT 1,
                    created_at DATETIME DEFAULT GETDATE(),
                    ultimo_acceso DATETIME NULL
                );
                INSERT INTO operadores_plotter (codigo, nombre, email, avatar, color, especialidad, experiencia, turno)
                VALUES 
                    ('PLO001', 'Diego Castro', 'diego@tegra.com', 'DC', '#10b981', 'Plotter', 5, 'Matutino'),
                    ('PLO002', 'Laura Torres', 'laura@tegra.com', 'LT', '#10b981', 'Plotter', 3, 'Matutino'),
                    ('PLO003', 'Javier López', 'javier@tegra.com', 'JL', '#10b981', 'Plotter', 4, 'Vespertino'),
                    ('PLO004', 'Sofía Ramírez', 'sofia@tegra.com', 'SR', '#10b981', 'Plotter', 2, 'Vespertino'),
                    ('PLO005', 'Carlos Méndez', 'carlosm@tegra.com', 'CM', '#10b981', 'Plotter', 6, 'Nocturno'),
                    ('PLO006', 'Ana Martínez', 'anam@tegra.com', 'AM', '#10b981', 'Plotter', 3, 'Nocturno');
            `);
            console.log('✅ Tabla operadores_plotter creada');
        }
        
        // Verificar tabla maquinas_plotter
        const maqCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='maquinas_plotter' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (maqCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla maquinas_plotter no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE maquinas_plotter (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    codigo VARCHAR(20) NOT NULL UNIQUE,
                    nombre VARCHAR(100) NOT NULL,
                    tipo VARCHAR(50) DEFAULT 'Plotter',
                    estado VARCHAR(20) DEFAULT 'disponible',
                    temperatura INT DEFAULT 42,
                    eficiencia DECIMAL(5,2) DEFAULT 92,
                    velocidad INT DEFAULT 1800,
                    tinta INT DEFAULT 85,
                    produccion_hoy INT DEFAULT 0,
                    produccion_semana INT DEFAULT 0,
                    produccion_mes INT DEFAULT 0,
                    ultimo_mantenimiento DATE NULL,
                    proximo_mantenimiento DATE NULL,
                    operador_asignado INT NULL,
                    lote_actual VARCHAR(50) NULL,
                    color_hex VARCHAR(7) DEFAULT '#3b82f6',
                    activo BIT DEFAULT 1,
                    created_at DATETIME DEFAULT GETDATE(),
                    updated_at DATETIME DEFAULT GETDATE()
                );
                INSERT INTO maquinas_plotter (codigo, nombre, tipo, velocidad, tinta, color_hex, temperatura, eficiencia)
                VALUES 
                    ('PLT-001', 'Plotter 1', 'Plotter', 1800, 85, '#3b82f6', 42, 92),
                    ('PLT-002', 'Plotter 2', 'Plotter', 1850, 82, '#10b981', 44, 90),
                    ('PLT-003', 'Plotter 3', 'Plotter', 1900, 78, '#f59e0b', 41, 88),
                    ('PLT-004', 'Plotter 4', 'Plotter', 1750, 90, '#ef4444', 43, 94),
                    ('PLT-005', 'Plotter 5', 'Plotter', 2000, 75, '#8b5cf6', 45, 91),
                    ('PLT-006', 'Plotter 6', 'Plotter', 1700, 88, '#ec4899', 40, 87),
                    ('PLT-007', 'Plotter 7', 'Plotter', 1950, 80, '#06b6d4', 42, 93),
                    ('PLT-008', 'Plotter 8', 'Plotter', 1880, 86, '#84cc16', 41, 89),
                    ('PLT-009', 'Plotter 9', 'Plotter', 1820, 83, '#f97316', 44, 86),
                    ('PLT-010', 'Plotter 10', 'Plotter', 1920, 79, '#6366f1', 43, 90),
                    ('PLT-011', 'Plotter 11', 'Plotter', 1780, 87, '#14b8a6', 42, 88),
                    ('PLT-012', 'Plotter 12', 'Plotter', 2100, 95, '#d946ef', 45, 95);
            `);
            console.log('✅ Tabla maquinas_plotter creada');
        }
        
        // Verificar tabla produccion_plotter
        const prodCheck = await pool.request().query(`
            IF EXISTS (SELECT * FROM sysobjects WHERE name='produccion_plotter' AND xtype='U')
            SELECT 1 as existe ELSE SELECT 0 as existe
        `);
        
        if (prodCheck.recordset[0].existe === 0) {
            console.log('⚠️ Tabla produccion_plotter no existe. Creando...');
            await pool.request().query(`
                CREATE TABLE produccion_plotter (
                    id INT IDENTITY(1,1) PRIMARY KEY,
                    lote_id INT NOT NULL,
                    lote_codigo VARCHAR(50) NOT NULL,
                    cliente VARCHAR(100) NULL,
                    producto VARCHAR(100) NULL,
                    maquina_id INT NOT NULL,
                    maquina_nombre VARCHAR(100) NOT NULL,
                    supervisor_id INT NULL,
                    supervisor_nombre VARCHAR(100) NULL,
                    operador_id INT NULL,
                    operador_nombre VARCHAR(100) NULL,
                    cantidad_total INT NOT NULL,
                    cantidad_procesada INT DEFAULT 0,
                    fecha_inicio DATETIME NOT NULL,
                    fecha_fin DATETIME NULL,
                    tiempo_total INT NULL,
                    eficiencia DECIMAL(5,2) NULL,
                    estado VARCHAR(20) DEFAULT 'en_proceso',
                    destino VARCHAR(50) NULL,
                    created_at DATETIME DEFAULT GETDATE()
                );
            `);
            console.log('✅ Tabla produccion_plotter creada');
        }
        
    } catch (error) {
        console.error('Error verificando tablas plotter:', error);
    }
}

// ============================================
// FUNCIÓN PARA REGISTRAR MOVIMIENTOS
// ============================================
async function registrarMovimiento(loteId, loteCodigo, areaOrigen, areaDestino, operador, esReingreso = false, observaciones = null) {
    try {
        let esReingresoDetectado = esReingreso;
        
        if (!esReingresoDetectado && areaDestino) {
            const historialAreas = await pool.request()
                .input('loteId', sql.Int, loteId)
                .input('areaDestino', sql.VarChar, areaDestino)
                .query(`
                    SELECT COUNT(*) as veces FROM lotes_movimientos 
                    WHERE lote_id = @loteId AND area_destino = @areaDestino
                `);
            
            if (historialAreas.recordset[0].veces > 0) {
                esReingresoDetectado = true;
                console.log(`🔄 REINGRESO DETECTADO: Lote ${loteCodigo} ya estuvo en ${areaDestino}`);
            }
        }
        
        let tiempoEnArea = null;
        if (areaOrigen) {
            const ultimoMovimiento = await pool.request()
                .input('loteId', sql.Int, loteId)
                .query(`
                    SELECT TOP 1 fecha_hora FROM lotes_movimientos 
                    WHERE lote_id = @loteId ORDER BY fecha_hora DESC
                `);
            
            if (ultimoMovimiento.recordset.length > 0) {
                const fechaAnterior = new Date(ultimoMovimiento.recordset[0].fecha_hora);
                tiempoEnArea = Math.floor((new Date() - fechaAnterior) / 1000 / 60);
            }
        }
        
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('areaOrigen', sql.VarChar, areaOrigen || null)
            .input('areaDestino', sql.VarChar, areaDestino)
            .input('tipoMovimiento', sql.VarChar, esReingresoDetectado ? 'reingreso' : 'normal')
            .input('esReingreso', sql.Bit, esReingresoDetectado ? 1 : 0)
            .input('operador', sql.VarChar, operador || 'Sistema')
            .input('tiempoEnArea', sql.Int, tiempoEnArea)
            .input('observaciones', sql.Text, observaciones || '')
            .query(`
                INSERT INTO lotes_movimientos 
                    (lote_id, lote_codigo, area_origen, area_destino, tipo_movimiento, 
                     es_reingreso, operador, tiempo_en_area, observaciones, fecha_hora)
                VALUES 
                    (@loteId, @loteCodigo, @areaOrigen, @areaDestino, @tipoMovimiento,
                     @esReingreso, @operador, @tiempoEnArea, @observaciones, GETDATE())
            `);
        
        console.log(`📝 Movimiento: ${loteCodigo} → ${areaDestino}`);
        
        broadcast('NUEVO_MOVIMIENTO', {
            lote: loteCodigo,
            desde: areaOrigen,
            hacia: areaDestino,
            esReingreso: esReingresoDetectado,
            operador: operador || 'Sistema',
            timestamp: new Date()
        });
        
        return { success: true, esReingreso: esReingresoDetectado };
    } catch (error) {
        console.error('Error registrando movimiento:', error);
        return { success: false, error: error.message };
    }
}

// ============================================
// WEBSOCKET SERVER
// ============================================
const wsServer = http.createServer();
const wss = new WebSocket.Server({ server: wsServer });
const clients = new Set();

wss.on('connection', (ws) => {
  console.log('✅ Cliente WebSocket conectado');
  clients.add(ws);
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      console.log('📨 Mensaje recibido:', data.type);
    } catch (error) {
      console.error('Error:', error);
    }
  });
  
  ws.on('close', () => {
    console.log('❌ Cliente WebSocket desconectado');
    clients.delete(ws);
  });
  
  ws.send(JSON.stringify({ type: 'CONNECTED', message: 'Conectado al servidor', timestamp: new Date() }));
});

function broadcast(event, data) {
  const message = JSON.stringify({ type: event, data, timestamp: new Date() });
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

const wsPort = 5002;
wsServer.listen(wsPort, () => {
  console.log(`🔌 Servidor WebSocket en ws://localhost:${wsPort}`);
});

// ============================================
// RUTAS BASE
// ============================================
app.get('/', (req, res) => {
    res.json({ status: 'ok', message: 'Backend funcionando', version: '4.0.0' });
});

app.get('/api/health', async (req, res) => {
    try {
        await connectDB();
        res.json({ status: 'healthy', database: 'connected', timestamp: new Date() });
    } catch (error) {
        res.status(500).json({ status: 'unhealthy', error: error.message });
    }
});

// ============================================
// ===== ENDPOINTS DEL BUZÓN DE DISEÑO =====
// ============================================

app.post('/api/diseno/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, avatar, color, especialidad, experiencia, email 
                FROM disenadores 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const disenador = result.recordset[0];
        
        const token = jwt.sign(
            { id: disenador.id, codigo: disenador.codigo, nombre: disenador.nombre, rol: 'disenador' },
            process.env.JWT_SECRET || 'tegra_secret_key_2026',
            { expiresIn: '8h' }
        );
        
        res.json({
            success: true,
            token,
            disenador
        });
        
    } catch (error) {
        console.error('Error en login diseñador:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

app.get('/api/diseno/lotes-publicos', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT 
                id, 
                codigo, 
                ISNULL(producto, 'Pendiente') as producto, 
                ISNULL(cliente, 'Pendiente') as cliente, 
                ISNULL(cantidad, 100) as cantidad, 
                ISNULL(prioridad, 'media') as prioridad,
                fecha_inicio as fechaInicio,
                turno,
                ISNULL(progreso, 0) as progreso,
                estado
            FROM lotes 
            WHERE area_actual = 'Diseño' 
              AND (disenador_asignado IS NULL OR disenador_asignado = 0)
              AND (estado != 'completado' AND estado != 'en_proceso')
              AND (tipo_asignacion IS NULL OR tipo_asignacion != 'privada')
            ORDER BY 
                CASE prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                fecha_inicio ASC
        `);
        res.json(result.recordset);
    } catch (error) {
        console.error('Error en /api/diseno/lotes-publicos:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/diseno/buzon-privado/:disenadorId', async (req, res) => {
    try {
        const { disenadorId } = req.params;
        await connectDB();
        
        const result = await pool.request()
            .input('disenadorId', sql.Int, disenadorId)
            .query(`
                SELECT 
                    id, 
                    codigo, 
                    ISNULL(producto, 'Pendiente') as producto, 
                    ISNULL(cliente, 'Pendiente') as cliente, 
                    ISNULL(cantidad, 100) as cantidad, 
                    ISNULL(prioridad, 'media') as prioridad,
                    fecha_inicio as fechaInicio,
                    fecha_asignacion as fechaAsignacion,
                    turno,
                    ISNULL(progreso, 0) as progreso,
                    estado,
                    disenador_nombre as disenadorNombre,
                    tipo_asignacion as tipoAsignacion,
                    notas
                FROM lotes 
                WHERE area_actual = 'Diseño' 
                  AND disenador_asignado = @disenadorId
                  AND tipo_asignacion = 'privada'
                  AND estado != 'completado'
                ORDER BY fecha_asignacion DESC
            `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error en /api/diseno/buzon-privado:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/diseno/mis-lotes/:disenadorId', async (req, res) => {
    try {
        const { disenadorId } = req.params;
        await connectDB();
        
        const result = await pool.request()
            .input('disenadorId', sql.Int, disenadorId)
            .query(`
                SELECT id, codigo, producto, cliente, cantidad, prioridad,
                       fecha_asignacion as fechaAsignacion,
                       DATEDIFF(MINUTE, fecha_asignacion, GETDATE()) as tiempoActual
                FROM lotes 
                WHERE disenador_asignado = @disenadorId 
                  AND estado = 'en_proceso'
                  AND area_actual = 'Diseño'
                ORDER BY fecha_asignacion ASC
            `);
        
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/diseno/historial/:disenadorId', async (req, res) => {
    try {
        const { disenadorId } = req.params;
        await connectDB();
        
        const result = await pool.request()
            .input('disenadorId', sql.Int, disenadorId)
            .query(`
                SELECT id, codigo, producto, cliente, cantidad, prioridad,
                       fecha_asignacion as fechaAsignacion, 
                       fecha_fin as fechaFin,
                       tiempo_real as tiempoReal
                FROM lotes 
                WHERE disenador_asignado = @disenadorId 
                  AND estado = 'completado'
                ORDER BY fecha_fin DESC
            `);
        
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/diseno/tomar-lote/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { disenadorId, tipoAsignacion } = req.body;
        
        await connectDB();
        
        const loteCheck = await pool.request()
            .input('id', sql.Int, id)
            .query('SELECT codigo, area_actual, estado FROM lotes WHERE id = @id');
        
        if (loteCheck.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const lote = loteCheck.recordset[0];
        
        if (lote.area_actual !== 'Diseño') {
            return res.status(400).json({ error: 'El lote no está en diseño' });
        }
        
        if (lote.estado === 'en_proceso') {
            return res.status(400).json({ error: 'Lote ya está en proceso' });
        }
        
        const disenador = await pool.request()
            .input('id', sql.Int, disenadorId)
            .query('SELECT nombre FROM disenadores WHERE id = @id');
        
        if (disenador.recordset.length === 0) {
            return res.status(404).json({ error: 'Diseñador no encontrado' });
        }
        
        const nombreDisenador = disenador.recordset[0].nombre;
        
        const result = await pool.request()
            .input('id', sql.Int, id)
            .input('disenadorId', sql.Int, disenadorId)
            .input('disenadorNombre', sql.VarChar, nombreDisenador)
            .input('tipoAsignacion', sql.VarChar, tipoAsignacion)
            .input('fechaAsignacion', sql.DateTime, new Date())
            .input('estado', sql.VarChar, 'en_proceso')
            .query(`
                UPDATE lotes 
                SET disenador_asignado = @disenadorId,
                    disenador_nombre = @disenadorNombre,
                    tipo_asignacion = @tipoAsignacion,
                    fecha_asignacion = @fechaAsignacion,
                    estado = @estado,
                    updated_at = GETDATE()
                WHERE id = @id;
                
                SELECT id, codigo, producto, cliente, cantidad, prioridad,
                       fecha_asignacion as fechaAsignacion
                FROM lotes WHERE id = @id
            `);
        
        await registrarMovimiento(id, lote.codigo, null, 'Diseño', nombreDisenador, false, `Lote tomado por diseñador ${nombreDisenador}`);
        
        broadcast('LOTE_TOMADO', {
            lote: result.recordset[0],
            disenador: nombreDisenador
        });
        
        res.json(result.recordset[0]);
        
    } catch (error) {
        console.error('Error al tomar lote:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/diseno/finalizar-lote/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { tiempoReal } = req.body;
        
        await connectDB();
        
        const loteInfo = await pool.request()
            .input('id', sql.Int, id)
            .query('SELECT codigo, disenador_nombre FROM lotes WHERE id = @id');
        
        if (loteInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const lote = loteInfo.recordset[0];
        
        const result = await pool.request()
            .input('id', sql.Int, id)
            .input('tiempoReal', sql.Int, tiempoReal)
            .input('fechaFin', sql.DateTime, new Date())
            .input('areaActual', sql.VarChar, 'Calidad')
            .input('estado', sql.VarChar, 'pendiente')
            .input('notas', sql.Text, `Lote finalizado en diseño. Tiempo: ${tiempoReal} min. Pendiente inspección de calidad.`)
            .query(`
                UPDATE lotes 
                SET tiempo_real = @tiempoReal,
                    fecha_fin = @fechaFin,
                    area_actual = @areaActual,
                    estado = @estado,
                    notas = CONCAT(ISNULL(notas, ''), CHAR(10), @notas),
                    updated_at = GETDATE()
                WHERE id = @id;
                
                SELECT id, codigo, producto, cliente, cantidad, prioridad, estado,
                       area_actual as areaActual, tiempo_real as tempoReal,
                       disenador_nombre as disenadorNombre, fecha_asignacion as fechaAsignacion,
                       notas
                FROM lotes WHERE id = @id
            `);
        
        const loteFinalizado = result.recordset[0];
        
        await registrarMovimiento(id, lote.codigo, 'Diseño', 'Calidad', lote.disenador_nombre, false, `Lote finalizado en diseño. Tiempo: ${tiempoReal} min.`);
        
        broadcast('LOTE_FINALIZADO', {
            lote: loteFinalizado,
            disenador: lote.disenador_nombre,
            tempoReal,
            destino: 'Calidad'
        });
        
        broadcast('NUEVO_LOTE_CALIDAD', {
            lote: loteFinalizado,
            mensaje: `Nuevo lote listo para inspección: ${lote.codigo}`,
            timestamp: new Date()
        });
        
        res.json(loteFinalizado);
        
    } catch (error) {
        console.error('Error al finalizar lote:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/diseno/estadisticas/:disenadorId', async (req, res) => {
    try {
        const { disenadorId } = req.params;
        await connectDB();
        
        const result = await pool.request()
            .input('disenadorId', sql.Int, disenadorId)
            .query(`
                SELECT 
                    COUNT(CASE WHEN estado = 'en_proceso' THEN 1 END) as enProceso,
                    COUNT(CASE WHEN estado = 'completado' THEN 1 END) as completados,
                    AVG(CASE WHEN tiempo_real IS NOT NULL THEN tiempo_real END) as tiempoPromedio,
                    COUNT(CASE WHEN tipo_asignacion = 'publica' THEN 1 END) as tomadosPublicos,
                    COUNT(CASE WHEN tipo_asignacion = 'privada' THEN 1 END) as tomadosPrivados
                FROM lotes 
                WHERE disenador_asignado = @disenadorId
            `);
        
        const stats = result.recordset[0];
        const total = (stats.enProceso || 0) + (stats.completados || 0);
        const eficiencia = total > 0 ? Math.round((stats.completados / total) * 100) : 0;
        
        res.json({
            enProceso: stats.enProceso || 0,
            completados: stats.completados || 0,
            tiempoPromedio: Math.round(stats.tiempoPromedio || 0),
            eficiencia: eficiencia,
            tomadosPublicos: stats.tomadosPublicos || 0,
            tomadosPrivados: stats.tomadosPrivados || 0,
            pendientesPublicos: 0,
            pendientesPrivados: 0
        });
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/diseno/disenadores', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, avatar, color, especialidad, experiencia, email
            FROM disenadores WHERE activo = 1 ORDER BY nombre
        `);
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/diseno/asignar-privado', async (req, res) => {
    try {
        const { loteId, disenadorId, disenadorNombre, notas, tipoAsignacion } = req.body;
        
        if (!loteId || !disenadorId) {
            return res.status(400).json({ error: 'Lote y diseñador son requeridos' });
        }
        
        await connectDB();
        
        const loteCheck = await pool.request()
            .input('id', sql.Int, loteId)
            .query(`
                SELECT id, codigo, area_actual, estado, disenador_asignado 
                FROM lotes 
                WHERE id = @id
            `);
        
        if (loteCheck.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const lote = loteCheck.recordset[0];
        
        if (lote.disenador_asignado && lote.disenador_asignado > 0) {
            return res.status(400).json({ error: 'El lote ya tiene un diseñador asignado' });
        }
        
        if (lote.area_actual !== 'Diseño') {
            return res.status(400).json({ error: 'El lote no está en el área de Diseño' });
        }
        
        const result = await pool.request()
            .input('id', sql.Int, loteId)
            .input('disenadorId', sql.Int, disenadorId)
            .input('disenadorNombre', sql.VarChar, disenadorNombre)
            .input('tipoAsignacion', sql.VarChar, tipoAsignacion || 'privada')
            .input('fechaAsignacion', sql.DateTime, new Date())
            .input('notas', sql.Text, notas || `Asignación privada a ${disenadorNombre}`)
            .query(`
                UPDATE lotes 
                SET disenador_asignado = @disenadorId,
                    disenador_nombre = @disenadorNombre,
                    tipo_asignacion = @tipoAsignacion,
                    fecha_asignacion = @fechaAsignacion,
                    estado = 'pendiente',
                    notas = CONCAT(ISNULL(notas, ''), CHAR(10), @notas),
                    updated_at = GETDATE()
                WHERE id = @id;
                
                SELECT id, codigo, producto, cliente, cantidad, prioridad,
                       disenador_nombre as disenadorNombre,
                       tipo_asignacion as tipoAsignacion,
                       fecha_asignacion as fechaAsignacion,
                       notas
                FROM lotes WHERE id = @id
            `);
        
        const loteAsignado = result.recordset[0];
        
        await registrarMovimiento(loteId, lote.codigo, null, 'Diseño', disenadorNombre, false, `Asignación privada a ${disenadorNombre}`);
        
        broadcast('LOTE_ASIGNADO_PRIVADO', {
            lote: loteAsignado,
            disenador: disenadorNombre,
            disenadorId: disenadorId,
            mensaje: `📌 Nuevo lote privado asignado: ${lote.codigo}`,
            timestamp: new Date()
        });
        
        const mensajePrivado = JSON.stringify({
            type: 'NUEVO_LOTE_PRIVADO',
            data: {
                lote: loteAsignado,
                mensaje: `📌 Nuevo lote privado asignado para ti: ${lote.codigo}`,
                timestamp: new Date()
            }
        });
        
        clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(mensajePrivado);
            }
        });
        
        console.log(`✅ Lote ${lote.codigo} asignado privadamente a ${disenadorNombre}`);
        
        res.json({ 
            success: true, 
            message: `Lote asignado privadamente a ${disenadorNombre}`,
            lote: loteAsignado
        });
        
    } catch (error) {
        console.error('Error en asignación privada:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== ENDPOINTS PARA ÓRDENES =====
// ============================================

app.get('/api/ordenes', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT 
                id,
                codigo,
                producto,
                cliente,
                cantidad,
                estado,
                area_actual as area,
                turno,
                prioridad,
                progreso,
                responsable,
                fecha_inicio as fechaInicio,
                fecha_entrega as fechaEntrega,
                notas,
                disenador_nombre as disenadorNombre,
                fecha_asignacion as fechaAsignacion
            FROM lotes 
            ORDER BY 
                CASE prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                fecha_inicio DESC
        `);
        res.json(result.recordset);
    } catch (error) {
        console.error('Error en /api/ordenes:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/ordenes/estadisticas', async (req, res) => {
    try {
        await connectDB();
        
        const total = await pool.request().query('SELECT COUNT(*) as total FROM lotes');
        const completadas = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado = 'completado'");
        const pendientes = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado = 'pendiente'");
        const enProceso = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado = 'en_proceso'");
        const altaPrioridad = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE prioridad = 'alta' AND estado != 'completado'");
        
        res.json({
            total: total.recordset[0].total,
            completadas: completadas.recordset[0].total,
            pendientes: pendientes.recordset[0].total,
            enProceso: enProceso.recordset[0].total,
            criticas: altaPrioridad.recordset[0].total,
            timestamp: new Date()
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/ordenes/completas', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                l.id,
                l.codigo,
                l.producto,
                l.cliente,
                l.cantidad,
                l.prioridad,
                l.estado,
                l.area_actual as areaActual,
                l.turno,
                l.progreso,
                l.fecha_inicio as fechaInicio,
                l.fecha_entrega as fechaEntrega,
                l.notas,
                CASE 
                    WHEN l.area_actual = 'Diseño' AND l.disenador_nombre IS NOT NULL THEN l.disenador_nombre
                    ELSE l.responsable
                END as responsableActual,
                CASE 
                    WHEN l.area_actual = 'Diseño' AND l.disenador_nombre IS NOT NULL THEN '🎨 Diseñador'
                    ELSE '📋 Sistema'
                END as tipoResponsable,
                DATEDIFF(MINUTE, l.fecha_inicio, GETDATE()) as minutosEnArea,
                FORMAT(l.fecha_inicio, 'HH:mm') as horaEntrada,
                FORMAT(l.fecha_inicio, 'dd/MM/yyyy HH:mm') as fechaHoraEntrada,
                l.disenador_nombre as disenador,
                l.responsable as responsableSistema,
                FORMAT(l.fecha_inicio, 'dd/MM/yyyy HH:mm') as fechaInicioFormateada,
                CASE WHEN l.fecha_fin IS NOT NULL THEN FORMAT(l.fecha_fin, 'dd/MM/yyyy HH:mm') ELSE NULL END as fechaFinFormateada,
                CASE WHEN l.fecha_entrega IS NOT NULL THEN FORMAT(l.fecha_entrega, 'dd/MM/yyyy') ELSE NULL END as fechaEntregaFormateada
            FROM lotes l
            ORDER BY l.fecha_inicio DESC
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error en /api/ordenes/completas:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== RUTAS EXISTENTES (USUARIOS, AUTH, ETC.) =====
// ============================================

app.get('/api/usuarios', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, email, nombre, rol, avatar, departamento, 
                   fecha_ingreso as fechaIngreso, ultimo_acceso as ultimoAcceso
            FROM usuarios 
            WHERE activo = 1
            ORDER BY nombre
        `);
        res.json(result.recordset);
    } catch (error) {
        console.error('Error en /api/usuarios:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/usuarios/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await connectDB();
        const result = await pool.request()
            .input('id', sql.Int, id)
            .query(`
                SELECT id, email, nombre, rol, avatar, departamento, 
                       fecha_ingreso as fechaIngreso
                FROM usuarios 
                WHERE id = @id AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        res.json(result.recordset[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email y contraseña son requeridos' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('email', sql.VarChar, email)
            .query('SELECT id, email, nombre, rol, avatar FROM usuarios WHERE email = @email AND activo = 1');
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Usuario no encontrado' });
        }
        
        const usuario = result.recordset[0];
        
        const passResult = await pool.request()
            .input('email', sql.VarChar, email)
            .input('password', sql.VarChar, password)
            .query('SELECT id FROM usuarios WHERE email = @email AND password = @password');
        
        if (passResult.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Contraseña incorrecta' });
        }
        
        const token = jwt.sign(
            { id: usuario.id, email: usuario.email, rol: usuario.rol, nombre: usuario.nombre },
            process.env.JWT_SECRET || 'tegra_secret_key_2026',
            { expiresIn: '8h' }
        );
        
        res.json({
            success: true,
            token,
            user: {
                id: usuario.id,
                email: usuario.email,
                nombre: usuario.nombre,
                rol: usuario.rol,
                avatar: usuario.avatar || usuario.nombre?.charAt(0).toUpperCase() || 'U'
            }
        });
        
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
});

app.get('/api/auth/me', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'No autorizado' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'tegra_secret_key_2026');
        
        await connectDB();
        const result = await pool.request()
            .input('id', sql.Int, decoded.id)
            .query(`
                SELECT id, nombre, email, rol, departamento, fecha_ingreso as fechaIngreso, 
                       ultimo_acceso as ultimoAcceso
                FROM usuarios 
                WHERE id = @id
            `);
        
        if (result.recordset.length > 0) {
            res.json(result.recordset[0]);
        } else {
            res.status(404).json({ error: 'Usuario no encontrado' });
        }
    } catch (error) {
        res.status(401).json({ error: 'Token inválido' });
    }
});

app.get('/api/areas', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, nombre, codigo, color, orden FROM areas WHERE activo = 1 ORDER BY orden
        `);
        res.json(result.recordset);
    } catch (error) {
        console.error('Error en /api/areas:', error);
        res.status(500).json({ error: error.message });
    }
});
// ============================================
// ENDPOINT PARA OBTENER MOVIMIENTOS DE UN LOTE
// ============================================
app.get('/api/lotes/:id/movimientos', async (req, res) => {
    try {
        const { id } = req.params;
        
        await connectDB();
        
        // Obtener movimientos del lote
        const movimientos = await pool.request()
            .input('loteId', sql.Int, id)
            .query(`
                SELECT 
                    m.id,
                    m.lote_id as loteId,
                    m.lote_codigo as loteCodigo,
                    m.area_origen as areaOrigen,
                    m.area_destino as areaDestino,
                    m.tipo_movimiento as tipoMovimiento,
                    m.es_reingreso as esReingreso,
                    m.operador,
                    m.fecha_hora as fechaHora,
                    FORMAT(m.fecha_hora, 'dd/MM/yyyy HH:mm:ss') as fechaFormateada,
                    m.tiempo_en_area as tiempoEnArea,
                    m.observaciones,
                    CASE 
                        WHEN m.es_reingreso = 1 THEN 'reingreso'
                        ELSE 'normal'
                    END as tipo
                FROM lotes_movimientos m
                WHERE m.lote_id = @loteId
                ORDER BY m.fecha_hora ASC
            `);
        
        // Calcular estadísticas
        const totalMovimientos = movimientos.recordset.length;
        const totalReingresos = movimientos.recordset.filter(m => m.esReingreso === 1).length;
        const tiempoTotal = movimientos.recordset.reduce((acc, m) => acc + (m.tiempoEnArea || 0), 0);
        const tiempoPromedio = totalMovimientos > 0 ? Math.round(tiempoTotal / totalMovimientos) : 0;
        
        // Obtener información del lote
        const loteInfo = await pool.request()
            .input('id', sql.Int, id)
            .query(`
                SELECT 
                    codigo, producto, cliente, cantidad, prioridad, 
                    area_actual as areaActual, estado, progreso, fecha_inicio as fechaInicio
                FROM lotes 
                WHERE id = @id
            `);
        
        res.json({
            success: true,
            lote: loteInfo.recordset[0] || null,
            movimientos: movimientos.recordset,
            estadisticas: {
                totalMovimientos: totalMovimientos,
                totalReingresos: totalReingresos,
                tiempoTotal: tiempoTotal,
                tiempoPromedio: tiempoPromedio,
                areasVisitadas: [...new Set(movimientos.recordset.map(m => m.areaDestino))].length
            }
        });
        
    } catch (error) {
        console.error('❌ Error obteniendo movimientos:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message,
            movimientos: [],
            estadisticas: {
                totalMovimientos: 0,
                totalReingresos: 0,
                tiempoTotal: 0,
                tiempoPromedio: 0,
                areasVisitadas: 0
            }
        });
    }
});
// ============================================
// ===== ENDPOINT PRINCIPAL DE LOTES =====
// ============================================

app.get('/api/lotes', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT 
                l.id, 
                l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.estado, 'pendiente') as estado,
                ISNULL(l.area_actual, 'RH') as areaActual,
                ISNULL(l.progreso, 0) as progreso,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.responsable, 
                l.fecha_inicio as fechaInicio, 
                l.fecha_fin as fechaFin,
                l.disenador_nombre as disenadorNombre, 
                l.fecha_asignacion as fechaAsignacion,
                l.turno, 
                l.fecha_entrega as fechaEntrega, 
                l.notas,
                l.operador_nombre as operadorNombre,
                l.fecha_operador_asignacion as fechaOperadorAsignacion,
                DATEDIFF(MINUTE, l.fecha_inicio, GETDATE()) as tiempoActual,
                ISNULL(l.rh_status, 'no_ingresado') as rh_status,
                l.fecha_ingreso_rh as fechaIngresoRH,
                l.fecha_salida_rh as fechaSalidaRH,
                l.tiempo_en_rh as tiempoEnRH,
                l.motivo_ingreso as motivoIngreso,
                l.motivo_salida as motivoSalida,
                l.observaciones_ingreso as observacionesIngreso,
                l.observaciones_salida as observacionesSalida,
                l.operador_ingreso as operadorIngreso,
                l.operador_salida as operadorSalida,
                l.destino_salida as destinoSalida,
                l.ultimaArea
            FROM lotes l
            ORDER BY l.fecha_inicio DESC
        `);
        res.json(result.recordset);
    } catch (error) {
        console.error('Error en /api/lotes:', error);
        res.json([]);
    }
});

app.get('/api/lotes/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await connectDB();
        const result = await pool.request()
            .input('id', sql.Int, id)
            .query(`
                SELECT id, codigo, producto, cliente, cantidad, estado, 
                       area_actual as areaActual, progreso, prioridad, 
                       responsable, fecha_inicio as fechaInicio, fecha_fin as fechaFin,
                       disenador_nombre as disenadorNombre, fecha_asignacion as fechaAsignacion,
                       turno, fecha_entrega as fechaEntrega, notas,
                       operador_nombre as operadorNombre, fecha_operador_asignacion as fechaOperadorAsignacion,
                       rh_status, fecha_ingreso_rh, fecha_salida_rh, tiempo_en_rh,
                       motivo_ingreso, motivo_salida, observaciones_ingreso, observaciones_salida,
                       operador_ingreso, operador_salida, destino_salida, ultimaArea
                FROM lotes 
                WHERE id = @id
            `);
        
        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        res.json(result.recordset[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/lotes/buscar/:codigo', async (req, res) => {
    try {
        const { codigo } = req.params;
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT 
                    id, codigo, 
                    ISNULL(producto, 'Pendiente') as producto,
                    ISNULL(cliente, 'Pendiente') as cliente,
                    ISNULL(cantidad, 100) as cantidad,
                    ISNULL(prioridad, 'media') as prioridad,
                    ISNULL(estado, 'pendiente') as estado,
                    ISNULL(area_actual, 'RH') as areaActual,
                    fecha_inicio as fechaInicio,
                    ISNULL(rh_status, 'no_ingresado') as rh_status,
                    ISNULL(fecha_ingreso_rh, GETDATE()) as fechaIngresoRH,
                    fecha_salida_rh as fechaSalidaRH,
                    tiempo_en_rh as tiempoEnRH,
                    motivo_ingreso as motivoIngreso,
                    motivo_salida as motivoSalida,
                    observaciones_ingreso as observacionesIngreso,
                    observaciones_salida as observacionesSalida,
                    operador_ingreso as operadorIngreso,
                    operador_salida as operadorSalida,
                    destino_salida as destinoSalida,
                    ultimaArea,
                    disenador_nombre as disenadorNombre,
                    tipo_asignacion as tipoAsignacion
                FROM lotes 
                WHERE codigo = @codigo
            `);
        
        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        res.json(result.recordset[0]);
        
    } catch (error) {
        console.error('Error buscando lote:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/lotes', async (req, res) => {
    try {
        const { 
            codigo, producto, cliente, cantidad, prioridad, 
            areaActual, turno, fechaEntrega, 
            motivoIngreso, observacionesIngreso, operadorNombre,
            fechaIngresoRH
        } = req.body;
        
        await connectDB();
        
        const existingLote = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query('SELECT id, codigo FROM lotes WHERE codigo = @codigo');
        
        if (existingLote.recordset.length > 0) {
            const loteExistente = existingLote.recordset[0];
            
            await pool.request()
                .input('id', sql.Int, loteExistente.id)
                .input('producto', sql.VarChar, producto || 'Pendiente')
                .input('cliente', sql.VarChar, cliente || 'Pendiente')
                .input('cantidad', sql.Int, cantidad || 100)
                .input('prioridad', sql.VarChar, prioridad || 'media')
                .input('operadorNombre', sql.VarChar, operadorNombre || 'Sistema')
                .input('motivoIngreso', sql.VarChar, motivoIngreso || 'Ingreso a RH')
                .input('observaciones', sql.Text, observacionesIngreso || '')
                .input('fechaIngreso', sql.DateTime, fechaIngresoRH ? new Date(fechaIngresoRH) : new Date())
                .query(`
                    UPDATE lotes 
                    SET rh_status = 'en_espera',
                        fecha_ingreso_rh = @fechaIngreso,
                        area_actual = 'RH',
                        motivo_ingreso = @motivoIngreso,
                        observaciones_ingreso = @observaciones,
                        operador_ingreso = @operadorNombre,
                        producto = ISNULL(@producto, producto),
                        cliente = ISNULL(@cliente, cliente),
                        cantidad = ISNULL(@cantidad, cantidad),
                        prioridad = ISNULL(@prioridad, prioridad),
                        updated_at = GETDATE()
                    WHERE id = @id
                `);
            
            await registrarMovimiento(loteExistente.id, codigo, null, 'RH', operadorNombre || 'Sistema', false, `Ingreso a RH: ${motivoIngreso || 'Ingreso a RH'}`);
            
            broadcast('LOTE_INGRESADO_RH', { lote: codigo, operador: operadorNombre, timestamp: new Date() });
            
            const loteActualizado = await pool.request()
                .input('id', sql.Int, loteExistente.id)
                .query('SELECT * FROM lotes WHERE id = @id');
            
            return res.json({ 
                ...loteActualizado.recordset[0], 
                mensaje: 'Lote ya existía, actualizado para RH',
                rh_status: 'en_espera'
            });
        }
        
        // Determinar rh_status basado en areaActual
        const rhStatusValue = (areaActual === 'RH' || areaActual === 'Recepción') ? 'en_espera' : 'no_ingresado';
        const fechaIngresoRHValue = (areaActual === 'RH' || areaActual === 'Recepción') ? (fechaIngresoRH ? new Date(fechaIngresoRH) : new Date()) : null;
        const motivoIngresoValue = (areaActual === 'RH' || areaActual === 'Recepción') ? (motivoIngreso || 'Ingreso a RH') : null;
        const observacionesIngresoValue = (areaActual === 'RH' || areaActual === 'Recepción') ? (observacionesIngreso || '') : '';
        const operadorIngresoValue = (areaActual === 'RH' || areaActual === 'Recepción') ? (operadorNombre || 'Sistema') : null;
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo)
            .input('producto', sql.VarChar, producto || 'Pendiente')
            .input('cliente', sql.VarChar, cliente || 'Pendiente')
            .input('cantidad', sql.Int, cantidad || 100)
            .input('prioridad', sql.VarChar, prioridad || 'media')
            .input('areaActual', sql.VarChar, areaActual || 'RH')
            .input('turno', sql.VarChar, turno || 'Mañana')
            .input('fechaEntrega', sql.Date, fechaEntrega || null)
            .input('estado', sql.VarChar, 'pendiente')
            .input('responsable', sql.VarChar, 'Sistema')
            .input('rh_status', sql.VarChar, rhStatusValue)
            .input('fechaIngresoRH', sql.DateTime, fechaIngresoRHValue)
            .input('motivoIngreso', sql.VarChar, motivoIngresoValue)
            .input('observacionesIngreso', sql.Text, observacionesIngresoValue)
            .input('operadorIngreso', sql.VarChar, operadorIngresoValue)
            .query(`
                INSERT INTO lotes (codigo, producto, cliente, cantidad, prioridad, area_actual, turno, fecha_entrega, estado, responsable, fecha_inicio,
                                   rh_status, fecha_ingreso_rh, motivo_ingreso, observaciones_ingreso, operador_ingreso)
                VALUES (@codigo, @producto, @cliente, @cantidad, @prioridad, @areaActual, @turno, @fechaEntrega, @estado, @responsable, GETDATE(),
                        @rh_status, @fechaIngresoRH, @motivoIngreso, @observacionesIngreso, @operadorIngreso);
                SELECT SCOPE_IDENTITY() as id;
            `);
        
        const nuevoLote = await pool.request()
            .input('id', sql.Int, result.recordset[0].id)
            .query(`
                SELECT id, codigo, producto, cliente, cantidad, estado, area_actual as areaActual, 
                       progreso, prioridad, responsable, fecha_inicio as fechaInicio,
                       rh_status, fecha_ingreso_rh as fechaIngresoRH
                FROM lotes 
                WHERE id = @id
            `);
        
        await registrarMovimiento(result.recordset[0].id, codigo, null, areaActual || 'RH', operadorNombre || 'Sistema', false, `Lote creado en ${areaActual || 'RH'}`);
        
        broadcast('NUEVO_LOTE', { lote: nuevoLote.recordset[0], timestamp: new Date() });
        broadcast('LOTE_INGRESADO_RH', { lote: codigo, operador: operadorNombre, timestamp: new Date() });
        
        res.json(nuevoLote.recordset[0]);
        
    } catch (error) {
        console.error('Error en POST /api/lotes:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== ENDPOINT PARA MOVER LOTES (CORREGIDO CON SUBLIMADO Y RH) =====
// ============================================

app.put('/api/lotes/:id/mover', async (req, res) => {
    try {
        const { id } = req.params;
        const { areaId, areaNombre, desde, inspector, resultado, puntaje, nivelCalidad, observaciones, defectos, operador, motivo, fechaSalidaRH, esReingreso } = req.body;
        
        let destinoNombre = areaNombre;
        
        if (!destinoNombre && areaId) {
            const areaIdNum = parseInt(areaId);
            if (isNaN(areaIdNum)) {
                return res.status(400).json({ error: 'El área ID debe ser un número' });
            }
            
            const areaResult = await pool.request()
                .input('areaId', sql.Int, areaIdNum)
                .query('SELECT nombre FROM areas WHERE id = @areaId');
            
            if (areaResult.recordset.length === 0) {
                return res.status(404).json({ error: 'Área no encontrada' });
            }
            destinoNombre = areaResult.recordset[0].nombre;
        }
        
        if (!destinoNombre) {
            return res.status(400).json({ error: 'No se especificó un área destino' });
        }
        
        await connectDB();
        
        const loteAntes = await pool.request()
            .input('id', sql.Int, id)
            .query('SELECT codigo, area_actual, estado, progreso, fecha_ingreso_rh, rh_status FROM lotes WHERE id = @id');
        
        if (loteAntes.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const areaAnterior = loteAntes.recordset[0]?.area_actual || 'Desconocido';
        const loteCodigo = loteAntes.recordset[0]?.codigo;
        const progresoActual = loteAntes.recordset[0]?.progreso || 0;
        
        // 🔥 DETERMINAR NUEVO ESTADO
        let nuevoEstado = 'en_proceso';
        let nuevoProgreso = progresoActual;
        
        if (destinoNombre === 'Almacén') {
            nuevoEstado = 'completado';
            nuevoProgreso = 100;
        } else if (destinoNombre === 'Calidad') {
            nuevoEstado = 'pendiente';
            nuevoProgreso = progresoActual;
        } else if (destinoNombre === 'Incompleto') {
            nuevoEstado = 'rechazado';
        } else if (destinoNombre === 'Sublimado') {
            nuevoEstado = 'pendiente';
            nuevoProgreso = progresoActual;
        } else {
            nuevoEstado = 'en_proceso';
            nuevoProgreso = Math.min(100, progresoActual + 10);
        }
        
        let updateFields = `
            area_actual = @destino,
            estado = @estado,
            progreso = @progreso,
            ultimaArea = @areaAnterior,
            updated_at = GETDATE()
        `;
        
        // 🔥 CORRECCIÓN: Cuando el destino es RH, actualizar rh_status correctamente
        if (destinoNombre === 'RH' || destinoNombre === 'Recepción') {
            updateFields += `, rh_status = 'en_espera', fecha_ingreso_rh = GETDATE(), motivo_ingreso = @motivo, operador_ingreso = @operador`;
        } else if (destinoNombre === 'Almacén' || destinoNombre === 'Calidad' || destinoNombre === 'Sublimado' || destinoNombre === 'Plotter') {
            // Si sale de RH hacia otra área, marcar como completado en RH
            if (areaAnterior === 'RH') {
                updateFields += `, rh_status = 'completado', fecha_salida_rh = GETDATE(), destino_salida = @destino, operador_salida = @operador, motivo_salida = @motivo`;
            } else {
                updateFields += `, rh_status = 'no_ingresado'`;
            }
        }
        
        // Calcular tiempo en RH si viene de RH
        if (areaAnterior === 'RH' && loteAntes.recordset[0]?.fecha_ingreso_rh) {
            const fechaIngreso = loteAntes.recordset[0].fecha_ingreso_rh;
            const tiempoEnRH = Math.floor((new Date() - new Date(fechaIngreso)) / (1000 * 60));
            updateFields += `, tiempo_en_rh = ${tiempoEnRH}`;
        }
        
        if (inspector) updateFields += `, inspector_nombre = @inspector`;
        if (resultado) updateFields += `, resultado_inspeccion = @resultado`;
        if (puntaje) updateFields += `, puntaje_calidad = @puntaje`;
        if (nivelCalidad) updateFields += `, nivel_calidad = @nivelCalidad`;
        if (observaciones) updateFields += `, observaciones = CONCAT(ISNULL(observaciones, ''), CHAR(10), @fechaInspeccion, ' - ', @observaciones)`;
        if (defectos) updateFields += `, defectos = @defectos`;
        
        const query = `
            UPDATE lotes 
            SET ${updateFields}
            WHERE id = @id;
            
            SELECT * FROM lotes WHERE id = @id
        `;
        
        const request = pool.request();
        request.input('id', sql.Int, id);
        request.input('destino', sql.VarChar, destinoNombre);
        request.input('estado', sql.VarChar, nuevoEstado);
        request.input('progreso', sql.Int, nuevoProgreso);
        request.input('areaAnterior', sql.VarChar, areaAnterior);
        request.input('operador', sql.VarChar, operador || 'Sistema');
        request.input('motivo', sql.VarChar, motivo || 'Movimiento');
        
        if (inspector) request.input('inspector', sql.VarChar, inspector);
        if (resultado) request.input('resultado', sql.VarChar, resultado);
        if (puntaje) request.input('puntaje', sql.Int, puntaje);
        if (nivelCalidad) request.input('nivelCalidad', sql.VarChar, nivelCalidad);
        if (observaciones) request.input('observaciones', sql.Text, observaciones);
        if (defectos) request.input('defectos', sql.Text, JSON.stringify(defectos));
        request.input('fechaInspeccion', sql.VarChar, new Date().toLocaleString());
        
        const result = await request.query(query);
        const loteActualizado = result.recordset[0];
        
        console.log(`✅ Lote ${loteCodigo} movido de ${areaAnterior} a ${destinoNombre} (estado: ${nuevoEstado})`);
        
        await registrarMovimiento(id, loteCodigo, areaAnterior, destinoNombre, operador || inspector || 'Sistema', esReingreso);
        
        // Broadcasts
        broadcast('MOVIMIENTO_LOTE', {
            lote: loteCodigo,
            desde: areaAnterior,
            hacia: destinoNombre,
            timestamp: new Date()
        });
        
        if (destinoNombre === 'Sublimado') {
            broadcast('NUEVO_LOTE_SUBLIMADO', {
                lote: loteCodigo,
                desde: areaAnterior,
                mensaje: `📦 Nuevo lote ${loteCodigo} disponible en Sublimado`,
                timestamp: new Date()
            });
        }
        
        if (destinoNombre === 'Calidad') {
            broadcast('NUEVO_LOTE_CALIDAD', {
                lote: loteCodigo,
                timestamp: new Date()
            });
        }
        
        if (destinoNombre === 'RH' || destinoNombre === 'Recepção') {
            broadcast('LOTE_INGRESADO_RH', {
                lote: loteCodigo,
                operador: operador || 'Sistema',
                timestamp: new Date()
            });
        }
        
        res.json(loteActualizado);
        
    } catch (error) {
        console.error('❌ Error en mover lote:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/ordenes/asignar-operador/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { operadorId, operadorNombre } = req.body;
        
        await connectDB();
        
        const result = await pool.request()
            .input('id', sql.Int, id)
            .input('operadorId', sql.Int, operadorId)
            .input('operadorNombre', sql.VarChar, operadorNombre)
            .input('fechaAsignacion', sql.DateTime, new Date())
            .query(`
                UPDATE lotes 
                SET operador_asignado = @operadorId,
                    operador_nombre = @operadorNombre,
                    fecha_operador_asignacion = @fechaAsignacion,
                    updated_at = GETDATE()
                WHERE id = @id;
                
                SELECT id, codigo, operador_nombre, fecha_operador_asignacion FROM lotes WHERE id = @id
            `);
        
        broadcast('OPERADOR_ASIGNADO', {
            lote: result.recordset[0],
            operador: operadorNombre
        });
        
        res.json({ success: true, lote: result.recordset[0] });
        
    } catch (error) {
        console.error('Error al asignar operador:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/lotes/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await connectDB();
        
        const loteAntes = await pool.request()
            .input('id', sql.Int, id)
            .query('SELECT codigo FROM lotes WHERE id = @id');
        
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM lotes_movimientos WHERE lote_id = @id');
        
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM lotes WHERE id = @id');
        
        if (loteAntes.recordset.length > 0) {
            broadcast('LOTE_ELIMINADO', { lote: loteAntes.recordset[0].codigo, timestamp: new Date() });
        }
        
        res.json({ success: true, message: 'Lote eliminado' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/diseno/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, codigo, producto, cliente, cantidad, fecha_inicio as fechaInicio
            FROM lotes 
            WHERE area_actual = 'Diseño' AND estado = 'pendiente'
            ORDER BY fecha_inicio ASC
        `);
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/calidad/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, codigo, producto, cliente, cantidad, fecha_inicio as fechaInicio
            FROM lotes 
            WHERE area_actual = 'Calidad' AND estado = 'pendiente'
            ORDER BY fecha_inicio ASC
        `);
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/maquinas/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, codigo, producto, cliente, cantidad, fecha_inicio as fechaInicio, area_actual
            FROM lotes 
            WHERE (area_actual = 'Sublimado' OR area_actual = 'Plotter') AND estado = 'pendiente'
            ORDER BY fecha_inicio ASC
        `);
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/estadisticas', async (req, res) => {
    try {
        await connectDB();
        
        const totalLotes = await pool.request().query('SELECT COUNT(*) as total FROM lotes');
        const lotesActivos = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado != 'completado'");
        const lotesDiseno = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE area_actual = 'Diseño'");
        const lotesCalidad = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE area_actual = 'Calidad'");
        const lotesProduccion = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE area_actual IN ('Sublimado', 'Plotter')");
        
        res.json({
            totalLotes: totalLotes.recordset[0].total,
            lotesActivos: lotesActivos.recordset[0].total,
            lotesDiseno: lotesDiseno.recordset[0].total,
            lotesCalidad: lotesCalidad.recordset[0].total,
            lotesProduccion: lotesProduccion.recordset[0].total,
            timestamp: new Date()
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/atrasos', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT 
                id, 
                codigo as lote, 
                cliente, 
                area_actual as area, 
                cantidad as piezas,
                DATEDIFF(day, fecha_inicio, GETDATE()) as dias,
                prioridad,
                CASE 
                    WHEN progreso < 15 THEN 'GRAVE'
                    WHEN progreso < 25 THEN 'MEDIO'
                    ELSE 'LEVE'
                END as estado,
                progreso,
                responsable
            FROM lotes 
            WHERE progreso < 30 AND estado != 'completado'
            ORDER BY dias DESC
        `);
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== ENDPOINTS PARA MÓDULO RH (CORREGIDOS) =====
// ============================================

// Login de operador RH
app.post('/api/rh/operadores/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        // Buscar en la tabla rh_operadores
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, turno, especialidad, experiencia, activo
                FROM rh_operadores 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código de carnet inválido' });
        }
        
        const operador = result.recordset[0];
        
        // Actualizar último acceso
        await pool.request()
            .input('id', sql.Int, operador.id)
            .query('UPDATE rh_operadores SET ultimo_acceso = GETDATE() WHERE id = @id');
        
        res.json({
            success: true,
            operador: {
                id: operador.id,
                codigo: operador.codigo,
                nombre: operador.nombre,
                email: operador.email,
                avatar: operador.avatar || operador.nombre?.charAt(0).toUpperCase(),
                color: operador.color || '#3b82f6',
                turno: operador.turno || 'Matutino',
                especialidad: operador.especialidad,
                experiencia: operador.experiencia
            }
        });
        
    } catch (error) {
        console.error('Error en login operador RH:', error);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
});

// Obtener lotes pendientes en RH (CORREGIDO)
app.get('/api/rh/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                l.id, l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.area_actual,
                l.rh_status,
                l.fecha_ingreso_rh as fechaIngresoRH,
                l.motivo_ingreso as motivoIngreso,
                l.observaciones_ingreso as observacionesIngreso,
                l.operador_ingreso as operadorIngreso,
                DATEDIFF(MINUTE, l.fecha_ingreso_rh, GETDATE()) as minutos_espera
            FROM lotes l
            WHERE (l.area_actual = 'RH' OR l.area_actual = 'Recepción')
              AND (l.rh_status = 'en_espera' OR l.rh_status IS NULL)
              AND l.estado != 'completado'
            ORDER BY 
                CASE l.prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                l.fecha_ingreso_rh ASC
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error en /api/rh/lotes-pendientes:', error);
        res.json([]);
    }
});

// Obtener historial RH
app.get('/api/rh/historial', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                id, lote_id as loteId, lote_codigo as codigo,
                ISNULL(producto, 'Pendiente') as producto,
                ISNULL(cliente, 'Pendiente') as cliente,
                ISNULL(cantidad, 100) as cantidad,
                ISNULL(prioridad, 'media') as prioridad,
                operador_ingreso as operadorIngreso,
                operador_salida as operadorSalida,
                fecha_ingreso as fechaIngresoRH,
                fecha_salida as fechaSalidaRH,
                tiempo_espera as tiempoEnRH,
                destino as destinoSalida,
                motivo_ingreso as motivoIngreso,
                motivo_salida as motivoSalida,
                observaciones_ingreso as observacionesIngreso,
                observaciones_salida as observacionesSalida
            FROM rh_historial 
            ORDER BY fecha_salida DESC
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error en /api/rh/historial:', error);
        res.json([]);
    }
});

// Ingresar lote a RH
app.post('/api/rh/ingresar-lote', async (req, res) => {
    try {
        const { loteId, loteCodigo, operadorId, operadorNombre, motivo, observaciones, fechaIngreso } = req.body;
        
        if (!loteId || !loteCodigo) {
            return res.status(400).json({ error: 'Lote requerido' });
        }
        
        await connectDB();
        
        const fechaIngresoRH = fechaIngreso ? new Date(fechaIngreso) : new Date();
        
        await pool.request()
            .input('id', sql.Int, loteId)
            .input('motivo', sql.VarChar, motivo || 'Ingreso a RH')
            .input('observaciones', sql.Text, observaciones || '')
            .input('operadorNombre', sql.VarChar, operadorNombre || 'Sistema')
            .input('fechaIngreso', sql.DateTime, fechaIngresoRH)
            .query(`
                UPDATE lotes 
                SET rh_status = 'en_espera',
                    fecha_ingreso_rh = @fechaIngreso,
                    area_actual = 'RH',
                    motivo_ingreso = @motivo,
                    observaciones_ingreso = @observaciones,
                    operador_ingreso = @operadorNombre,
                    updated_at = GETDATE()
                WHERE id = @id
            `);
        
        res.json({ success: true, message: 'Lote ingresado a RH correctamente' });
        
    } catch (error) {
        console.error('Error en /api/rh/ingresar-lote:', error);
        res.status(500).json({ error: error.message });
    }
});

// Mover lote desde RH (salida)
app.post('/api/rh/mover-lote', async (req, res) => {
    try {
        const { loteId, areaDestino, operadorNombre, motivo, observaciones } = req.body;
        
        if (!loteId || !areaDestino) {
            return res.status(400).json({ error: 'Lote y destino requeridos' });
        }
        
        await connectDB();
        
        const loteInfo = await pool.request()
            .input('id', sql.Int, loteId)
            .query('SELECT codigo, fecha_ingreso_rh FROM lotes WHERE id = @id');
        
        if (loteInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const lote = loteInfo.recordset[0];
        let tiempoEspera = 0;
        
        if (lote.fecha_ingreso_rh) {
            tiempoEspera = Math.floor((new Date() - new Date(lote.fecha_ingreso_rh)) / (1000 * 60));
        }
        
        await pool.request()
            .input('id', sql.Int, loteId)
            .input('destino', sql.VarChar, areaDestino)
            .input('tiempoEspera', sql.Int, tiempoEspera)
            .input('operadorNombre', sql.VarChar, operadorNombre || 'Sistema')
            .input('motivo', sql.VarChar, motivo || 'Movimiento')
            .input('observaciones', sql.Text, observaciones || '')
            .query(`
                UPDATE lotes 
                SET rh_status = 'completado',
                    area_actual = @destino,
                    fecha_salida_rh = GETDATE(),
                    tiempo_en_rh = @tiempoEspera,
                    destino_salida = @destino,
                    motivo_salida = @motivo,
                    observaciones_salida = @observaciones,
                    operador_salida = @operadorNombre,
                    updated_at = GETDATE()
                WHERE id = @id
            `);
        
        // Guardar en historial
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('loteCodigo', sql.VarChar, lote.codigo)
            .input('tiempoEspera', sql.Int, tiempoEspera)
            .input('destino', sql.VarChar, areaDestino)
            .input('operadorNombre', sql.VarChar, operadorNombre || 'Sistema')
            .input('motivo', sql.VarChar, motivo || 'Movimiento')
            .input('observaciones', sql.Text, observaciones || '')
            .query(`
                INSERT INTO rh_historial (lote_id, lote_codigo, operador_salida, fecha_salida, tiempo_espera, destino, motivo_salida, observaciones_salida)
                VALUES (@loteId, @loteCodigo, @operadorNombre, GETDATE(), @tiempoEspera, @destino, @motivo, @observaciones)
            `);
        
        res.json({ success: true, message: 'Lote enviado correctamente', tiempoEspera });
        
    } catch (error) {
        console.error('Error en /api/rh/mover-lote:', error);
        res.status(500).json({ error: error.message });
    }
});

// Obtener estadísticas RH
app.get('/api/rh/estadisticas', async (req, res) => {
    try {
        await connectDB();
        
        const enEspera = await pool.request().query(`
            SELECT COUNT(*) as total FROM lotes 
            WHERE (rh_status = 'en_espera' OR (area_actual = 'RH' AND rh_status IS NULL))
              AND area_actual = 'RH'
        `);
        
        const ingresosHoy = await pool.request().query(`
            SELECT COUNT(*) as total FROM lotes 
            WHERE CAST(fecha_ingreso_rh AS DATE) = CAST(GETDATE() AS DATE)
        `);
        
        const salidasHoy = await pool.request().query(`
            SELECT COUNT(*) as total FROM rh_historial 
            WHERE CAST(fecha_salida AS DATE) = CAST(GETDATE() AS DATE)
        `);
        
        const tiempoPromedio = await pool.request().query(`
            SELECT ISNULL(AVG(tiempo_espera), 0) as promedio FROM rh_historial
        `);
        
        const totalProcesados = await pool.request().query(`
            SELECT COUNT(*) as total FROM rh_historial
        `);
        
        const porDestino = await pool.request().query(`
            SELECT destino, COUNT(*) as cantidad 
            FROM rh_historial 
            WHERE destino IS NOT NULL
            GROUP BY destino 
            ORDER BY cantidad DESC
        `);
        
        const diarias = [];
        for (let i = 6; i >= 0; i--) {
            const fecha = new Date();
            fecha.setDate(fecha.getDate() - i);
            const fechaStr = fecha.toISOString().split('T')[0];
            
            const ingresosDia = await pool.request()
                .input('fecha', sql.Date, fechaStr)
                .query(`SELECT COUNT(*) as total FROM lotes WHERE CAST(fecha_ingreso_rh AS DATE) = @fecha`);
            
            const salidasDia = await pool.request()
                .input('fecha', sql.Date, fechaStr)
                .query(`SELECT COUNT(*) as total FROM rh_historial WHERE CAST(fecha_salida AS DATE) = @fecha`);
            
            diarias.push({
                fecha: fechaStr,
                ingresos: ingresosDia.recordset[0].total || 0,
                salidas: salidasDia.recordset[0].total || 0
            });
        }
        
        res.json({
            enEspera: enEspera.recordset[0].total || 0,
            completadosHoy: salidasHoy.recordset[0].total || 0,
            tiempoPromedio: Math.round(tiempoPromedio.recordset[0].promedio || 0),
            ingresosHoy: ingresosHoy.recordset[0].total || 0,
            salidasHoy: salidasHoy.recordset[0].total || 0,
            totalProcesados: totalProcesados.recordset[0].total || 0,
            porDestino: porDestino.recordset,
            diarias: diarias
        });
        
    } catch (error) {
        console.error('Error en /api/rh/estadisticas:', error);
        res.json({
            enEspera: 0,
            completadosHoy: 0,
            tiempoPromedio: 0,
            ingresosHoy: 0,
            salidasHoy: 0,
            totalProcesados: 0,
            porDestino: [],
            diarias: []
        });
    }
});

// Obtener operadores RH
app.get('/api/rh/operadores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, turno, especialidad, experiencia
            FROM rh_operadores 
            WHERE activo = 1 
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error en /api/rh/operadores:', error);
        res.json([]);
    }
});

// Endpoint para forzar actualización de lotes en RH
app.post('/api/rh/actualizar-estados', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            UPDATE lotes 
            SET rh_status = 'en_espera', 
                fecha_ingreso_rh = ISNULL(fecha_ingreso_rh, GETDATE())
            WHERE area_actual = 'RH' 
              AND (rh_status IS NULL OR rh_status = 'no_ingresado' OR rh_status = '')
            
            SELECT @@ROWCOUNT as actualizados
        `);
        
        console.log(`✅ Actualizados ${result.recordset[0]?.actualizados || 0} lotes a estado 'en_espera' en RH`);
        
        res.json({ 
            success: true, 
            mensaje: `Actualizados ${result.recordset[0]?.actualizados || 0} lotes`,
            actualizados: result.recordset[0]?.actualizados || 0
        });
        
    } catch (error) {
        console.error('Error actualizando estados:', error);
        res.status(500).json({ error: error.message });
    }
});

console.log('✅ Endpoints RH cargados correctamente');

// ============================================
// ===== ENDPOINTS PARA ÁREA DE SUBLIMADO =====
// ============================================

app.post('/api/sublimado/supervisor/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, turno, activo
                FROM supervisores_sublimado 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const supervisor = result.recordset[0];
        
        await pool.request()
            .input('id', sql.Int, supervisor.id)
            .query('UPDATE supervisores_sublimado SET ultimo_acceso = GETDATE() WHERE id = @id');
        
        res.json({
            success: true,
            supervisor
        });
        
    } catch (error) {
        console.error('Error en login supervisor sublimado:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

app.post('/api/sublimado/operador/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
                FROM operadores_sublimado 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const operador = result.recordset[0];
        
        await pool.request()
            .input('id', sql.Int, operador.id)
            .query('UPDATE operadores_sublimado SET ultimo_acceso = GETDATE() WHERE id = @id');
        
        res.json({
            success: true,
            operador
        });
        
    } catch (error) {
        console.error('Error en login operador sublimado:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

app.get('/api/sublimado/maquinas', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                m.id, m.codigo, m.nombre, m.estado, m.temperatura, 
                m.eficiencia, m.velocidad, m.produccion_hoy, 
                m.operador_asignado, m.supervisor_asignado,
                m.lote_actual, m.fecha_asignacion, m.color_hex as color, m.activo
            FROM maquinas_sublimado m
            WHERE m.activo = 1
            ORDER BY m.id
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error obteniendo máquinas:', error);
        res.status(500).json({ error: error.message });
    }
});

// 🔥 ENDPOINT PRINCIPAL CORREGIDO - Incluye lotes con estado 'pendiente' y 'en_proceso'
app.get('/api/sublimado/lotes', async (req, res) => {
    try {
        await connectDB();
        
        // Lotes pendientes - Incluye 'pendiente' Y 'en_proceso' que no están en producción
        const pendientes = await pool.request().query(`
            SELECT 
                l.id, l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.fecha_inicio as fechaInicio,
                l.area_actual as areaActual,
                l.estado,
                'pendiente' as status
            FROM lotes l
            WHERE l.area_actual = 'Sublimado' 
              AND (l.estado = 'pendiente' OR l.estado = 'en_proceso')
              AND l.id NOT IN (SELECT lote_id FROM produccion_sublimado WHERE estado = 'en_proceso')
              AND (l.activo = 1 OR l.activo IS NULL)
            ORDER BY 
                CASE l.prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                l.fecha_inicio ASC
        `);
        
        // Lotes en producción activa
        const enProduccion = await pool.request().query(`
            SELECT 
                p.id, p.lote_id as loteId, p.lote_codigo as loteCodigo,
                p.maquina_id as maquinaId, p.maquina_nombre as maquinaNombre,
                p.cantidad_total as cantidadTotal, p.cantidad_procesada as cantidadProcesada,
                p.fecha_inicio as fechaInicio, p.estado,
                p.supervisor_id as supervisorId, p.supervisor_nombre as supervisorNombre,
                p.operador_id as operadorId, p.operador_nombre as operadorNombre,
                DATEDIFF(SECOND, p.fecha_inicio, GETDATE()) as tiempoTranscurrido,
                CASE 
                    WHEN p.cantidad_total > 0 
                    THEN (ISNULL(p.cantidad_procesada, 0) * 100.0 / p.cantidad_total)
                    ELSE 0 
                END as progreso,
                'produccion' as status
            FROM produccion_sublimado p
            WHERE p.estado = 'en_proceso'
        `);
        
        console.log(`📊 Sublimado - Pendientes: ${pendientes.recordset.length}, En producción: ${enProduccion.recordset.length}`);
        
        res.json({
            success: true,
            pendientes: pendientes.recordset,
            enProduccion: enProduccion.recordset,
            totalPendientes: pendientes.recordset.length,
            totalEnProduccion: enProduccion.recordset.length
        });
        
    } catch (error) {
        console.error('Error obteniendo lotes de Sublimado:', error);
        res.json({ 
            success: false, 
            pendientes: [], 
            enProduccion: [],
            totalPendientes: 0,
            totalEnProduccion: 0
        });
    }
});

app.get('/api/sublimado/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                l.id, l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.fecha_inicio as fechaInicio,
                l.area_actual as areaActual,
                l.estado
            FROM lotes l
            WHERE l.area_actual = 'Sublimado' 
              AND (l.estado = 'pendiente' OR l.estado = 'en_proceso')
              AND l.id NOT IN (SELECT lote_id FROM produccion_sublimado WHERE estado = 'en_proceso')
            ORDER BY 
                CASE l.prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                l.fecha_inicio ASC
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo lotes pendientes:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/sublimado/operadores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
            FROM operadores_sublimado 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo operadores:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/sublimado/estadisticas', async (req, res) => {
    try {
        await connectDB();
        
        const maquinasActivas = await pool.request().query("SELECT COUNT(*) as total FROM maquinas_sublimado WHERE estado = 'ocupada'");
        const maquinasDisponibles = await pool.request().query("SELECT COUNT(*) as total FROM maquinas_sublimado WHERE estado = 'disponible'");
        const produccionHoy = await pool.request().query("SELECT ISNULL(SUM(produccion_hoy), 0) as total FROM maquinas_sublimado");
        const lotesEnProceso = await pool.request().query("SELECT COUNT(*) as total FROM produccion_sublimado WHERE estado = 'en_proceso'");
        const lotesCompletadosHoy = await pool.request().query("SELECT COUNT(*) as total FROM produccion_sublimado WHERE CAST(fecha_fin AS DATE) = CAST(GETDATE() AS DATE)");
        const eficienciaPromedio = await pool.request().query("SELECT ISNULL(AVG(eficiencia), 0) as promedio FROM produccion_sublimado WHERE eficiencia IS NOT NULL");
        
        res.json({
            maquinasActivas: maquinasActivas.recordset[0].total || 0,
            maquinasDisponibles: maquinasDisponibles.recordset[0].total || 0,
            produccionHoy: produccionHoy.recordset[0].total || 0,
            lotesEnProceso: lotesEnProceso.recordset[0].total || 0,
            lotesCompletadosHoy: lotesCompletadosHoy.recordset[0].total || 0,
            eficienciaPromedio: Math.round(eficienciaPromedio.recordset[0].promedio || 0),
            timestamp: new Date()
        });
        
    } catch (error) {
        console.error('Error obteniendo estadísticas:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/sublimado/produccion-activa', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                p.id, p.lote_id as loteId, p.lote_codigo as loteCodigo,
                p.maquina_id as maquinaId, p.maquina_nombre as maquinaNombre,
                p.cantidad_total as cantidadTotal, p.cantidad_procesada as cantidadProcesada,
                p.fecha_inicio as fechaInicio, p.estado,
                p.supervisor_id as supervisorId, p.supervisor_nombre as supervisorNombre,
                p.operador_id as operadorId, p.operador_nombre as operadorNombre,
                DATEDIFF(SECOND, p.fecha_inicio, GETDATE()) as tiempoTranscurrido,
                CASE 
                    WHEN p.cantidad_total > 0 
                    THEN (p.cantidad_procesada * 100.0 / p.cantidad_total)
                    ELSE 0 
                END as progreso
            FROM produccion_sublimado p
            WHERE p.estado = 'en_proceso'
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo producción activa:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/sublimado/produccion-maquina/:maquinaId', async (req, res) => {
    try {
        const { maquinaId } = req.params;
        
        await connectDB();
        
        const result = await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .query(`
                SELECT 
                    p.id, p.lote_codigo as loteCodigo, p.cantidad_total as cantidadTotal,
                    p.cantidad_procesada as cantidadProcesada, p.fecha_inicio as fechaInicio,
                    p.fecha_fin as fechaFin, p.tiempo_total as tiempoTotal, p.eficiencia,
                    p.supervisor_nombre as supervisorNombre, p.operador_nombre as operadorNombre,
                    p.estado, p.destino
                FROM produccion_sublimado p
                WHERE p.maquina_id = @maquinaId
                ORDER BY p.fecha_inicio DESC
            `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo producción:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/sublimado/supervisores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, turno
            FROM supervisores_sublimado 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo supervisores:', error);
        res.status(500).json({ error: error.message });
    }
});
app.post('/api/sublimado/asignar-lote', async (req, res) => {
    try {
        const { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId, supervisorNombre, operadorId } = req.body;
        
        if (!loteId || !maquinaId || !supervisorId) {
            return res.status(400).json({ error: 'Lote, máquina y supervisor son requeridos' });
        }
        
        await connectDB();
        
        const maquinaCheck = await pool.request()
            .input('id', sql.Int, maquinaId)
            .query('SELECT estado FROM maquinas_sublimado WHERE id = @id');
        
        if (maquinaCheck.recordset.length === 0 || maquinaCheck.recordset[0].estado !== 'disponible') {
            return res.status(400).json({ error: 'Máquina no disponible' });
        }
        
        const loteInfo = await pool.request()
            .input('id', sql.Int, loteId)
            .query('SELECT area_actual, cantidad FROM lotes WHERE id = @id');
        
        if (loteInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const cantidadTotal = loteInfo.recordset[0].cantidad || 0;
        const areaAnterior = loteInfo.recordset[0].area_actual;
        
        await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .input('operadorId', sql.Int, operadorId || null)
            .query(`
                UPDATE maquinas_sublimado 
                SET estado = 'ocupada', lote_actual = @loteCodigo, 
                    supervisor_asignado = @supervisorNombre, operador_asignado = @operadorId, 
                    fecha_asignacion = GETDATE() 
                WHERE id = @maquinaId
            `);
        
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .query(`
                UPDATE lotes 
                SET estado = 'en_proceso', area_actual = 'Sublimado', 
                    responsable = @supervisorNombre 
                WHERE id = @loteId
            `);
        
        // 🔥 CORRECCIÓN: Usar GETDATE() de SQL Server (hora local del servidor)
        const result = await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('maquinaId', sql.Int, maquinaId)
            .input('maquinaNombre', sql.VarChar, maquinaNombre)
            .input('supervisorId', sql.Int, supervisorId)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .input('operadorId', sql.Int, operadorId || null)
            .input('cantidadTotal', sql.Int, cantidadTotal)
            .query(`
                INSERT INTO produccion_sublimado 
                    (lote_id, lote_codigo, maquina_id, maquina_nombre, 
                     supervisor_id, supervisor_nombre, operador_id, cantidad_total, 
                     fecha_inicio, estado)
                OUTPUT INSERTED.id, INSERTED.fecha_inicio
                VALUES 
                    (@loteId, @loteCodigo, @maquinaId, @maquinaNombre,
                     @supervisorId, @supervisorNombre, @operadorId, @cantidadTotal,
                     GETDATE(), 'en_proceso')
            `);
        
        console.log('✅ Lote asignado con fecha_inicio (hora local):', new Date());
        
        await registrarMovimiento(loteId, loteCodigo, areaAnterior, 'Sublimado', supervisorNombre);
        
        broadcast('LOTE_ASIGNADO_SUBLIMADO', {
            lote: loteCodigo,
            maquina: maquinaNombre,
            supervisor: supervisorNombre
        });
        
        res.json({ 
            success: true, 
            message: `Lote ${loteCodigo} asignado a ${maquinaNombre}`,
            produccionId: result.recordset[0]?.id
        });
        
    } catch (error) {
        console.error('❌ Error en asignar-lote:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/sublimado/finalizar-produccion/:produccionId', async (req, res) => {
    try {
        const { produccionId } = req.params;
        const { cantidadFinal, eficiencia, areaDestino } = req.body;
        
        await connectDB();
        
        const produccionInfo = await pool.request()
            .input('id', sql.Int, produccionId)
            .query('SELECT lote_id, lote_codigo, maquina_id, maquina_nombre, fecha_inicio, cantidad_total FROM produccion_sublimado WHERE id = @id');
        
        if (produccionInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Producción no encontrada' });
        }
        
        const produccion = produccionInfo.recordset[0];
        const tiempoTotal = Math.floor((new Date() - new Date(produccion.fecha_inicio)) / 1000 / 60);
        
        await pool.request()
            .input('id', sql.Int, produccionId)
            .input('cantidadFinal', sql.Int, cantidadFinal || produccion.cantidad_total)
            .input('eficiencia', sql.Decimal(5,2), eficiencia || 100)
            .input('tiempoTotal', sql.Int, tiempoTotal)
            .input('areaDestino', sql.VarChar, areaDestino || 'Calidad')
            .query(`
                UPDATE produccion_sublimado 
                SET fecha_fin = GETDATE(), 
                    cantidad_procesada = @cantidadFinal, 
                    eficiencia = @eficiencia,
                    tiempo_total = @tiempoTotal, 
                    estado = 'completado', 
                    destino = @areaDestino
                WHERE id = @id
            `);
        
        await pool.request()
            .input('maquinaId', sql.Int, produccion.maquina_id)
            .input('cantidadFinal', sql.Int, cantidadFinal || produccion.cantidad_total)
            .query(`
                UPDATE maquinas_sublimado 
                SET estado = 'disponible', 
                    lote_actual = NULL,
                    supervisor_asignado = NULL,
                    operador_asignado = NULL,
                    produccion_hoy = produccion_hoy + @cantidadFinal, 
                    updated_at = GETDATE() 
                WHERE id = @maquinaId
            `);
        
        await pool.request()
            .input('loteId', sql.Int, produccion.lote_id)
            .input('areaDestino', sql.VarChar, areaDestino || 'Calidad')
            .query(`
                UPDATE lotes 
                SET estado = 'pendiente', 
                    area_actual = @areaDestino, 
                    progreso = 100, 
                    updated_at = GETDATE() 
                WHERE id = @loteId
            `);
        
        await registrarMovimiento(produccion.lote_id, produccion.lote_codigo, 'Sublimado', areaDestino || 'Calidad', 'Sistema', false, `Producción finalizada en máquina ${produccion.maquina_nombre}`);
        
        broadcast('PRODUCCION_FINALIZADA', {
            lote: produccion.lote_codigo,
            maquina: produccion.maquina_nombre,
            destino: areaDestino || 'Calidad',
            timestamp: new Date()
        });
        
        broadcast('NUEVO_LOTE_CALIDAD', {
            lote: produccion.lote_codigo,
            mensaje: `Lote ${produccion.lote_codigo} listo para control de calidad`,
            timestamp: new Date()
        });
        
        res.json({ success: true, message: `Lote ${produccion.lote_codigo} finalizado en sublimado` });
        
    } catch (error) {
        console.error('Error finalizando producción:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== ENDPOINTS PARA ÁREA DE PLOTTER =====
// ============================================

app.post('/api/plotter/supervisor/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, turno, activo
                FROM supervisores_plotter 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const supervisor = result.recordset[0];
        
        await pool.request()
            .input('id', sql.Int, supervisor.id)
            .query('UPDATE supervisores_plotter SET ultimo_acceso = GETDATE() WHERE id = @id');
        
        res.json({
            success: true,
            supervisor
        });
        
    } catch (error) {
        console.error('Error en login supervisor plotter:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

app.post('/api/plotter/operador/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno, maquina_asignada
                FROM operadores_plotter 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const operador = result.recordset[0];
        
        await pool.request()
            .input('id', sql.Int, operador.id)
            .query('UPDATE operadores_plotter SET ultimo_acceso = GETDATE() WHERE id = @id');
        
        res.json({
            success: true,
            operador
        });
        
    } catch (error) {
        console.error('Error en login operador plotter:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

app.get('/api/plotter/maquinas', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                m.id, m.codigo, m.nombre, m.tipo, m.estado, m.temperatura, 
                m.eficiencia, m.velocidad, m.tinta, m.produccion_hoy, 
                m.produccion_semana, m.produccion_mes, m.ultimo_mantenimiento,
                m.proximo_mantenimiento, m.operador_asignado, m.lote_actual, 
                m.color_hex as color, m.activo
            FROM maquinas_plotter m
            WHERE m.activo = 1
            ORDER BY m.id
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error obteniendo máquinas plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/plotter/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                l.id, l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.fecha_inicio as fechaInicio,
                l.area_actual as areaActual,
                l.estado,
                l.notas
            FROM lotes l
            WHERE l.area_actual = 'Plotter' 
              AND (l.estado = 'pendiente' OR l.estado = 'en_proceso')
            ORDER BY 
                CASE l.prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                l.fecha_inicio ASC
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo lotes pendientes plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/plotter/operadores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
            FROM operadores_plotter 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo operadores plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/plotter/supervisores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, turno
            FROM supervisores_plotter 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo supervisores plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/plotter/estadisticas', async (req, res) => {
    try {
        await connectDB();
        
        const maquinasActivas = await pool.request().query("SELECT COUNT(*) as total FROM maquinas_plotter WHERE estado = 'ocupada'");
        const maquinasDisponibles = await pool.request().query("SELECT COUNT(*) as total FROM maquinas_plotter WHERE estado = 'disponible'");
        const produccionHoy = await pool.request().query("SELECT ISNULL(SUM(produccion_hoy), 0) as total FROM maquinas_plotter");
        const lotesEnProceso = await pool.request().query("SELECT COUNT(*) as total FROM produccion_plotter WHERE estado = 'en_proceso'");
        const lotesCompletadosHoy = await pool.request().query("SELECT COUNT(*) as total FROM produccion_plotter WHERE CAST(fecha_fin AS DATE) = CAST(GETDATE() AS DATE)");
        const eficienciaPromedio = await pool.request().query("SELECT ISNULL(AVG(eficiencia), 0) as promedio FROM produccion_plotter WHERE eficiencia IS NOT NULL");
        const tintaPromedio = await pool.request().query("SELECT ISNULL(AVG(tinta), 0) as promedio FROM maquinas_plotter");
        
        res.json({
            maquinasActivas: maquinasActivas.recordset[0].total || 0,
            maquinasDisponibles: maquinasDisponibles.recordset[0].total || 0,
            produccionHoy: produccionHoy.recordset[0].total || 0,
            lotesEnProceso: lotesEnProceso.recordset[0].total || 0,
            lotesCompletadosHoy: lotesCompletadosHoy.recordset[0].total || 0,
            eficienciaPromedio: Math.round(eficienciaPromedio.recordset[0].promedio || 0),
            tintaPromedio: Math.round(tintaPromedio.recordset[0].promedio || 0),
            timestamp: new Date()
        });
        
    } catch (error) {
        console.error('Error obteniendo estadísticas plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/plotter/produccion-activa', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                p.id, p.lote_id as loteId, p.lote_codigo as loteCodigo,
                p.maquina_id as maquinaId, p.maquina_nombre as maquinaNombre,
                p.cantidad_total as cantidadTotal, p.cantidad_procesada as cantidadProcesada,
                p.fecha_inicio as fechaInicio, p.estado,
                DATEDIFF(SECOND, p.fecha_inicio, GETDATE()) as tiempoTranscurrido,
                CASE WHEN p.cantidad_total > 0 THEN (p.cantidad_procesada * 100.0 / p.cantidad_total) ELSE 0 END as progreso
            FROM produccion_plotter p
            WHERE p.estado = 'en_proceso'
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo producción activa plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/plotter/produccion-maquina/:maquinaId', async (req, res) => {
    try {
        const { maquinaId } = req.params;
        
        await connectDB();
        
        const result = await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .query(`
                SELECT 
                    p.id, p.lote_codigo as loteCodigo, p.cantidad_total as cantidadTotal,
                    p.cantidad_procesada as cantidadProcesada, p.fecha_inicio as fechaInicio,
                    p.fecha_fin as fechaFin, p.tiempo_total as tiempoTotal, p.eficiencia,
                    p.operador_nombre as operadorNombre, p.estado, p.destino
                FROM produccion_plotter p
                WHERE p.maquina_id = @maquinaId
                ORDER BY p.fecha_inicio DESC
            `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo producción plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/plotter/asignar-lote', async (req, res) => {
    try {
        const { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId, supervisorNombre, operadorId, tiempoEstimado, observaciones } = req.body;
        
        console.log('📦 Asignando lote a Plotter:', { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId });
        
        if (!loteId || !maquinaId || !supervisorId) {
            return res.status(400).json({ error: 'Lote, máquina y supervisor son requeridos' });
        }
        
        await connectDB();
        
        const maquinaCheck = await pool.request()
            .input('id', sql.Int, maquinaId)
            .query('SELECT id, estado FROM maquinas_plotter WHERE id = @id');
        
        if (maquinaCheck.recordset.length === 0) {
            return res.status(404).json({ error: 'Máquina no encontrada' });
        }
        
        if (maquinaCheck.recordset[0].estado !== 'disponible') {
            return res.status(400).json({ error: 'La máquina no está disponible' });
        }
        
        const loteInfo = await pool.request()
            .input('id', sql.Int, loteId)
            .query('SELECT cantidad, area_actual FROM lotes WHERE id = @id');
        
        const cantidadTotal = loteInfo.recordset[0]?.cantidad || 0;
        const areaAnterior = loteInfo.recordset[0]?.area_actual || 'Desconocido';
        
        await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('operadorId', sql.Int, operadorId || null)
            .query(`UPDATE maquinas_plotter SET estado = 'ocupada', lote_actual = @loteCodigo, operador_asignado = @operadorId, updated_at = GETDATE() WHERE id = @maquinaId`);
        
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .query(`UPDATE lotes SET estado = 'en_proceso', responsable = @supervisorNombre, area_actual = 'Plotter', updated_at = GETDATE() WHERE id = @loteId`);
        
        await registrarMovimiento(loteId, loteCodigo, areaAnterior, 'Plotter', supervisorNombre, false, `Asignado a máquina ${maquinaNombre}`);
        
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('maquinaId', sql.Int, maquinaId)
            .input('maquinaNombre', sql.VarChar, maquinaNombre)
            .input('supervisorId', sql.Int, supervisorId)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .input('operadorId', sql.Int, operadorId || null)
            .input('cantidadTotal', sql.Int, cantidadTotal)
            .query(`INSERT INTO produccion_plotter (lote_id, lote_codigo, maquina_id, maquina_nombre, supervisor_id, supervisor_nombre, operador_id, cantidad_total, fecha_inicio, estado)
                    VALUES (@loteId, @loteCodigo, @maquinaId, @maquinaNombre, @supervisorId, @supervisorNombre, @operadorId, @cantidadTotal, GETDATE(), 'en_proceso')`);
        
        broadcast('LOTE_ASIGNADO_PLOTTER', {
            lote: loteCodigo,
            maquina: maquinaNombre,
            supervisor: supervisorNombre,
            timestamp: new Date()
        });
        
        res.json({ success: true, message: `Lote ${loteCodigo} asignado a ${maquinaNombre}` });
        
    } catch (error) {
        console.error('Error asignando lote a plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/plotter/finalizar-produccion/:produccionId', async (req, res) => {
    try {
        const { produccionId } = req.params;
        const { cantidadFinal, eficiencia, areaDestino } = req.body;
        
        await connectDB();
        
        const produccionInfo = await pool.request()
            .input('id', sql.Int, produccionId)
            .query('SELECT lote_id, lote_codigo, maquina_id, maquina_nombre, fecha_inicio, cantidad_total FROM produccion_plotter WHERE id = @id');
        
        if (produccionInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Producción no encontrada' });
        }
        
        const produccion = produccionInfo.recordset[0];
        const tiempoTotal = Math.floor((new Date() - new Date(produccion.fecha_inicio)) / 1000 / 60);
        
        await pool.request()
            .input('id', sql.Int, produccionId)
            .input('cantidadFinal', sql.Int, cantidadFinal || produccion.cantidad_total)
            .input('eficiencia', sql.Decimal(5,2), eficiencia || 100)
            .input('tiempoTotal', sql.Int, tiempoTotal)
            .input('areaDestino', sql.VarChar, areaDestino || 'Calidad')
            .query(`UPDATE produccion_plotter 
                    SET fecha_fin = GETDATE(), cantidad_procesada = @cantidadFinal, eficiencia = @eficiencia,
                        tiempo_total = @tiempoTotal, estado = 'completado', destino = @areaDestino
                    WHERE id = @id`);
        
        await pool.request()
            .input('maquinaId', sql.Int, produccion.maquina_id)
            .input('cantidadFinal', sql.Int, cantidadFinal || produccion.cantidad_total)
            .query(`UPDATE maquinas_plotter SET estado = 'disponible', lote_actual = NULL,
                    produccion_hoy = produccion_hoy + @cantidadFinal, updated_at = GETDATE() WHERE id = @maquinaId`);
        
        await pool.request()
            .input('loteId', sql.Int, produccion.lote_id)
            .input('areaDestino', sql.VarChar, areaDestino || 'Calidad')
            .query(`UPDATE lotes SET estado = 'pendiente', area_actual = @areaDestino, progreso = 100, updated_at = GETDATE() WHERE id = @loteId`);
        
        await registrarMovimiento(produccion.lote_id, produccion.lote_codigo, 'Plotter', areaDestino || 'Calidad', 'Sistema', false, `Producción finalizada en máquina ${produccion.maquina_nombre}`);
        
        broadcast('PRODUCCION_FINALIZADA_PLOTTER', {
            lote: produccion.lote_codigo,
            maquina: produccion.maquina_nombre,
            destino: areaDestino || 'Calidad',
            timestamp: new Date()
        });
        
        broadcast('NUEVO_LOTE_CALIDAD', {
            lote: produccion.lote_codigo,
            mensaje: `Lote ${produccion.lote_codigo} listo para control de calidad`,
            timestamp: new Date()
        });
        
        res.json({ success: true, message: `Lote ${produccion.lote_codigo} finalizado en plotter` });
        
    } catch (error) {
        console.error('Error finalizando producción en plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/plotter/actualizar-tinta/:maquinaId', async (req, res) => {
    try {
        const { maquinaId } = req.params;
        const { tinta } = req.body;
        
        await connectDB();
        
        await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .input('tinta', sql.Int, tinta)
            .query(`UPDATE maquinas_plotter SET tinta = @tinta, updated_at = GETDATE() WHERE id = @maquinaId`);
        
        broadcast('TINTA_ACTUALIZADA', {
            maquinaId,
            tinta,
            timestamp: new Date()
        });
        
        res.json({ success: true, message: 'Nivel de tinta actualizado' });
        
    } catch (error) {
        console.error('Error actualizando tinta:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== CONFIGURACIÓN DE EMPRESA =====
// ============================================

app.get('/api/config/empresa', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, nombre, direccion, telefono, email, sitioWeb, rtn, 
                   logo, fecha_registro as fechaRegistro
            FROM config_empresa 
            WHERE id = 1
        `);
        
        if (result.recordset.length === 0) {
            return res.json({ id: null, nombre: '', direccion: '', telefono: '', email: '', sitioWeb: '', rtn: '', fechaRegistro: '' });
        }
        
        res.json(result.recordset[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/config/empresa', async (req, res) => {
    try {
        const { nombre, direccion, telefono, email, sitioWeb, rtn } = req.body;
        
        await connectDB();
        
        const exists = await pool.request().query("SELECT id FROM config_empresa WHERE id = 1");
        
        if (exists.recordset.length === 0) {
            await pool.request()
                .input('nombre', sql.VarChar, nombre)
                .input('direccion', sql.VarChar, direccion)
                .input('telefono', sql.VarChar, telefono)
                .input('email', sql.VarChar, email)
                .input('sitioWeb', sql.VarChar, sitioWeb)
                .input('rtn', sql.VarChar, rtn)
                .query(`
                    INSERT INTO config_empresa (id, nombre, direccion, telefono, email, sitioWeb, rtn)
                    VALUES (1, @nombre, @direccion, @telefono, @email, @sitioWeb, @rtn)
                `);
        } else {
            await pool.request()
                .input('nombre', sql.VarChar, nombre)
                .input('direccion', sql.VarChar, direccion)
                .input('telefono', sql.VarChar, telefono)
                .input('email', sql.VarChar, email)
                .input('sitioWeb', sql.VarChar, sitioWeb)
                .input('rtn', sql.VarChar, rtn)
                .query(`
                    UPDATE config_empresa 
                    SET nombre = @nombre, direccion = @direccion, telefono = @telefono,
                        email = @email, sitioWeb = @sitioWeb, rtn = @rtn,
                        updated_at = GETDATE()
                    WHERE id = 1
                `);
        }
        
        res.json({ success: true, message: 'Configuración actualizada' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/config/sistema', async (req, res) => {
    try {
        res.json({
            version: '4.0.0',
            ultimaActualizacion: new Date().toLocaleDateString(),
            baseDatos: 'SQL Server',
            entorno: process.env.NODE_ENV || 'production',
            apiVersion: 'v1',
            conexionesActivas: clients.size,
            cacheSize: cache.size
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/config/limpiar-cache', async (req, res) => {
    try {
        cache.clear();
        res.json({ success: true, message: 'Caché limpiada' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/estadisticas/completas', async (req, res) => {
    try {
        await connectDB();
        
        const totalLotes = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE activo = 1");
        const lotesActivos = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado != 'completado' AND activo = 1");
        const lotesCompletados = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado = 'completado' AND activo = 1");
        const lotesEnProceso = await pool.request().query("SELECT COUNT(*) as total FROM lotes WHERE estado = 'en_proceso' AND activo = 1");
        const totalAreas = await pool.request().query("SELECT COUNT(*) as total FROM areas WHERE activo = 1");
        
        const eficienciaGlobal = lotesCompletados.recordset[0].total > 0 
            ? Math.round((lotesCompletados.recordset[0].total / totalLotes.recordset[0].total) * 100)
            : 0;
        
        const tiempoPromedio = await pool.request().query("SELECT AVG(tiempo_real) as promedio FROM lotes WHERE tiempo_real IS NOT NULL");
        
        res.json({
            totalLotes: totalLotes.recordset[0].total,
            lotesActivos: lotesActivos.recordset[0].total,
            lotesCompletados: lotesCompletados.recordset[0].total,
            lotesEnProceso: lotesEnProceso.recordset[0].total,
            totalAreas: totalAreas.recordset[0].total,
            eficienciaGlobal,
            promedioTiempo: Math.round(tiempoPromedio.recordset[0].promedio || 0)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== ENDPOINTS PARA REPORTES =====
// ============================================

app.get('/api/reportes/metricas-tiempo-real', async (req, res) => {
    try {
        await connectDB();
        const hoy = new Date().toISOString().split('T')[0];
        
        const result = await pool.request()
            .input('hoy', sql.Date, hoy)
            .query(`
                SELECT 
                    (SELECT COUNT(*) FROM lotes WHERE CAST(fecha_inicio AS DATE) = @hoy AND activo = 1) as produccion_hoy,
                    (SELECT AVG(CAST(progreso AS FLOAT)) FROM lotes WHERE activo = 1) as eficiencia,
                    (SELECT COUNT(*) FROM lotes WHERE prioridad = 'alta' AND estado != 'completado' AND activo = 1) as alertas_activas,
                    (SELECT COUNT(*) FROM lotes WHERE estado = 'en_proceso' AND activo = 1) as lotes_en_proceso,
                    (SELECT AVG(tiempo_real) FROM lotes WHERE tiempo_real IS NOT NULL) as tiempo_promedio,
                    (SELECT COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM lotes WHERE activo = 1), 0) FROM lotes WHERE estado = 'completado') as cumplimiento
            `);
        
        res.json({
            success: true,
            payload: {
                produccionHoy: result.recordset[0]?.produccion_hoy || 0,
                eficiencia: Math.round(result.recordset[0]?.eficiencia || 0),
                alertasActivas: result.recordset[0]?.alertas_activas || 0,
                lotesEnProceso: result.recordset[0]?.lotes_en_proceso || 0,
                tiempoPromedio: Math.round(result.recordset[0]?.tiempo_promedio || 0),
                cumplimiento: Math.round(result.recordset[0]?.cumplimiento || 0)
            }
        });
    } catch (error) {
        res.json({ success: true, payload: { produccionHoy: 0, eficiencia: 0, alertasActivas: 0, lotesEnProceso: 0, tiempoPromedio: 0, cumplimiento: 0 } });
    }
});

app.get('/api/reportes/json', async (req, res) => {
    try {
        const { area_id, fecha_inicio, fecha_fin, criticos, prioridad, estado, responsable, cliente, producto, lote } = req.query;
        
        await connectDB();
        
        let query = `
            SELECT 
                l.id,
                l.codigo as lote,
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                l.cantidad,
                l.estado,
                l.prioridad,
                l.area_actual as area,
                l.responsable,
                l.fecha_inicio as fecha,
                l.fecha_fin as fecha_fin,
                l.progreso,
                l.tiempo_real as tempo_minutos,
                CASE 
                    WHEN l.progreso >= 100 THEN 'Completado'
                    WHEN l.progreso >= 75 THEN 'Avanzado'
                    WHEN l.progreso >= 50 THEN 'Medio'
                    WHEN l.progreso >= 25 THEN 'Inicio'
                    ELSE 'Recién Iniciado'
                END as etapa,
                DATEDIFF(day, l.fecha_inicio, GETDATE()) as dias_transcurridos,
                l.turno,
                l.disenador_nombre as disenador,
                l.operador_nombre as operador
            FROM lotes l
            WHERE 1=1
        `;
        
        const request = pool.request();
        
        if (area_id) { 
            query += ` AND l.area_actual = (SELECT nombre FROM areas WHERE id = @area_id)`; 
            request.input('area_id', sql.Int, area_id); 
        }
        if (fecha_inicio && fecha_fin) { 
            query += ` AND l.fecha_inicio BETWEEN @fecha_inicio AND @fecha_fin`; 
            request.input('fecha_inicio', sql.Date, fecha_inicio); 
            request.input('fecha_fin', sql.Date, fecha_fin); 
        }
        if (criticos === 'true') { 
            query += ` AND l.prioridad = 'alta' AND l.estado != 'completado'`; 
        }
        if (prioridad && prioridad !== 'todas') { 
            query += ` AND l.prioridad = @prioridad`; 
            request.input('prioridad', sql.VarChar, prioridad); 
        }
        if (estado && estado !== 'todos') { 
            query += ` AND l.estado = @estado`; 
            request.input('estado', sql.VarChar, estado); 
        }
        if (responsable) { 
            query += ` AND l.responsable LIKE @responsable`; 
            request.input('responsable', sql.VarChar, `%${responsable}%`); 
        }
        if (cliente) { 
            query += ` AND l.cliente LIKE @cliente`; 
            request.input('cliente', sql.VarChar, `%${cliente}%`); 
        }
        if (producto) { 
            query += ` AND l.producto LIKE @producto`; 
            request.input('producto', sql.VarChar, `%${producto}%`); 
        }
        if (lote) { 
            query += ` AND l.codigo LIKE @lote`; 
            request.input('lote', sql.VarChar, `%${lote}%`); 
        }
        
        query += ` ORDER BY l.fecha_inicio DESC`;
        
        const result = await request.query(query);
        
        res.json({ 
            success: true, 
            data: result.recordset, 
            total: result.recordset.length,
            filtros: { area_id, fecha_inicio, fecha_fin, prioridad, estado },
            fecha_generacion: new Date()
        });
        
    } catch (error) {
        console.error('Error generando reporte JSON:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/reportes/excel', async (req, res) => {
    try {
        const { area_id, fecha_inicio, fecha_fin, criticos, prioridad, estado, responsable, cliente, producto, lote } = req.query;
        
        await connectDB();
        
        let query = `
            SELECT 
                l.codigo as LOTE,
                ISNULL(l.producto, 'Pendiente') as PRODUCTO,
                ISNULL(l.cliente, 'Pendiente') as CLIENTE,
                l.cantidad as CANTIDAD,
                l.estado as ESTADO,
                l.prioridad as PRIORIDAD,
                l.area_actual as AREA,
                l.responsable as RESPONSABLE,
                FORMAT(l.fecha_inicio, 'dd/MM/yyyy HH:mm') as FECHA_INICIO,
                FORMAT(l.fecha_fin, 'dd/MM/yyyy HH:mm') as FECHA_FIN,
                l.progreso as PROGRESO,
                l.tiempo_real as TIEMPO_MINUTOS,
                l.turno as TURNO
            FROM lotes l
            WHERE 1=1
        `;
        
        const request = pool.request();
        
        if (area_id) { 
            query += ` AND l.area_actual = (SELECT nombre FROM areas WHERE id = @area_id)`; 
            request.input('area_id', sql.Int, area_id); 
        }
        if (fecha_inicio && fecha_fin) { 
            query += ` AND l.fecha_inicio BETWEEN @fecha_inicio AND @fecha_fin`; 
            request.input('fecha_inicio', sql.Date, fecha_inicio); 
            request.input('fecha_fin', sql.Date, fecha_fin); 
        }
        if (criticos === 'true') { 
            query += ` AND l.prioridad = 'alta' AND l.estado != 'completado'`; 
        }
        if (prioridad && prioridad !== 'todas') { 
            query += ` AND l.prioridad = @prioridad`; 
            request.input('prioridad', sql.VarChar, prioridad); 
        }
        if (estado && estado !== 'todos') { 
            query += ` AND l.estado = @estado`; 
            request.input('estado', sql.VarChar, estado); 
        }
        
        query += ` ORDER BY l.fecha_inicio DESC`;
        
        const result = await request.query(query);
        
        res.json({ 
            success: true, 
            data: result.recordset, 
            total: result.recordset.length
        });
        
    } catch (error) {
        console.error('Error generando reporte Excel:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/reportes/graficos/:tipo', async (req, res) => {
    try {
        const { tipo } = req.params;
        const { area, periodo } = req.query;
        await connectDB();
        
        let data = [];
        
        if (tipo === 'produccion') {
            const result = await pool.request().query(`
                SELECT 
                    FORMAT(fecha_inicio, 'yyyy-MM') as periodo,
                    COUNT(*) as cantidad,
                    AVG(progreso) as progreso_promedio
                FROM lotes 
                WHERE activo = 1
                GROUP BY FORMAT(fecha_inicio, 'yyyy-MM')
                ORDER BY periodo
            `);
            data = result.recordset;
        } else if (tipo === 'distribucion') {
            const result = await pool.request().query(`
                SELECT 
                    ISNULL(area_actual, 'Sin asignar') as area,
                    COUNT(*) as cantidad
                FROM lotes 
                WHERE activo = 1
                GROUP BY area_actual
                ORDER BY cantidad DESC
            `);
            data = result.recordset;
        } else if (tipo === 'prioridades') {
            const result = await pool.request().query(`
                SELECT 
                    prioridad,
                    COUNT(*) as cantidad
                FROM lotes 
                WHERE activo = 1 AND prioridad IS NOT NULL
                GROUP BY prioridad
            `);
            data = result.recordset;
        }
        
        res.json({ success: true, data, tipo, periodo });
    } catch (error) {
        console.error('Error en gráficos:', error);
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ===== NUEVOS ENDPOINTS PARA CORREGIR LOTES =====
// ============================================

/**
 * POST /api/sublimado/corregir-estados
 * Corrige todos los lotes en Sublimado a estado 'pendiente'
 */
app.post('/api/sublimado/corregir-estados', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            UPDATE lotes 
            SET estado = 'pendiente', updated_at = GETDATE()
            WHERE area_actual = 'Sublimado' AND estado = 'en_proceso'
            
            SELECT @@ROWCOUNT as actualizados
        `);
        
        const actualizados = result.recordset[0]?.actualizados || 0;
        
        console.log(`✅ Corregidos ${actualizados} lotes en Sublimado a estado 'pendiente'`);
        
        broadcast('ESTADOS_CORREGIDOS', {
            mensaje: `Se corrigieron ${actualizados} lotes en Sublimado`,
            timestamp: new Date()
        });
        
        res.json({
            success: true,
            mensaje: `Se corrigieron ${actualizados} lotes a estado 'pendiente'`,
            actualizados
        });
        
    } catch (error) {
        console.error('Error corrigiendo estados:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/sublimado/todos-lotes
 * Obtiene TODOS los lotes en Sublimado (para debugging)
 */
app.get('/api/sublimado/todos-lotes', async (req, res) => {
    try {
        await connectDB();
        
        const todos = await pool.request().query(`
            SELECT 
                l.id, l.codigo, l.producto, l.cliente, l.cantidad, l.estado, l.area_actual,
                l.fecha_inicio as fechaInicio, l.progreso, l.prioridad
            FROM lotes l
            WHERE l.area_actual = 'Sublimado'
            ORDER BY l.fecha_inicio DESC
        `);
        
        res.json({
            success: true,
            total: todos.recordset.length,
            lotes: todos.recordset
        });
        
    } catch (error) {
        console.error('Error obteniendo todos los lotes:', error);
        res.status(500).json({ error: error.message });
    }
});// ============================================
// ===== ENDPOINTS PARA ÁREA DE PLOTTER =====
// ============================================

/**
 * POST /api/plotter/supervisor/login
 * Login de supervisor de plotter
 */
app.post('/api/plotter/supervisor/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, turno, activo
                FROM supervisores_plotter 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const supervisor = result.recordset[0];
        
        res.json({ success: true, supervisor });
        
    } catch (error) {
        console.error('Error en login supervisor plotter:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

/**
 * POST /api/plotter/operador/login
 * Login de operador de plotter
 */
app.post('/api/plotter/operador/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
                FROM operadores_plotter 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const operador = result.recordset[0];
        
        res.json({ success: true, operador });
        
    } catch (error) {
        console.error('Error en login operador plotter:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});

/**
 * GET /api/plotter/maquinas
 * Obtiene todas las máquinas de plotter
 */
app.get('/api/plotter/maquinas', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                m.id, m.codigo, m.nombre, m.tipo, m.estado, m.temperatura, 
                m.eficiencia, m.velocidad, m.tinta, m.produccion_hoy, 
                m.produccion_semana, m.produccion_mes, m.ultimo_mantenimiento,
                m.proximo_mantenimiento, m.operador_asignado, m.supervisor_asignado,
                m.lote_actual, m.fecha_asignacion, m.color_hex, m.activo
            FROM maquinas_plotter m
            WHERE m.activo = 1
            ORDER BY m.id
        `);
        
        res.json(result.recordset);
        
    } catch (error) {
        console.error('Error obteniendo máquinas plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/plotter/lotes
 * Obtiene TODOS los lotes en Plotter (pendientes + en producción)
 * 🔥 CORREGIDO: Eliminada referencia a columna 'activo'
 */
app.get('/api/plotter/lotes', async (req, res) => {
    try {
        await connectDB();
        
        // Lotes pendientes (en Plotter pero no asignados a máquina)
        const pendientes = await pool.request().query(`
            SELECT 
                l.id, l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.fecha_inicio as fechaInicio,
                l.area_actual as areaActual,
                l.estado,
                'pendiente' as status
            FROM lotes l
            WHERE l.area_actual = 'Plotter' 
              AND (l.estado = 'pendiente' OR l.estado = 'en_proceso')
              AND l.id NOT IN (SELECT lote_id FROM produccion_plotter WHERE estado = 'en_proceso')
            ORDER BY 
                CASE l.prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                l.fecha_inicio ASC
        `);
        
        // Lotes en producción (ya asignados a máquinas)
        const enProduccion = await pool.request().query(`
            SELECT 
                p.id, p.lote_id as loteId, p.lote_codigo as loteCodigo,
                p.maquina_id as maquinaId, p.maquina_nombre as maquinaNombre,
                p.cantidad_total as cantidadTotal, p.cantidad_procesada as cantidadProcesada,
                p.fecha_inicio as fechaInicio, p.estado,
                p.supervisor_id as supervisorId, p.supervisor_nombre as supervisorNombre,
                p.operador_id as operadorId, p.operador_nombre as operadorNombre,
                DATEDIFF(SECOND, p.fecha_inicio, GETDATE()) as tiempoTranscurrido,
                CASE 
                    WHEN p.cantidad_total > 0 
                    THEN (ISNULL(p.cantidad_procesada, 0) * 100.0 / p.cantidad_total)
                    ELSE 0 
                END as progreso,
                'produccion' as status
            FROM produccion_plotter p
            WHERE p.estado = 'en_proceso'
        `);
        
        console.log(`📊 Plotter - Pendientes: ${pendientes.recordset.length}, En producción: ${enProduccion.recordset.length}`);
        
        res.json({
            success: true,
            pendientes: pendientes.recordset,
            enProduccion: enProduccion.recordset,
            totalPendientes: pendientes.recordset.length,
            totalEnProduccion: enProduccion.recordset.length
        });
        
    } catch (error) {
        console.error('Error obteniendo lotes de Plotter:', error);
        res.json({ 
            success: false, 
            error: error.message,
            pendientes: [], 
            enProduccion: [],
            totalPendientes: 0,
            totalEnProduccion: 0
        });
    }
});

/**
 * GET /api/plotter/lotes-pendientes
 * Endpoint legacy - obtiene lotes pendientes
 */
app.get('/api/plotter/lotes-pendientes', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                l.id, l.codigo, 
                ISNULL(l.producto, 'Pendiente') as producto,
                ISNULL(l.cliente, 'Pendiente') as cliente,
                ISNULL(l.cantidad, 100) as cantidad,
                ISNULL(l.prioridad, 'media') as prioridad,
                l.fecha_inicio as fechaInicio,
                l.area_actual as areaActual,
                l.estado
            FROM lotes l
            WHERE l.area_actual = 'Plotter' 
              AND (l.estado = 'pendiente' OR l.estado = 'en_proceso')
              AND l.id NOT IN (SELECT lote_id FROM produccion_plotter WHERE estado = 'en_proceso')
            ORDER BY 
                CASE l.prioridad WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
                l.fecha_inicio ASC
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo lotes pendientes:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/plotter/produccion-activa
 * Obtiene producción activa
 */
app.get('/api/plotter/produccion-activa', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                p.id, p.lote_id as loteId, p.lote_codigo as loteCodigo,
                p.maquina_id as maquinaId, p.maquina_nombre as maquinaNombre,
                p.cantidad_total as cantidadTotal, p.cantidad_procesada as cantidadProcesada,
                p.fecha_inicio as fechaInicio, p.estado,
                p.supervisor_id as supervisorId, p.supervisor_nombre as supervisorNombre,
                p.operador_id as operadorId, p.operador_nombre as operadorNombre,
                DATEDIFF(SECOND, p.fecha_inicio, GETDATE()) as tiempoTranscurrido,
                CASE 
                    WHEN p.cantidad_total > 0 
                    THEN (ISNULL(p.cantidad_procesada, 0) * 100.0 / p.cantidad_total)
                    ELSE 0 
                END as progreso
            FROM produccion_plotter p
            WHERE p.estado = 'en_proceso'
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo producción activa:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/plotter/operadores
 * Obtiene lista de operadores
 */
app.get('/api/plotter/operadores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
            FROM operadores_plotter 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo operadores:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/plotter/supervisores
 * Obtiene lista de supervisores
 */
app.get('/api/plotter/supervisores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, turno
            FROM supervisores_plotter 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo supervisores:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/plotter/estadisticas
 * Obtiene estadísticas del área
 */
app.get('/api/plotter/estadisticas', async (req, res) => {
    try {
        await connectDB();
        
        const maquinasActivas = await pool.request().query("SELECT COUNT(*) as total FROM maquinas_plotter WHERE estado = 'ocupada'");
        const maquinasDisponibles = await pool.request().query("SELECT COUNT(*) as total FROM maquinas_plotter WHERE estado = 'disponible'");
        const produccionHoy = await pool.request().query("SELECT ISNULL(SUM(produccion_hoy), 0) as total FROM maquinas_plotter");
        const lotesEnProceso = await pool.request().query("SELECT COUNT(*) as total FROM produccion_plotter WHERE estado = 'en_proceso'");
        const lotesCompletadosHoy = await pool.request().query("SELECT COUNT(*) as total FROM produccion_plotter WHERE CAST(fecha_fin AS DATE) = CAST(GETDATE() AS DATE)");
        const eficienciaPromedio = await pool.request().query("SELECT ISNULL(AVG(eficiencia), 0) as promedio FROM produccion_plotter WHERE eficiencia IS NOT NULL");
        const tintaPromedio = await pool.request().query("SELECT ISNULL(AVG(tinta), 0) as promedio FROM maquinas_plotter");
        
        res.json({
            maquinasActivas: maquinasActivas.recordset[0]?.total || 0,
            maquinasDisponibles: maquinasDisponibles.recordset[0]?.total || 0,
            produccionHoy: produccionHoy.recordset[0]?.total || 0,
            lotesEnProceso: lotesEnProceso.recordset[0]?.total || 0,
            lotesCompletadosHoy: lotesCompletadosHoy.recordset[0]?.total || 0,
            eficienciaPromedio: Math.round(eficienciaPromedio.recordset[0]?.promedio || 0),
            tintaPromedio: Math.round(tintaPromedio.recordset[0]?.promedio || 0),
            timestamp: new Date()
        });
        
    } catch (error) {
        console.error('Error obteniendo estadísticas:', error);
        res.json({
            maquinasActivas: 0,
            maquinasDisponibles: 12,
            produccionHoy: 0,
            lotesEnProceso: 0,
            lotesCompletadosHoy: 0,
            eficienciaPromedio: 85,
            tintaPromedio: 85,
            timestamp: new Date()
        });
    }
});

/**
 * GET /api/plotter/produccion-maquina/:maquinaId
 * Obtiene historial de producción de una máquina
 */
app.get('/api/plotter/produccion-maquina/:maquinaId', async (req, res) => {
    try {
        const { maquinaId } = req.params;
        
        await connectDB();
        
        const result = await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .query(`
                SELECT 
                    p.id, p.lote_codigo as loteCodigo, p.cantidad_total as cantidadTotal,
                    p.cantidad_procesada as cantidadProcesada, p.fecha_inicio as fechaInicio,
                    p.fecha_fin as fechaFin, p.tiempo_total as tiempoTotal, p.eficiencia,
                    p.supervisor_nombre as supervisorNombre, p.operador_nombre as operadorNombre,
                    p.estado, p.destino
                FROM produccion_plotter p
                WHERE p.maquina_id = @maquinaId
                ORDER BY p.fecha_inicio DESC
            `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo producción:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/plotter/asignar-lote
 * Asigna un lote a una máquina de plotter
 */
app.post('/api/plotter/asignar-lote', async (req, res) => {
    try {
        console.log('🔴 ===== ASIGNACIÓN DE LOTE A PLOTTER =====');
        const { loteId, loteCodigo, maquinaId, maquinaNombre, supervisorId, supervisorNombre, operadorId, observaciones } = req.body;
        
        console.log(`📊 Datos: loteId=${loteId}, loteCodigo=${loteCodigo}, maquinaId=${maquinaId}, supervisorId=${supervisorId}`);
        
        if (!loteId || !maquinaId || !supervisorId) {
            return res.status(400).json({ error: 'Lote, máquina y supervisor son requeridos' });
        }
        
        await connectDB();
        
        // Verificar máquina disponible
        const maquinaCheck = await pool.request()
            .input('id', sql.Int, maquinaId)
            .query('SELECT id, estado, nombre FROM maquinas_plotter WHERE id = @id');
        
        if (maquinaCheck.recordset.length === 0) {
            return res.status(404).json({ error: 'Máquina no encontrada' });
        }
        
        const maquina = maquinaCheck.recordset[0];
        
        if (maquina.estado !== 'disponible') {
            return res.status(400).json({ error: 'La máquina no está disponible' });
        }
        
        // Obtener información del lote
        const loteInfo = await pool.request()
            .input('id', sql.Int, loteId)
            .query('SELECT id, codigo, area_actual, cantidad, cliente, producto FROM lotes WHERE id = @id');
        
        if (loteInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const lote = loteInfo.recordset[0];
        const cantidadTotal = lote.cantidad || 0;
        
        // Actualizar máquina a OCUPADA
        await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .input('operadorId', sql.Int, operadorId || null)
            .query(`
                UPDATE maquinas_plotter 
                SET estado = 'ocupada', 
                    lote_actual = @loteCodigo,
                    supervisor_asignado = @supervisorNombre,
                    operador_asignado = @operadorId,
                    fecha_asignacion = GETDATE(),
                    updated_at = GETDATE() 
                WHERE id = @maquinaId
            `);
        
        // Actualizar lote
        await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .query(`
                UPDATE lotes 
                SET estado = 'en_proceso', 
                    responsable = @supervisorNombre, 
                    area_actual = 'Plotter', 
                    updated_at = GETDATE() 
                WHERE id = @loteId
            `);
        
        // Crear registro de producción
        const prodResult = await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('loteCodigo', sql.VarChar, loteCodigo)
            .input('cliente', sql.VarChar, lote.cliente || '')
            .input('producto', sql.VarChar, lote.producto || '')
            .input('maquinaId', sql.Int, maquinaId)
            .input('maquinaNombre', sql.VarChar, maquinaNombre)
            .input('supervisorId', sql.Int, supervisorId)
            .input('supervisorNombre', sql.VarChar, supervisorNombre)
            .input('operadorId', sql.Int, operadorId || null)
            .input('cantidadTotal', sql.Int, cantidadTotal)
            .query(`
                INSERT INTO produccion_plotter 
                    (lote_id, lote_codigo, cliente, producto, maquina_id, maquina_nombre, 
                     supervisor_id, supervisor_nombre, operador_id, cantidad_total, fecha_inicio, estado)
                VALUES 
                    (@loteId, @loteCodigo, @cliente, @producto, @maquinaId, @maquinaNombre,
                     @supervisorId, @supervisorNombre, @operadorId, @cantidadTotal, GETDATE(), 'en_proceso');
                
                SELECT SCOPE_IDENTITY() as id;
            `);
        
        // Registrar movimiento
        await registrarMovimiento(loteId, loteCodigo, lote.area_actual, 'Plotter', supervisorNombre, false, `Asignado a máquina ${maquinaNombre}`);
        
        // Broadcast
        broadcast('LOTE_ASIGNADO_PLOTTER', {
            lote: loteCodigo,
            maquina: maquinaNombre,
            supervisor: supervisorNombre,
            timestamp: new Date()
        });
        
        res.json({ 
            success: true, 
            message: `Lote ${loteCodigo} asignado a ${maquinaNombre}`,
            produccionId: prodResult.recordset[0]?.id
        });
        
    } catch (error) {
        console.error('❌ Error en asignar-lote plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PUT /api/plotter/finalizar-produccion/:produccionId
 * Finaliza producción y envía a área destino
 */
app.put('/api/plotter/finalizar-produccion/:produccionId', async (req, res) => {
    try {
        const { produccionId } = req.params;
        const { cantidadFinal, eficiencia, areaDestino } = req.body;
        
        await connectDB();
        
        const produccionInfo = await pool.request()
            .input('id', sql.Int, produccionId)
            .query('SELECT lote_id, lote_codigo, maquina_id, maquina_nombre, fecha_inicio, cantidad_total FROM produccion_plotter WHERE id = @id');
        
        if (produccionInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Producción no encontrada' });
        }
        
        const produccion = produccionInfo.recordset[0];
        const tiempoTotal = Math.floor((new Date() - new Date(produccion.fecha_inicio)) / 1000 / 60);
        
        // Actualizar producción
        await pool.request()
            .input('id', sql.Int, produccionId)
            .input('cantidadFinal', sql.Int, cantidadFinal || produccion.cantidad_total)
            .input('eficiencia', sql.Decimal(5,2), eficiencia || 100)
            .input('tiempoTotal', sql.Int, tiempoTotal)
            .input('areaDestino', sql.VarChar, areaDestino || 'Calidad')
            .query(`
                UPDATE produccion_plotter 
                SET fecha_fin = GETDATE(), 
                    cantidad_procesada = @cantidadFinal, 
                    eficiencia = @eficiencia,
                    tiempo_total = @tiempoTotal, 
                    estado = 'completado', 
                    destino = @areaDestino
                WHERE id = @id
            `);
        
        // Liberar máquina
        await pool.request()
            .input('maquinaId', sql.Int, produccion.maquina_id)
            .input('cantidadFinal', sql.Int, cantidadFinal || produccion.cantidad_total)
            .query(`
                UPDATE maquinas_plotter 
                SET estado = 'disponible', 
                    lote_actual = NULL,
                    supervisor_asignado = NULL,
                    operador_asignado = NULL,
                    produccion_hoy = produccion_hoy + @cantidadFinal, 
                    updated_at = GETDATE() 
                WHERE id = @maquinaId
            `);
        
        // Actualizar lote
        await pool.request()
            .input('loteId', sql.Int, produccion.lote_id)
            .input('areaDestino', sql.VarChar, areaDestino || 'Calidad')
            .query(`
                UPDATE lotes 
                SET estado = 'pendiente', 
                    area_actual = @areaDestino, 
                    progreso = 100, 
                    updated_at = GETDATE() 
                WHERE id = @loteId
            `);
        
        // Registrar movimiento
        await registrarMovimiento(produccion.lote_id, produccion.lote_codigo, 'Plotter', areaDestino || 'Calidad', 'Sistema', false, `Producción finalizada en máquina ${produccion.maquina_nombre}`);
        
        // Broadcasts
        broadcast('PRODUCCION_FINALIZADA_PLOTTER', {
            lote: produccion.lote_codigo,
            maquina: produccion.maquina_nombre,
            destino: areaDestino || 'Calidad',
            timestamp: new Date()
        });
        
        broadcast('NUEVO_LOTE_CALIDAD', {
            lote: produccion.lote_codigo,
            mensaje: `Lote ${produccion.lote_codigo} listo para control de calidad`,
            timestamp: new Date()
        });
        
        res.json({ success: true, message: `Lote ${produccion.lote_codigo} finalizado en plotter` });
        
    } catch (error) {
        console.error('Error finalizando producción en plotter:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * PUT /api/plotter/actualizar-tinta/:maquinaId
 * Actualiza nivel de tinta
 */
app.put('/api/plotter/actualizar-tinta/:maquinaId', async (req, res) => {
    try {
        const { maquinaId } = req.params;
        const { tinta } = req.body;
        
        await connectDB();
        
        await pool.request()
            .input('maquinaId', sql.Int, maquinaId)
            .input('tinta', sql.Int, tinta)
            .query(`UPDATE maquinas_plotter SET tinta = @tinta, updated_at = GETDATE() WHERE id = @maquinaId`);
        
        broadcast('TINTA_ACTUALIZADA_PLOTTER', {
            maquinaId,
            tinta,
            timestamp: new Date()
        });
        
        res.json({ success: true, message: 'Nivel de tinta actualizado' });
        
    } catch (error) {
        console.error('Error actualizando tinta:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/plotter/corregir-estados
 * 🔥 NUEVO: Corrige lotes en Plotter a estado 'pendiente'
 */
app.post('/api/plotter/corregir-estados', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            UPDATE lotes 
            SET estado = 'pendiente', updated_at = GETDATE()
            WHERE area_actual = 'Plotter' AND (estado = 'en_proceso' OR estado = 'procesando')
            
            SELECT @@ROWCOUNT as actualizados
        `);
        
        const actualizados = result.recordset[0]?.actualizados || 0;
        
        console.log(`✅ Corregidos ${actualizados} lotes en Plotter a estado 'pendiente'`);
        
        broadcast('ESTADOS_CORREGIDOS_PLOTTER', {
            mensaje: `Se corrigieron ${actualizados} lotes en Plotter`,
            timestamp: new Date()
        });
        
        res.json({
            success: true,
            mensaje: `Se corrigieron ${actualizados} lotes a estado 'pendiente'`,
            actualizados
        });
        
    } catch (error) {
        console.error('Error corrigiendo estados:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/plotter/todos-lotes
 * 🔥 NUEVO: Obtiene TODOS los lotes en Plotter (para debugging)
 */
app.get('/api/plotter/todos-lotes', async (req, res) => {
    try {
        await connectDB();
        
        const todos = await pool.request().query(`
            SELECT 
                l.id, l.codigo, l.producto, l.cliente, l.cantidad, l.estado, l.area_actual,
                l.fecha_inicio as fechaInicio, l.progreso, l.prioridad
            FROM lotes l
            WHERE l.area_actual = 'Plotter'
            ORDER BY l.fecha_inicio DESC
        `);
        
        res.json({
            success: true,
            total: todos.recordset.length,
            lotes: todos.recordset
        });
        
    } catch (error) {
        console.error('Error obteniendo todos los lotes:', error);
        res.status(500).json({ error: error.message });
    }
});
// ============================================
// ===== ADMIN - GESTIÓN GLOBAL DE PERSONAL =====
// ============================================

// Tablas de personal por área
const TABLAS_PERSONAL = {
  sublimado: { 
    operadores: 'operadores_sublimado', 
    supervisores: 'supervisores_sublimado' 
  },
  plotter: { 
    operadores: 'operadores_plotter', 
    supervisores: 'supervisores_plotter' 
  },
  rh: { 
    operadores: 'rh_operadores', 
    supervisores: 'rh_supervisores' 
  },
  diseno: { 
    operadores: 'disenadores', 
    supervisores: 'diseno_supervisores' 
  },
  calidad: { 
    operadores: 'calidad_inspectores', 
    supervisores: 'calidad_supervisores' 
  }
};

// LOGIN PARA ADMIN PANEL (UN SOLO ENDPOINT)
app.post('/api/auth/admin/login', async (req, res) => {
  console.log('📥 [ADMIN LOGIN] Intentando login con contraseña:', req.body.password);
  try {
    const { password } = req.body;
    const adminPassword = process.env.ADMIN_PASSWORD || 'TEGRA2026';
    
    console.log('📥 [ADMIN LOGIN] Contraseña recibida:', password);
    console.log('📥 [ADMIN LOGIN] Contraseña esperada:', adminPassword);
    
    if (password === adminPassword) {
      console.log('✅ [ADMIN LOGIN] Login exitoso');
      // Generar token simple
      const token = Buffer.from(JSON.stringify({ 
        rol: 'admin', 
        nombre: 'Administrador',
        exp: Date.now() + 12 * 60 * 60 * 1000 
      })).toString('base64');
      
      return res.json({ 
        success: true, 
        token: token,
        admin: { nombre: 'Administrador', rol: 'admin' } 
      });
    }
    
    console.log('❌ [ADMIN LOGIN] Contraseña incorrecta');
    res.status(401).json({ success: false, message: 'Contraseña incorrecta' });
  } catch (error) {
    console.error('❌ [ADMIN LOGIN] Error:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

// Middleware para verificar token de admin
const verificarAdmin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  console.log('🔐 [VERIFY] Token recibido:', token ? 'Sí' : 'No');
  
  if (!token) {
    return res.status(401).json({ error: 'No autorizado - Token no proporcionado' });
  }
  try {
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
    console.log('🔐 [VERIFY] Token decodificado:', decoded);
    
    if (decoded.rol !== 'admin') {
      return res.status(403).json({ error: 'Acceso denegado - No es admin' });
    }
    req.usuario = decoded;
    next();
  } catch (error) {
    console.error('❌ [VERIFY] Error decodificando token:', error);
    res.status(401).json({ error: 'Token inválido' });
  }
};

// ============================================
// CRUD PARA OPERADORES POR ÁREA
// ============================================

// Obtener todos los operadores de un área
app.get('/api/admin/:area/operadores', verificarAdmin, async (req, res) => {
  try {
    const { area } = req.params;
    const tabla = TABLAS_PERSONAL[area]?.operadores;
    
    console.log(`📋 [ADMIN] GET /${area}/operadores - Tabla: ${tabla}`);
    
    if (!tabla) {
      return res.status(400).json({ error: `Área ${area} no tiene operadores configurados` });
    }
    
    const result = await pool.request().query(`
      SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno, activo, created_at
      FROM ${tabla} 
      WHERE activo = 1
      ORDER BY nombre
    `);
    
    console.log(`✅ [ADMIN] Encontrados ${result.recordset.length} operadores`);
    res.json(result.recordset);
  } catch (error) {
    console.error('❌ Error obteniendo operadores:', error);
    res.status(500).json({ error: error.message });
  }
});

// Agregar operador a un área
app.post('/api/admin/:area/operadores', verificarAdmin, async (req, res) => {
  try {
    const { area } = req.params;
    const { codigo, nombre, email, turno, especialidad, experiencia } = req.body;
    const tabla = TABLAS_PERSONAL[area]?.operadores;
    
    console.log(`📝 [ADMIN] POST /${area}/operadores - Código: ${codigo}, Nombre: ${nombre}`);
    
    if (!tabla) {
      return res.status(400).json({ error: `Área ${area} no tiene operadores configurados` });
    }
    
    if (!codigo || !nombre) {
      return res.status(400).json({ error: 'Código y nombre son requeridos' });
    }
    
    // Verificar si ya existe
    const exists = await pool.request()
      .input('codigo', codigo.toUpperCase())
      .query(`SELECT id FROM ${tabla} WHERE codigo = @codigo`);
    
    if (exists.recordset.length > 0) {
      return res.status(400).json({ error: 'El código ya existe' });
    }
    
    const avatar = nombre.substring(0, 2).toUpperCase();
    let color = '#10b981';
    if (area === 'sublimado') color = '#10b981';
    else if (area === 'plotter') color = '#10b981';
    else if (area === 'rh') color = '#3b82f6';
    else if (area === 'diseno') color = '#8b5cf6';
    else if (area === 'calidad') color = '#22c55e';
    
    const result = await pool.request()
      .input('codigo', sql.VarChar, codigo.toUpperCase())
      .input('nombre', sql.VarChar, nombre)
      .input('email', sql.VarChar, email || null)
      .input('avatar', sql.VarChar, avatar)
      .input('color', sql.VarChar, color)
      .input('turno', sql.VarChar, turno || 'Matutino')
      .input('especialidad', sql.VarChar, especialidad || null)
      .input('experiencia', sql.Int, experiencia || 0)
      .query(`
        INSERT INTO ${tabla} (codigo, nombre, email, avatar, color, turno, especialidad, experiencia, created_at)
        OUTPUT INSERTED.id, INSERTED.codigo, INSERTED.nombre, INSERTED.email, INSERTED.avatar, INSERTED.color, INSERTED.turno
        VALUES (@codigo, @nombre, @email, @avatar, @color, @turno, @especialidad, @experiencia, GETDATE())
      `);
    
    console.log(`✅ [ADMIN] Operador creado con ID: ${result.recordset[0].id}`);
    res.json({ success: true, operador: result.recordset[0] });
  } catch (error) {
    console.error('❌ Error agregando operador:', error);
    res.status(500).json({ error: error.message });
  }
});

// Eliminar operador de un área
app.delete('/api/admin/:area/operadores/:id', verificarAdmin, async (req, res) => {
  try {
    const { area, id } = req.params;
    const tabla = TABLAS_PERSONAL[area]?.operadores;
    
    console.log(`🗑️ [ADMIN] DELETE /${area}/operadores/${id}`);
    
    if (!tabla) {
      return res.status(400).json({ error: `Área ${area} no tiene operadores configurados` });
    }
    
    await pool.request()
      .input('id', sql.Int, id)
      .query(`DELETE FROM ${tabla} WHERE id = @id`);
    
    console.log(`✅ [ADMIN] Operador eliminado`);
    res.json({ success: true, message: 'Operador eliminado' });
  } catch (error) {
    console.error('❌ Error eliminando operador:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// CRUD PARA SUPERVISORES POR ÁREA
// ============================================

// Obtener todos los supervisores de un área
app.get('/api/admin/:area/supervisores', verificarAdmin, async (req, res) => {
  try {
    const { area } = req.params;
    const tabla = TABLAS_PERSONAL[area]?.supervisores;
    
    console.log(`📋 [ADMIN] GET /${area}/supervisores - Tabla: ${tabla}`);
    
    if (!tabla) {
      return res.status(400).json({ error: `Área ${area} no tiene supervisores configurados` });
    }
    
    const result = await pool.request().query(`
      SELECT id, codigo, nombre, email, avatar, color, turno, especialidad, activo, created_at
      FROM ${tabla} 
      WHERE activo = 1
      ORDER BY nombre
    `);
    
    console.log(`✅ [ADMIN] Encontrados ${result.recordset.length} supervisores`);
    res.json(result.recordset);
  } catch (error) {
    console.error('❌ Error obteniendo supervisores:', error);
    res.status(500).json({ error: error.message });
  }
});

// Agregar supervisor a un área
app.post('/api/admin/:area/supervisores', verificarAdmin, async (req, res) => {
  try {
    const { area } = req.params;
    const { codigo, nombre, email, turno, especialidad } = req.body;
    const tabla = TABLAS_PERSONAL[area]?.supervisores;
    
    console.log(`📝 [ADMIN] POST /${area}/supervisores - Código: ${codigo}, Nombre: ${nombre}`);
    
    if (!tabla) {
      return res.status(400).json({ error: `Área ${area} no tiene supervisores configurados` });
    }
    
    if (!codigo || !nombre) {
      return res.status(400).json({ error: 'Código y nombre son requeridos' });
    }
    
    const exists = await pool.request()
      .input('codigo', codigo.toUpperCase())
      .query(`SELECT id FROM ${tabla} WHERE codigo = @codigo`);
    
    if (exists.recordset.length > 0) {
      return res.status(400).json({ error: 'El código ya existe' });
    }
    
    const avatar = nombre.substring(0, 2).toUpperCase();
    let color = '#3b82f6';
    if (area === 'sublimado') color = '#3b82f6';
    else if (area === 'plotter') color = '#3b82f6';
    else if (area === 'rh') color = '#3b82f6';
    else if (area === 'diseno') color = '#8b5cf6';
    else if (area === 'calidad') color = '#22c55e';
    
    const result = await pool.request()
      .input('codigo', sql.VarChar, codigo.toUpperCase())
      .input('nombre', sql.VarChar, nombre)
      .input('email', sql.VarChar, email || null)
      .input('avatar', sql.VarChar, avatar)
      .input('color', sql.VarChar, color)
      .input('turno', sql.VarChar, turno || 'Matutino')
      .input('especialidad', sql.VarChar, especialidad || null)
      .query(`
        INSERT INTO ${tabla} (codigo, nombre, email, avatar, color, turno, especialidad, created_at)
        OUTPUT INSERTED.id, INSERTED.codigo, INSERTED.nombre, INSERTED.email, INSERTED.avatar, INSERTED.color, INSERTED.turno
        VALUES (@codigo, @nombre, @email, @avatar, @color, @turno, @especialidad, GETDATE())
      `);
    
    console.log(`✅ [ADMIN] Supervisor creado con ID: ${result.recordset[0].id}`);
    res.json({ success: true, supervisor: result.recordset[0] });
  } catch (error) {
    console.error('❌ Error agregando supervisor:', error);
    res.status(500).json({ error: error.message });
  }
});

// Eliminar supervisor de un área
app.delete('/api/admin/:area/supervisores/:id', verificarAdmin, async (req, res) => {
  try {
    const { area, id } = req.params;
    const tabla = TABLAS_PERSONAL[area]?.supervisores;
    
    console.log(`🗑️ [ADMIN] DELETE /${area}/supervisores/${id}`);
    
    if (!tabla) {
      return res.status(400).json({ error: `Área ${area} no tiene supervisores configurados` });
    }
    
    await pool.request()
      .input('id', sql.Int, id)
      .query(`DELETE FROM ${tabla} WHERE id = @id`);
    
    console.log(`✅ [ADMIN] Supervisor eliminado`);
    res.json({ success: true, message: 'Supervisor eliminado' });
  } catch (error) {
    console.error('❌ Error eliminando supervisor:', error);
    res.status(500).json({ error: error.message });
  }
});

// Obtener resumen de todo el personal por área
app.get('/api/admin/personal/resumen', verificarAdmin, async (req, res) => {
  try {
    console.log('📊 [ADMIN] GET /personal/resumen');
    const resumen = {};
    
    for (const [area, tablas] of Object.entries(TABLAS_PERSONAL)) {
      resumen[area] = { operadores: [], supervisores: [] };
      
      if (tablas.operadores) {
        try {
          const ops = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, turno, created_at
            FROM ${tablas.operadores} WHERE activo = 1
          `);
          resumen[area].operadores = ops.recordset;
        } catch (e) { console.log(`Tabla ${tablas.operadores} no existe`); }
      }
      
      if (tablas.supervisores) {
        try {
          const sups = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, turno, created_at
            FROM ${tablas.supervisores} WHERE activo = 1
          `);
          resumen[area].supervisores = sups.recordset;
        } catch (e) { console.log(`Tabla ${tablas.supervisores} no existe`); }
      }
    }
    
    console.log('✅ [ADMIN] Resumen generado');
    res.json({ success: true, resumen });
  } catch (error) {
    console.error('❌ Error obteniendo resumen:', error);
    res.status(500).json({ error: error.message });
  }
});
// ============================================
// ===== ENDPOINTS PÚBLICOS PARA CALIDAD =====
// ============================================

// Obtener inspectores de calidad (público - sin autenticación)
app.get('/api/calidad/inspectores', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
            FROM calidad_inspectores 
            WHERE activo = 1
            ORDER BY nombre
        `);
        
        res.json(result.recordset);
    } catch (error) {
        console.error('Error obteniendo inspectores:', error);
        res.status(500).json({ error: error.message });
    }
});

// Login de inspector de calidad (público - sin autenticación)
app.post('/api/calidad/inspector/login', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query(`
                SELECT id, codigo, nombre, email, avatar, color, especialidad, experiencia, turno
                FROM calidad_inspectores 
                WHERE codigo = @codigo AND activo = 1
            `);
        
        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Código inválido' });
        }
        
        const inspector = result.recordset[0];
        
        // Actualizar último acceso
        await pool.request()
            .input('id', sql.Int, inspector.id)
            .query('UPDATE calidad_inspectores SET ultimo_acceso = GETDATE() WHERE id = @id');
        
        res.json({ 
            success: true, 
            inspector: {
                id: inspector.id,
                codigo: inspector.codigo,
                nombre: inspector.nombre,
                email: inspector.email,
                avatar: inspector.avatar,
                color: inspector.color,
                especialidad: inspector.especialidad,
                experiencia: inspector.experiencia,
                turno: inspector.turno
            }
        });
        
    } catch (error) {
        console.error('Error en login inspector:', error);
        res.status(500).json({ success: false, message: 'Error interno' });
    }
});
// ============================================
// ===== ENDPOINTS PARA MICELANEOS =====
// ===== CON SINCRONIZACIÓN CON LOTES =====
// ============================================

// Obtener todos los lotes
app.get('/api/micelanios/lotes', async (req, res) => {
    try {
        await connectDB();
        
        const result = await pool.request().query(`
            SELECT 
                l.id, l.codigo, l.nombre, l.icono, l.color_hex, l.activo, l.created_at,
                COUNT(r.id) as registros_count,
                (
                    SELECT TOP 1 
                        JSON_OBJECT(
                            'registro_id': r2.registro_id,
                            'area_origen': r2.area_origen,
                            'area_destino': r2.area_destino,
                            'tipo': r2.tipo
                        )
                    FROM micelanios_registros r2 
                    WHERE r2.lote_id = l.id 
                    ORDER BY r2.created_at DESC
                ) as ultimo_registro,
                (
                    SELECT TOP 3 
                        JSON_OBJECT(
                            'registro_id': r3.registro_id,
                            'area_origen': r3.area_origen,
                            'area_destino': r3.area_destino,
                            'tipo': r3.tipo
                        )
                    FROM micelanios_registros r3 
                    WHERE r3.lote_id = l.id 
                    ORDER BY r3.created_at DESC
                    FOR JSON PATH
                ) as ultimos_movimientos
            FROM micelanios_lotes l
            LEFT JOIN micelanios_registros r ON l.id = r.lote_id
            WHERE l.activo = 1
            GROUP BY l.id, l.codigo, l.nombre, l.icono, l.color_hex, l.activo, l.created_at
            ORDER BY l.created_at DESC
        `);
        
        const lotes = result.recordset.map(lote => ({
            ...lote,
            ultimo_registro: lote.ultimo_registro ? JSON.parse(lote.ultimo_registro) : null,
            ultimos_movimientos: lote.ultimos_movimientos ? JSON.parse(lote.ultimos_movimientos) : []
        }));
        
        res.json({ success: true, lotes });
    } catch (error) {
        console.error('Error obteniendo lotes:', error);
        res.json({ success: false, lotes: [], error: error.message });
    }
});

// Crear nuevo lote
app.post('/api/micelanios/lotes', async (req, res) => {
    try {
        const { codigo, nombre } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ error: 'Código requerido' });
        }
        
        await connectDB();
        
        const exists = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .query('SELECT id FROM micelanios_lotes WHERE codigo = @codigo');
        
        if (exists.recordset.length > 0) {
            return res.status(400).json({ error: 'El lote ya existe' });
        }
        
        const colores = ['#3b82f6', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#ef4444'];
        const colorRandom = colores[Math.floor(Math.random() * colores.length)];
        const iconos = ['📦', '📫', '📭', '⚡', '🎯', '💎'];
        const iconoRandom = iconos[Math.floor(Math.random() * iconos.length)];
        
        const result = await pool.request()
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .input('nombre', sql.VarChar, nombre || codigo)
            .input('icono', sql.VarChar, iconoRandom)
            .input('color_hex', sql.VarChar, colorRandom)
            .query(`
                INSERT INTO micelanios_lotes (codigo, nombre, icono, color_hex, created_at)
                OUTPUT INSERTED.id, INSERTED.codigo, INSERTED.nombre, INSERTED.icono, INSERTED.color_hex
                VALUES (@codigo, @nombre, @icono, @color_hex, GETDATE())
            `);
        
        // 🔥 TAMBIÉN CREAR EN LA TABLA PRINCIPAL DE LOTES
        try {
            const loteExistente = await pool.request()
                .input('codigo', sql.VarChar, codigo.toUpperCase())
                .query('SELECT id FROM lotes WHERE codigo = @codigo');
            
            if (loteExistente.recordset.length === 0) {
                await pool.request()
                    .input('codigo', sql.VarChar, codigo.toUpperCase())
                    .input('nombre', sql.VarChar, nombre || codigo)
                    .query(`
                        INSERT INTO lotes (codigo, producto, cliente, cantidad, estado, area_actual, fecha_inicio)
                        VALUES (@codigo, 'Miceláneo', 'General', 1, 'pendiente', 'Recepción', GETDATE())
                    `);
                console.log(`✅ Lote ${codigo} creado también en tabla principal de lotes`);
            }
        } catch (error) {
            console.warn('No se pudo crear en tabla lotes principal:', error.message);
        }
        
        // Broadcast por WebSocket
        broadcast('NUEVO_LOTE_MICELANEO', {
            lote: result.recordset[0],
            mensaje: `📦 Nuevo lote creado en Miceláneos: ${codigo}`,
            timestamp: new Date()
        });
        
        res.json({ success: true, lote: result.recordset[0] });
    } catch (error) {
        console.error('Error creando lote:', error);
        res.status(500).json({ error: error.message });
    }
});

// Obtener registros de un lote
app.get('/api/micelanios/registros/:loteId', async (req, res) => {
    try {
        const { loteId } = req.params;
        
        await connectDB();
        
        const result = await pool.request()
            .input('loteId', sql.Int, loteId)
            .query(`
                SELECT 
                    id, registro_id, codigo, tipo, area_origen, area_destino,
                    cantidad, prioridad, estado, created_at as fecha_registro, hora_registro, operador
                FROM micelanios_registros
                WHERE lote_id = @loteId
                ORDER BY created_at DESC
            `);
        
        res.json({ success: true, registros: result.recordset });
    } catch (error) {
        console.error('Error obteniendo registros:', error);
        res.json({ success: false, registros: [], error: error.message });
    }
});

// 🔥 CREAR NUEVO REGISTRO - SINCRONIZADO CON LOTES
app.post('/api/micelanios/registros', async (req, res) => {
    try {
        const { loteId, codigo, tipo, areaOrigen, areaDestino, cantidad, operador } = req.body;
        
        if (!loteId || !codigo || !tipo || !areaDestino) {
            return res.status(400).json({ error: 'Datos incompletos' });
        }
        
        await connectDB();
        
        // Obtener información del lote
        const loteInfo = await pool.request()
            .input('loteId', sql.Int, loteId)
            .query('SELECT codigo as lote_codigo FROM micelanios_lotes WHERE id = @loteId');
        
        if (loteInfo.recordset.length === 0) {
            return res.status(404).json({ error: 'Lote no encontrado' });
        }
        
        const loteCodigo = loteInfo.recordset[0].lote_codigo;
        
        // Obtener próximo ID de registro
        const nextIdResult = await pool.request()
            .input('loteId', sql.Int, loteId)
            .query(`
                SELECT ISNULL(MAX(CAST(registro_id AS INT)), 0) + 1 as next_id
                FROM micelanios_registros
                WHERE lote_id = @loteId
            `);
        
        const nextId = nextIdResult.recordset[0].next_id;
        const registroId = nextId.toString();
        
        // Prioridad según el área destino
        let prioridad = 'Media';
        if (areaDestino === 'Calidad' || areaDestino === 'Incompleto') prioridad = 'Alta';
        else if (areaDestino === 'Almacén') prioridad = 'Baja';
        
        const result = await pool.request()
            .input('loteId', sql.Int, loteId)
            .input('registroId', sql.VarChar, registroId)
            .input('codigo', sql.VarChar, codigo.toUpperCase())
            .input('tipo', sql.VarChar, tipo)
            .input('areaOrigen', sql.VarChar, areaOrigen)
            .input('areaDestino', sql.VarChar, areaDestino)
            .input('cantidad', sql.Int, cantidad || 1)
            .input('prioridad', sql.VarChar, prioridad)
            .input('operador', sql.VarChar, operador || 'Sistema')
            .input('horaRegistro', sql.VarChar, new Date().toLocaleTimeString())
            .query(`
                INSERT INTO micelanios_registros 
                    (lote_id, registro_id, codigo, tipo, area_origen, area_destino, 
                     cantidad, prioridad, estado, operador, hora_registro, created_at)
                OUTPUT INSERTED.id, INSERTED.registro_id, INSERTED.codigo, INSERTED.tipo, 
                       INSERTED.area_origen, INSERTED.area_destino, INSERTED.cantidad, 
                       INSERTED.prioridad, INSERTED.estado, INSERTED.operador, INSERTED.created_at
                VALUES 
                    (@loteId, @registroId, @codigo, @tipo, @areaOrigen, @areaDestino,
                     @cantidad, @prioridad, 'REGISTRADO', @operador, @horaRegistro, GETDATE())
            `);
        
        const nuevoRegistro = result.recordset[0];
        
        // Registrar movimiento en la tabla de movimientos
        await pool.request()
            .input('registroId', sql.Int, nuevoRegistro.id)
            .input('loteId', sql.Int, loteId)
            .input('areaOrigen', sql.VarChar, areaOrigen)
            .input('areaDestino', sql.VarChar, areaDestino)
            .input('operador', sql.VarChar, operador || 'Sistema')
            .query(`
                INSERT INTO micelanios_movimientos (registro_id, lote_id, area_origen, area_destino, operador, fecha_movimiento)
                VALUES (@registroId, @loteId, @areaOrigen, @areaDestino, @operador, GETDATE())
            `);
        
        // 🔥🔥🔥 SINCRONIZAR CON LA TABLA PRINCIPAL DE LOTES 🔥🔥🔥
        try {
            // Buscar o crear el lote en la tabla principal
            let lotePrincipal = await pool.request()
                .input('codigo', sql.VarChar, loteCodigo)
                .query('SELECT id, area_actual, estado FROM lotes WHERE codigo = @codigo');
            
            let lotePrincipalId;
            
            if (lotePrincipal.recordset.length === 0) {
                // Crear lote en tabla principal
                const nuevoLotePrincipal = await pool.request()
                    .input('codigo', sql.VarChar, loteCodigo)
                    .input('areaDestino', sql.VarChar, areaDestino)
                    .query(`
                        INSERT INTO lotes (codigo, producto, cliente, cantidad, estado, area_actual, fecha_inicio)
                        OUTPUT INSERTED.id
                        VALUES (@codigo, @tipo, 'Miceláneos', @cantidad, 'pendiente', @areaDestino, GETDATE())
                    `);
                lotePrincipalId = nuevoLotePrincipal.recordset[0].id;
                console.log(`✅ Lote ${loteCodigo} creado en tabla principal`);
            } else {
                lotePrincipalId = lotePrincipal.recordset[0].id;
                const areaAnterior = lotePrincipal.recordset[0].area_actual;
                
                // Mover lote a nueva área
                await pool.request()
                    .input('id', sql.Int, lotePrincipalId)
                    .input('areaDestino', sql.VarChar, areaDestino)
                    .input('estado', sql.VarChar, areaDestino === 'Almacén' ? 'completado' : 'en_proceso')
                    .input('progreso', sql.Int, areaDestino === 'Almacén' ? 100 : 50)
                    .query(`
                        UPDATE lotes 
                        SET area_actual = @areaDestino,
                            estado = @estado,
                            progreso = @progreso,
                            updated_at = GETDATE()
                        WHERE id = @id
                    `);
                
                // Registrar movimiento en lotes_movimientos
                await registrarMovimiento(
                    lotePrincipalId, 
                    loteCodigo, 
                    areaAnterior, 
                    areaDestino, 
                    operador || 'Sistema',
                    false,
                    `Movimiento desde Miceláneos: ${tipo}`
                );
                
                console.log(`✅ Lote ${loteCodigo} movido a ${areaDestino} en tabla principal`);
            }
            
            // Broadcast para actualizar Trazabilidad en tempo real
            broadcast('MOVIMIENTO_LOTE_MICELANEO', {
                lote: loteCodigo,
                desde: areaOrigen,
                hacia: areaDestino,
                registroId: registroId,
                tipo: tipo,
                cantidad: cantidad,
                timestamp: new Date()
            });
            
        } catch (error) {
            console.error('❌ Error sincronizando con tabla principal:', error);
        }
        
        // Broadcast para actualizar Miceláneos
        broadcast('NUEVO_REGISTRO_MICELANEO', {
            loteId: loteId,
            loteCodigo: loteCodigo,
            registro: nuevoRegistro,
            timestamp: new Date()
        });
        
        res.json({ success: true, registro: nuevoRegistro });
        
    } catch (error) {
        console.error('Error creando registro:', error);
        res.status(500).json({ error: error.message });
    }
});

// Eliminar registro
app.delete('/api/micelanios/registros/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        await connectDB();
        
        // Obtener información del registro antes de eliminarlo
        const registroInfo = await pool.request()
            .input('id', sql.Int, id)
            .query('SELECT lote_id, registro_id, area_destino FROM micelanios_registros WHERE id = @id');
        
        // Eliminar movimientos primero
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM micelanios_movimientos WHERE registro_id = @id');
        
        // Eliminar registro
        await pool.request()
            .input('id', sql.Int, id)
            .query('DELETE FROM micelanios_registros WHERE id = @id');
        
        res.json({ success: true });
    } catch (error) {
        console.error('Error eliminando registro:', error);
        res.status(500).json({ error: error.message });
    }
});
// ============================================
// LOGIN POR CÓDIGO DE CARNET (UNIFICADO)
// ============================================
app.post('/api/auth/login-by-code', async (req, res) => {
    try {
        const { codigo } = req.body;
        
        if (!codigo) {
            return res.status(400).json({ success: false, message: 'Código requerido' });
        }
        
        await connectDB();
        
        let usuario = null;
        let rol = null;
        let area = null;
        
        // Buscar en todas las tablas de personal
        const busquedas = [
            { tabla: 'usuarios', query: `SELECT id, codigo, nombre, email, rol, avatar, color FROM usuarios WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'disenadores', query: `SELECT id, codigo, nombre, email, 'disenador' as rol, avatar, color FROM disenadores WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'operadores_sublimado', query: `SELECT id, codigo, nombre, email, 'operador' as rol, avatar, color FROM operadores_sublimado WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'supervisores_sublimado', query: `SELECT id, codigo, nombre, email, 'supervisor' as rol, avatar, color FROM supervisores_sublimado WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'operadores_plotter', query: `SELECT id, codigo, nombre, email, 'operador' as rol, avatar, color FROM operadores_plotter WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'supervisores_plotter', query: `SELECT id, codigo, nombre, email, 'supervisor' as rol, avatar, color FROM supervisores_plotter WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'calidad_inspectores', query: `SELECT id, codigo, nombre, email, 'calidad' as rol, avatar, color FROM calidad_inspectores WHERE codigo = @codigo AND activo = 1` },
            { tabla: 'rh_operadores', query: `SELECT id, codigo, nombre, email, 'rh' as rol, avatar, color FROM rh_operadores WHERE codigo = @codigo AND activo = 1` }
        ];
        
        for (const busqueda of busquedas) {
            try {
                const result = await pool.request()
                    .input('codigo', sql.VarChar, codigo.toUpperCase())
                    .query(busqueda.query);
                
                if (result.recordset.length > 0) {
                    usuario = result.recordset[0];
                    rol = usuario.rol;
                    break;
                }
            } catch(e) {
                console.log(`Error buscando en ${busqueda.tabla}:`, e.message);
            }
        }
        
        if (!usuario) {
            return res.status(401).json({ success: false, message: 'Código de carnet inválido' });
        }
        
        // Actualizar último acceso
        try {
            const tablaOrigen = busquedas.find(b => b.tabla === 
                (rol === 'disenador' ? 'disenadores' :
                 rol === 'operador' ? 'operadores_sublimado' :
                 rol === 'supervisor' ? 'supervisores_sublimado' : 'usuarios')
            )?.tabla;
            
            if (tablaOrigen) {
                await pool.request()
                    .input('id', sql.Int, usuario.id)
                    .query(`UPDATE ${tablaOrigen} SET ultimo_acceso = GETDATE() WHERE id = @id`);
            }
        } catch(e) {}
        
        const token = jwt.sign(
            { id: usuario.id, codigo: usuario.codigo, nombre: usuario.nombre, rol: usuario.rol },
            process.env.JWT_SECRET || 'tegra_secret_key_2026',
            { expiresIn: '8h' }
        );
        
        res.json({
            success: true,
            token,
            usuario: {
                id: usuario.id,
                codigo: usuario.codigo,
                nombre: usuario.nombre,
                email: usuario.email,
                rol: usuario.rol,
                avatar: usuario.avatar || usuario.nombre?.charAt(0).toUpperCase(),
                color: usuario.color || '#3b82f6'
            }
        });
        
    } catch (error) {
        console.error('Error en login por código:', error);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
    // Endpoint para verificar fechas de lotes en producción
app.get('/api/sublimado/debug-fechas', async (req, res) => {
    try {
        await connectDB();
        const result = await pool.request().query(`
            SELECT id, lote_codigo, fecha_inicio, GETDATE() as ahora, 
                   DATEDIFF(SECOND, fecha_inicio, GETDATE()) as segundos
            FROM produccion_sublimado 
            WHERE estado = 'en_proceso'
        `);
        res.json(result.recordset);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
});
console.log('✅ Endpoints de administración cargados');
// ============================================
// ===== INICIAR SERVIDOR =====
// ============================================

app.listen(port, () => {
    console.log(`\n🚀 Servidor HTTP en http://localhost:${port}`);
    console.log(`🔌 Servidor WebSocket en ws://localhost:${wsPort}`);
    console.log(`\n📋 ENDPOINTS PRINCIPALES:`);
    console.log(`   GET    /api/health`);
    console.log(`   GET    /api/lotes`);
    console.log(`   GET    /api/sublimado/lotes`);
    console.log(`   GET    /api/sublimado/maquinas`);
    console.log(`   POST   /api/sublimado/asignar-lote`);
    console.log(`   PUT    /api/sublimado/finalizar-produccion/:id`);
    console.log(`   POST   /api/sublimado/corregir-estados`);
    console.log(`   POST   /api/sublimado/supervisor/login`);
    console.log(`   POST   /api/sublimado/operador/login`);
    console.log(`\n✨ Servidor listo para producción`);
    console.log(`\n👑 ADMIN PASSWORD: TEGRA2026`);
});

connectDB().catch(console.error);