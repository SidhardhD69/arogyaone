import { Pool } from 'pg'
import { randomUUID } from 'crypto'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
})

const TYPES = ['MEDICINE', 'WELLNESS', 'DEVICE', 'PERSONAL_CARE']

function randomPrice() {
  return Math.floor(Math.random() * 900) + 50
}

async function seed() {
  const client = await pool.connect()

  try {
    console.log('🌱 Seeding catalog.products...')

    for (let i = 1; i <= 120; i++) {
      await client.query(
        `
        INSERT INTO catalog.products
        (id, type, name, price, currency, requires_prescription, description, attributes)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `,
        [
          randomUUID(),
          TYPES[i % TYPES.length],
          `Product ${i}`,
          randomPrice(),
          'INR',
          i % 5 === 0,
          `Detailed description for Product ${i}`,
          JSON.stringify({
            image: `https://picsum.photos/seed/product-${i}/400/400`,
            category: TYPES[i % TYPES.length].toLowerCase(),
          }),
        ]
      )
    }

    console.log('✅ Seeded 120 products')
  } catch (err) {
    console.error('❌ Seed failed', err)
  } finally {
    client.release()
    process.exit(0)
  }
}

seed()
