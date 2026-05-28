const pool = require('../config/db');

function generateSwallowtailVertices() {
  const vertices = [];
  const size = 2;
  const segments = 10;
  
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= segments; j++) {
      const x = (i / segments - 0.5) * size;
      const y = (j / segments - 0.5) * size * 0.5;
      
      const taper = Math.abs(x) * 0.3;
      const z = taper + Math.sin(x * Math.PI) * 0.1;
      
      vertices.push({ x, y, z: -z });
      vertices.push({ x, y, z: z });
    }
  }
  
  return vertices;
}

function generateDovetailVertices() {
  const vertices = [];
  const size = 2;
  const segments = 12;
  
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= segments; j++) {
      const x = (i / segments - 0.5) * size;
      const y = (j / segments - 0.5) * size;
      
      const tailWidth = 0.3 + Math.abs(x) * 0.2;
      const z = Math.abs(y) < tailWidth ? 0.1 : -0.3;
      
      vertices.push({ x, y, z });
    }
  }
  
  return vertices;
}

function generateThroughTenonVertices() {
  const vertices = [];
  const size = 2;
  const segments = 10;
  
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= segments; j++) {
      const x = (i / segments - 0.5) * size;
      const z = (j / segments - 0.5) * size;
      
      const tenonWidth = 0.4;
      const y = Math.abs(x) < tenonWidth ? 0.5 : 0;
      
      vertices.push({ x, y, z });
    }
  }
  
  return vertices;
}

function calculateStress(vertex, angleX, angleY, force, structureType) {
  const angleRadX = (angleX * Math.PI) / 180;
  const angleRadY = (angleY * Math.PI) / 180;
  
  let baseStress = 0;
  const distanceFromCenter = Math.sqrt(vertex.x ** 2 + vertex.y ** 2 + vertex.z ** 2);
  
  if (structureType === 'swallowtail') {
    const shearEffect = Math.abs(vertex.x) * Math.sin(angleRadX + Math.PI / 4);
    const compressionEffect = Math.abs(vertex.z) * Math.cos(angleRadY);
    baseStress = (shearEffect + compressionEffect) * force / 100;
  } else if (structureType === 'dovetail') {
    const interlockEffect = Math.abs(vertex.y) * Math.abs(Math.sin(angleRadX * 2));
    const pressureEffect = Math.abs(vertex.z) * Math.cos(angleRadY);
    baseStress = (interlockEffect + pressureEffect) * force / 80;
  } else {
    const bendingEffect = distanceFromCenter * Math.abs(Math.sin(angleRadX));
    const torsionEffect = Math.abs(vertex.x * vertex.z) * Math.abs(Math.sin(angleRadY * 1.5));
    baseStress = (bendingEffect + torsionEffect) * force / 120;
  }
  
  const noise = (Math.random() - 0.5) * 0.1;
  return Math.max(0.1, Math.min(1.0, baseStress + noise));
}

function getStressDirection(angleX, angleY) {
  if (Math.abs(angleX) < 30 && Math.abs(angleY) < 30) return 'compression';
  if (Math.abs(angleX) > 60) return 'shear';
  return 'bending';
}

async function insertStructure(name, description, modelPath, vertices) {
  const result = await pool.query(`
    INSERT INTO structures (name, description, model_path, vertex_count)
    VALUES ($1, $2, $3, $4)
    RETURNING id
  `, [name, description, modelPath, vertices.length]);
  
  return result.rows[0].id;
}

async function insertStressData(structureId, vertices, angleX, angleY, force, structureType) {
  const batchSize = 500;
  const data = [];
  
  vertices.forEach((vertex, index) => {
    const stressValue = calculateStress(vertex, angleX, angleY, force, structureType);
    const direction = getStressDirection(angleX, angleY);
    
    data.push({
      structure_id: structureId,
      vertex_index: index,
      x: vertex.x,
      y: vertex.y,
      z: vertex.z,
      angle_x: angleX,
      angle_y: angleY,
      force_magnitude: force,
      stress_value: stressValue,
      stress_direction: direction
    });
  });
  
  for (let i = 0; i < data.length; i += batchSize) {
    const batch = data.slice(i, i + batchSize);
    const values = [];
    const placeholders = [];
    
    batch.forEach((row, idx) => {
      const offset = idx * 10;
      placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10})`);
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

async function main() {
  try {
    console.log('Seeding data...');
    
    const angles = [0, 30, 45, 60, 90];
    const forces = [50, 100, 150, 200];
    
    const structures = [
      {
        name: '燕尾榫',
        description: '燕尾榫是一种传统的榫卯结构，其特征是榫头呈燕尾状，常用于家具和古建筑的连接。',
        modelPath: '/models/swallowtail.gltf',
        vertices: generateSwallowtailVertices(),
        type: 'swallowtail'
      },
      {
        name: '透榫',
        description: '透榫是榫头穿透卯眼的榫卯结构，连接牢固，常用于建筑梁架。',
        modelPath: '/models/through-tenon.gltf',
        vertices: generateThroughTenonVertices(),
        type: 'through'
      },
      {
        name: '鸠尾榫',
        description: '鸠尾榫是一种类似燕尾的榫卯结构，具有很强的抗拉力。',
        modelPath: '/models/dovetail.gltf',
        vertices: generateDovetailVertices(),
        type: 'dovetail'
      }
    ];
    
    for (const structure of structures) {
      console.log(`Creating structure: ${structure.name}...`);
      const structureId = await insertStructure(
        structure.name,
        structure.description,
        structure.modelPath,
        structure.vertices
      );
      
      console.log(`Inserting stress data for ${structure.name}...`);
      for (const angleX of angles) {
        for (const angleY of angles) {
          for (const force of forces) {
            await insertStressData(
              structureId,
              structure.vertices,
              angleX,
              angleY,
              force,
              structure.type
            );
          }
        }
      }
      
      console.log(`Completed: ${structure.name}`);
    }
    
    console.log('Data seeding complete!');
  } catch (error) {
    console.error('Error seeding data:', error);
  } finally {
    await pool.end();
  }
}

main().catch(console.error);
