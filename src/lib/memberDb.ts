import mysql from 'mysql2/promise';

// Singleton pool to prevent HMR connection leaks
const globalForMemberDb = globalThis as unknown as { memberDbPool: mysql.Pool | undefined };

const host = process.env.MEMBER_DB_HOST || 'localhost';
const user = process.env.MEMBER_DB_USER;
const password = process.env.MEMBER_DB_PASSWORD;
const database = process.env.MEMBER_DB_NAME;

if (!user || !password || !database) {
    throw new Error('Missing required database environment variables: MEMBER_DB_USER, MEMBER_DB_PASSWORD, MEMBER_DB_NAME');
}

const memberDbPool = globalForMemberDb.memberDbPool ?? mysql.createPool({
    host,
    user,
    password,
    database,
    port: 3306,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
});

if (process.env.NODE_ENV !== 'production') {
    globalForMemberDb.memberDbPool = memberDbPool;
}

export default memberDbPool;
