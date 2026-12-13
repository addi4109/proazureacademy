import { createDynamoCollection } from './lib/dynamoCollection.js'

export const database = {
  collection(name) {
    return createDynamoCollection(name)
  },
  async listCollections() {
    return []
  },
}

export function getDatabase() {
  return database
}

export async function connectDatabase() {
  return true
}

export default database
