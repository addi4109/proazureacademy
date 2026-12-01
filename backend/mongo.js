import { MongoClient } from 'mongodb'
import { config } from './config.js'

const client = new MongoClient(config.mongoUri)

export const database = client.db(config.mongoDb)

export async function connectDatabase() {
  await client.connect()
  await database.command({ ping: 1 })
}
