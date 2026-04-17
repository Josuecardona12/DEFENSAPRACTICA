require('dotenv').config();

console.log('=== PRUEBA DE CONEXIÓN ===');
console.log('DB_SERVER:', process.env.DB_SERVER);
console.log('DB_INSTANCE:', process.env.DB_INSTANCE);
console.log('DB_NAME:', process.env.DB_NAME);
console.log('DB_USER:', process.env.DB_USER);
console.log('DB_PASSWORD:', process.env.DB_PASSWORD ? '******' : 'NO DEFINIDA');

const sql = require('mssql');

const config = {
    server: process.env.DB_SERVER,
    instanceName: process.env.DB_INSTANCE,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

console.log('\n📡 Conectando...');

sql.connect(config)
    .then(pool => {
        console.log('✅ CONECTADO!');
        return pool.request().query('SELECT GETDATE() as fecha, @@VERSION as version');
    })
    .then(result => {
        console.log('✅ QUERY EXITOSO!');
        console.log('   Fecha:', result.recordset[0].fecha);
        console.log('   Versión:', result.recordset[0].version.substring(0, 60));
        sql.close();
    })
    .catch(err => {
        console.error('❌ ERROR:');
        console.error('   Mensaje:', err.message);
        if (err.code) console.error('   Código:', err.code);
        if (err.originalError) {
            console.error('   Error original:', err.originalError.message);
        }
    });