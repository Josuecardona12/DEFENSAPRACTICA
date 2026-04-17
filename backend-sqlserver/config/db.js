const sql = require('mssql');
require('dotenv').config();

// Configuración de conexión a SQL Server con INSTANCIA NOMBRADA
const dbConfig = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,  // Cambiado de DB_HOST a DB_SERVER
  database: process.env.DB_NAME,
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true,
    instanceName: process.env.DB_INSTANCE  // Agregado directamente aquí
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

// Si no hay instancia nombrada, no se usa puerto 1433
if (!process.env.DB_INSTANCE) {
  dbConfig.port = parseInt(process.env.DB_PORT) || 1433;
}

let pool = null;

const connectDB = async () => {
  if (pool && pool.connected) return pool;
  
  try {
    console.log('\n📡 Conectando a SQL Server...');
    console.log(`   Servidor: ${dbConfig.server}`);
    if (dbConfig.options.instanceName) {
      console.log(`   Instancia: ${dbConfig.options.instanceName}`);
    }
    console.log(`   Base de datos: ${dbConfig.database}`);
    console.log(`   Usuario: ${dbConfig.user}`);
    
    pool = await sql.connect(dbConfig);
    console.log('✅ Conectado exitosamente a SQL Server');
    
    // Probar conexión
    const result = await pool.request().query('SELECT @@VERSION as version, DB_NAME() as databaseName, GETDATE() as serverTime');
    console.log(`📊 Base de datos: ${result.recordset[0].databaseName}`);
    console.log(`📊 Hora del servidor: ${result.recordset[0].serverTime}`);
    
    return pool;
  } catch (error) {
    console.error('\n❌ Error conectando a SQL Server:');
    console.error(`   Mensaje: ${error.message}`);
    if (error.code) console.error(`   Código: ${error.code}`);
    throw error;
  }
};

const query = async (sqlQuery, params = {}) => {
  try {
    const connection = await connectDB();
    const request = connection.request();
    
    Object.keys(params).forEach(key => {
      request.input(key, params[key]);
    });
    
    const result = await request.query(sqlQuery);
    return result.recordset;
  } catch (error) {
    console.error('Error en query:', error.message);
    throw error;
  }
};

const testConnection = async () => {
  try {
    await connectDB();
    const result = await query('SELECT GETDATE() as serverTime');
    console.log('✅ Prueba de conexión exitosa');
    console.log(`   Hora del servidor: ${result[0]?.serverTime}`);
    return true;
  } catch (error) {
    console.error('❌ Prueba de conexión fallida:', error.message);
    return false;
  }
};

module.exports = {
  connectDB,
  query,
  testConnection,
  sql
};