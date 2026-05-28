const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: 'postgres',
});

async function createDatabase() {
  try {
    console.log('Creating database...');
    await pool.query(`
      SELECT 'CREATE DATABASE mortise_tenon'
      WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'mortise_tenon')
    `);
    console.log('Database created or already exists.');
  } catch (error) {
    console.log('Database may already exist:', error.message);
  } finally {
    await pool.end();
  }
}

async function createTables() {
  const dbPool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'mortise_tenon',
  });

  try {
    console.log('Creating tables...');

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS structures (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        model_path VARCHAR(255),
        model_version VARCHAR(20) DEFAULT '1.0.0',
        vertex_count INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await dbPool.query(`
      ALTER TABLE structures ADD COLUMN IF NOT EXISTS model_version VARCHAR(20) DEFAULT '1.0.0'
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS stress_data (
        id SERIAL PRIMARY KEY,
        structure_id INTEGER REFERENCES structures(id) ON DELETE CASCADE,
        vertex_index INTEGER NOT NULL,
        x FLOAT NOT NULL,
        y FLOAT NOT NULL,
        z FLOAT NOT NULL,
        angle_x FLOAT DEFAULT 0,
        angle_y FLOAT DEFAULT 0,
        force_magnitude FLOAT DEFAULT 100,
        stress_value FLOAT NOT NULL,
        stress_direction VARCHAR(10),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await dbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_stress_structure ON stress_data(structure_id)
    `);
    await dbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_stress_angles ON stress_data(angle_x, angle_y)
    `);
    await dbPool.query(`
      CREATE INDEX IF NOT EXISTS idx_stress_force ON stress_data(force_magnitude)
    `);

    console.log('Tables created successfully.');
  } catch (error) {
    console.error('Error creating tables:', error);
    throw error;
  } finally {
    await dbPool.end();
  }
}

async function main() {
  await createDatabase();
  await new Promise(resolve => setTimeout(resolve, 1000));
  await createTables();
  console.log('Database initialization complete!');
}

main().catch(console.error);
