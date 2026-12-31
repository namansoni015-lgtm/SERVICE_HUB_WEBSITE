import { closeDb, collections, getDb } from './db'

async function main() {
  const db = await getDb()
  const count = await collections(db).services.countDocuments()
  console.log(`Seeded ${db.databaseName}: ${count} services available.`)
  await closeDb()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
