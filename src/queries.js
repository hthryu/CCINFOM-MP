import { connection } from './app.js'


export async function sampleQuery(table, column) {
    return await connection.query(
        'SELECT ?? FROM ??', [column, table]
    );
}