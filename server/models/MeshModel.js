const pool = require('../config/db');

class MeshModel {
  static async getAllStructures() {
    const result = await pool.query(`
      SELECT id, name, description, model_path, model_version, vertex_count, created_at
      FROM structures
      ORDER BY created_at DESC
    `);
    return result.rows;
  }

  static async getStructureById(id) {
    const result = await pool.query(`
      SELECT id, name, description, model_path, model_version, vertex_count, created_at
      FROM structures
      WHERE id = $1
    `, [id]);
    return result.rows[0];
  }

  static async getStressData(structureId, angleX = 0, angleY = 0, force = 100) {
    const result = await pool.query(`
      SELECT 
        vertex_index,
        x, y, z,
        stress_value,
        stress_direction
      FROM stress_data
      WHERE structure_id = $1
        AND ABS(angle_x - $2) <= 15
        AND ABS(angle_y - $3) <= 15
        AND ABS(force_magnitude - $4) <= 20
      ORDER BY vertex_index
      LIMIT 10000
    `, [structureId, angleX, angleY, force]);
    return result.rows;
  }

  static async getClosestStressData(structureId, angleX, angleY, force) {
    const result = await pool.query(`
      SELECT DISTINCT ON (vertex_index)
        vertex_index,
        x, y, z,
        stress_value,
        stress_direction
      FROM stress_data
      WHERE structure_id = $1
      ORDER BY 
        vertex_index,
        ABS(angle_x - $2) + ABS(angle_y - $3) + ABS(force_magnitude - $4)
      LIMIT 10000
    `, [structureId, angleX, angleY, force]);
    return result.rows;
  }

  static async getBaselineStressData(structureId) {
    const result = await pool.query(`
      SELECT DISTINCT ON (vertex_index)
        vertex_index,
        x, y, z,
        stress_value,
        stress_direction
      FROM stress_data
      WHERE structure_id = $1
        AND angle_x = 0
        AND angle_y = 0
        AND force_magnitude = 100
      ORDER BY vertex_index
      LIMIT 10000
    `, [structureId]);
    return result.rows;
  }

  static async getFallbackStressData(structureId) {
    const result = await pool.query(`
      SELECT DISTINCT ON (vertex_index)
        vertex_index,
        x, y, z,
        stress_value,
        stress_direction
      FROM stress_data
      WHERE structure_id = $1
      ORDER BY vertex_index, created_at DESC
      LIMIT 1000
    `, [structureId]);
    
    if (result.rows.length > 0) {
      return result.rows;
    }

    return this.generateDefaultStressData();
  }

  static generateDefaultStressData(count = 100) {
    const data = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 0.5 + Math.random() * 1;
      data.push({
        vertex_index: i,
        x: Math.cos(angle) * radius,
        y: (Math.random() - 0.5) * 1,
        z: Math.sin(angle) * radius,
        stress_value: 0.3 + Math.random() * 0.5,
        stress_direction: 'compression'
      });
    }
    return data;
  }

  static async createStructure(name, description, modelPath, vertexCount) {
    const result = await pool.query(`
      INSERT INTO structures (name, description, model_path, vertex_count)
      VALUES ($1, $2, $3, $4)
      RETURNING id
    `, [name, description, modelPath, vertexCount]);
    return result.rows[0].id;
  }

  static async insertStressDataBatch(data) {
    const values = [];
    const placeholders = [];
    
    data.forEach((row, i) => {
      const offset = i * 9;
      placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9})`);
      values.push(
        row.structure_id,
        row.vertex_index,
        row.x, row.y, row.z,
        row.angle_x, row.angle_y,
        row.force_magnitude,
        row.stress_value,
        row.stress_direction
      );
    });

    const query = `
      INSERT INTO stress_data 
      (structure_id, vertex_index, x, y, z, angle_x, angle_y, force_magnitude, stress_value, stress_direction)
      VALUES ${placeholders.join(', ')}
    `;
    
    await pool.query(query, values);
  }
}

module.exports = MeshModel;
