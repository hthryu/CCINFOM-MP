// Require the framework and instantiate it

// ESM
import Fastify from 'fastify'
import dotenv from 'dotenv'
import mysql from 'mysql2'

import { sampleQuery } from './queries.js'

dotenv.config();

const appPort = process.env.PORT || 3000;
const mysqlUsername = process.env.MYSQL_USERNAME;
const mysqlPassword = process.env.MYSQL_PASSWORD;
const mysqlDatabase = process.env.MYSQL_DATABASE;

// fastify object
const fastify = Fastify({
  logger: true
})

export const connection = mysql.createConnection({
  host: 'localhost',
  user: mysqlUsername,
  password: mysqlPassword,
  database: mysqlDatabase
}).promise()

connection.connect();

// ------

// routes YOU MIGHT WANNA MOVE THE ROUTES TO SEPARATE FILES

// Declare a route
fastify.get('/', async (request, reply) => {
  reply.code(200).header('Content-Type', 'application/json; charset=utf-8');

  console.log("MAKING THE QUERY WOWOWOWOWO !!!!!!!!!!!!!")
  var response = await sampleQuery('profiles', 'birthyear');
  console.log("result:::: ", response);
  console.log("QUERY DONW WOWOJALFKASKHFLKAHWLIY")
  return response;
})

// ------

// keep this here
// Run the server!
fastify.listen({ port: appPort }, function (err, address) {
  if (err) {
    fastify.log.error(err)
    process.exit(1)
  }
  // Server is now listening on ${address}
})